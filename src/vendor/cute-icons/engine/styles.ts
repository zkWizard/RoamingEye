import type { IconDef, IconStyle, RigLayer, ShapeElement } from '../types';

function escapeAttr(val: string | number): string {
  return String(val).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

function shapeToTag(shape: ShapeElement, extraAttrs = ''): string {
  switch (shape.type) {
    case 'path':
      return `<path d="${escapeAttr(shape.d)}"${extraAttrs}/>`;
    case 'circle':
      return `<circle cx="${shape.cx}" cy="${shape.cy}" r="${shape.r}"${extraAttrs}/>`;
    case 'rect':
      return `<rect x="${shape.x}" y="${shape.y}" width="${shape.width}" height="${shape.height}"${shape.rx ? ` rx="${shape.rx}"` : ''}${extraAttrs}/>`;
    case 'line':
      return `<line x1="${shape.x1}" y1="${shape.y1}" x2="${shape.x2}" y2="${shape.y2}"${extraAttrs}/>`;
    case 'polyline':
      return `<polyline points="${escapeAttr(shape.points)}"${extraAttrs}/>`;
    case 'polygon':
      return `<polygon points="${escapeAttr(shape.points)}"${extraAttrs}/>`;
    case 'ellipse':
      return `<ellipse cx="${shape.cx}" cy="${shape.cy}" rx="${shape.rx}" ry="${shape.ry}"${extraAttrs}/>`;
  }
}

export function isShapeClosed(shape: ShapeElement): boolean {
  if (shape.type === 'circle' || shape.type === 'rect' || shape.type === 'polygon' || shape.type === 'ellipse') {
    return true;
  }
  if (shape.type === 'path') {
    return /[zZ]\s*$/.test(shape.d.trim()) || Boolean(shape.fillDot);
  }
  return false;
}

export function isShapeFillDot(shape: ShapeElement): boolean {
  return (shape.type === 'path' || shape.type === 'circle') && Boolean(shape.fillDot);
}

function layerPivotStyle(layer: RigLayer): string {
  const [px, py] = layer.pivot ?? [12, 12];
  return `transform-box:view-box;transform-origin:${px}px ${py}px`;
}

/**
 * Generates clean, self-contained SVG markup for an IconDef in any of the 4 styles:
 * outline, solid, duotone, or glass.
 */
export function renderIconSvgMarkup(
  icon: IconDef,
  style: IconStyle,
  options?: { size?: number; uid?: string; strokeWidth?: number }
): string {
  const size = options?.size ?? 24;
  const uid = (options?.uid ?? `${icon.id}-${style}`).replace(/[^a-zA-Z0-9_-]/g, '');
  const sw = options?.strokeWidth ?? 1.5;

  if (style === 'outline') {
    const groups = icon.layers
      .map((layer, idx) => {
        const inner = layer.shapes
          .map((sh) => {
            if (isShapeFillDot(sh)) {
              return shapeToTag(sh, ' fill="currentColor" stroke="none"');
            }
            return shapeToTag(
              sh,
              ` fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"`
            );
          })
          .join('');
        return `<g data-rig-layer="${idx}" data-rig-role="${layer.role}" style="${layerPivotStyle(layer)}">${inner}</g>`;
      })
      .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" aria-hidden="true">${groups}</svg>`;
  }

  if (style === 'duotone') {
    const groups = icon.layers
      .map((layer, idx) => {
        const allowFill = layer.fillable ?? (layer.role === 'primary' || layer.role === 'secondary');
        const inner = layer.shapes
          .map((sh) => {
            if (isShapeFillDot(sh)) {
              return shapeToTag(sh, ' fill="currentColor" stroke="none"');
            }
            const canFill = allowFill && isShapeClosed(sh) && !layer.cutout;
            if (canFill) {
              const fillOp = layer.role === 'secondary' ? '0.26' : '0.18';
              return (
                shapeToTag(sh, ` fill="currentColor" fill-opacity="${fillOp}" stroke="none"`) +
                shapeToTag(
                  sh,
                  ` fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"`
                )
              );
            }
            return shapeToTag(
              sh,
              ` fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"`
            );
          })
          .join('');
        return `<g data-rig-layer="${idx}" data-rig-role="${layer.role}" style="${layerPivotStyle(layer)}">${inner}</g>`;
      })
      .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" aria-hidden="true">${groups}</svg>`;
  }

  if (style === 'solid') {
    const cutoutLayers = icon.layers.filter((l) => l.cutout);
    const hasCutouts = cutoutLayers.length > 0;
    const maskId = `sg-mask-${uid}`;

    const defs = hasCutouts
      ? `<defs><mask id="${maskId}" maskUnits="userSpaceOnUse" x="-4" y="-4" width="32" height="32"><rect x="-4" y="-4" width="32" height="32" fill="#fff"/>${cutoutLayers
          .map((layer) =>
            layer.shapes
              .map((sh) => {
                if (isShapeFillDot(sh)) {
                  return shapeToTag(sh, ' fill="#000" stroke="none"');
                }
                if (isShapeClosed(sh) && layer.fillable !== false) {
                  return shapeToTag(sh, ' fill="#000" stroke="#000" stroke-width="0.9" stroke-linejoin="round"');
                }
                return shapeToTag(
                  sh,
                  ' fill="none" stroke="#000" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"'
                );
              })
              .join('')
          )
          .join('')}</mask></defs>`
      : '';

    const groups = icon.layers
      .map((layer, idx) => {
        if (layer.cutout) {
          // Keep cutout layer subtle or negative-space; if animated, render transparent/bg-matched stroke
          const inner = layer.shapes
            .map((sh) => {
              if (isShapeFillDot(sh)) {
                return shapeToTag(sh, ' fill="var(--icon-cutout, #ffffff)" stroke="none"');
              }
              return shapeToTag(
                sh,
                ' fill="none" stroke="var(--icon-cutout, #ffffff)" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"'
              );
            })
            .join('');
          return `<g data-rig-layer="${idx}" data-rig-role="${layer.role}" style="${layerPivotStyle(layer)}">${inner}</g>`;
        }

        const allowFill = layer.fillable ?? (layer.role === 'primary' || layer.role === 'secondary');
        const maskAttr = hasCutouts && layer.role === 'primary' ? ` mask="url(#${maskId})"` : '';
        const inner = layer.shapes
          .map((sh) => {
            if (isShapeFillDot(sh)) {
              return shapeToTag(sh, ' fill="currentColor" stroke="none"');
            }
            if (allowFill && isShapeClosed(sh)) {
              return shapeToTag(
                sh,
                ' fill="currentColor" fill-rule="evenodd" stroke="currentColor" stroke-width="0.65" stroke-linecap="round" stroke-linejoin="round"'
              );
            }
            return shapeToTag(
              sh,
              ' fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'
            );
          })
          .join('');
        return `<g data-rig-layer="${idx}" data-rig-role="${layer.role}" style="${layerPivotStyle(layer)}"${maskAttr}>${inner}</g>`;
      })
      .join('');

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" aria-hidden="true">${defs}${groups}</svg>`;
  }

  // GLASS STYLE: Frosted Apple Liquid Glass with dark depth base, translucent frosted overlay, soft blur & specular rim
  const gDark = `sg-gd-${uid}`;
  const gFrost = `sg-gf-${uid}`;
  const gRim = `sg-gr-${uid}`;
  const gBlur = `sg-gb-${uid}`;

  const hasFrontLayer = icon.layers.some(
    (l) => !l.cutout && (l.glass === 'front' || (l.role === 'secondary' && (l.fillable ?? true)))
  );

  const defs = `<defs>
    <linearGradient id="${gDark}" gradientUnits="userSpaceOnUse" x1="2" y1="2" x2="22" y2="22">
      <stop offset="0%" stop-color="var(--sg-dark-top, #5d5e66)"/>
      <stop offset="100%" stop-color="var(--sg-dark-bot, #18181c)"/>
    </linearGradient>
    <linearGradient id="${gFrost}" gradientUnits="userSpaceOnUse" x1="3" y1="2" x2="21" y2="22">
      <stop offset="0%" stop-color="var(--sg-frost-top, #e6e7ec)" stop-opacity="0.82"/>
      <stop offset="100%" stop-color="var(--sg-frost-bot, #adb0ba)" stop-opacity="0.62"/>
    </linearGradient>
    <linearGradient id="${gRim}" gradientUnits="userSpaceOnUse" x1="0" y1="2" x2="0" y2="19">
      <stop offset="0%" stop-color="var(--sg-rim-top, #ffffff)" stop-opacity="0.92"/>
      <stop offset="65%" stop-color="var(--sg-rim-top, #ffffff)" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="var(--sg-rim-top, #ffffff)" stop-opacity="0"/>
    </linearGradient>
    <filter id="${gBlur}" x="-25%" y="-25%" width="150%" height="150%">
      <feDropShadow dx="0" dy="1" stdDeviation="0.8" flood-color="#000000" flood-opacity="0.14"/>
    </filter>
  </defs>`;

  const groups = icon.layers
    .map((layer, idx) => {
      const glassRole =
        layer.glass ??
        (layer.cutout
          ? 'accent'
          : layer.role === 'primary'
            ? hasFrontLayer
              ? 'back'
              : 'front'
            : layer.role === 'secondary'
              ? 'front'
              : 'accent');

      const allowFill = layer.fillable ?? (layer.role === 'primary' || layer.role === 'secondary');

      const inner = layer.shapes
        .map((sh) => {
          if (isShapeFillDot(sh)) {
            return shapeToTag(sh, ` fill="url(#${gDark})" stroke="url(#${gRim})" stroke-width="0.4"`);
          }
          if (layer.cutout) {
            if (isShapeClosed(sh) && layer.fillable !== false) {
              return (
                shapeToTag(sh, ` fill="url(#${gFrost})" stroke="url(#${gRim})" stroke-width="0.75" stroke-linejoin="round"`)
              );
            }
            return shapeToTag(
              sh,
              ` fill="none" stroke="var(--sg-cutout-stroke, #ffffff)" stroke-opacity="0.88" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"`
            );
          }

          if (allowFill && isShapeClosed(sh)) {
            if (glassRole === 'back') {
              return (
                shapeToTag(sh, ` fill="url(#${gDark})" stroke="url(#${gDark})" stroke-width="0.5" stroke-linejoin="round"`) +
                shapeToTag(sh, ` fill="none" stroke="url(#${gRim})" stroke-width="0.75" stroke-linejoin="round"`)
              );
            }
            if (glassRole === 'front') {
              return (
                shapeToTag(sh, ` fill="url(#${gFrost})" filter="url(#${gBlur})" stroke="var(--sg-frost-edge, rgba(24,24,28,0.22))" stroke-width="0.65" stroke-linejoin="round"`) +
                shapeToTag(sh, ` fill="none" stroke="url(#${gRim})" stroke-width="0.95" stroke-linejoin="round"`)
              );
            }
            return shapeToTag(
              sh,
              ` fill="url(#${gDark})" fill-opacity="0.85" stroke="url(#${gRim})" stroke-width="0.6" stroke-linejoin="round"`
            );
          }

          // Open strokes in glass style
          const strokeGrad = glassRole === 'front' ? `url(#${gFrost})` : `url(#${gDark})`;
          return (
            shapeToTag(
              sh,
              ` fill="none" stroke="${strokeGrad}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"`
            ) +
            shapeToTag(
              sh,
              ` fill="none" stroke="url(#${gRim})" stroke-width="0.65" stroke-linecap="round" stroke-linejoin="round"`
            )
          );
        })
        .join('');

      return `<g data-rig-layer="${idx}" data-rig-role="${layer.role}" style="${layerPivotStyle(layer)}">${inner}</g>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" aria-hidden="true">${defs}${groups}</svg>`;
}
