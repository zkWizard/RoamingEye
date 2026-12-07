import type { IconDef, SpringConfig } from '../types';
import { getRoleMotion, type RoleMotion, type SpringKeyframe } from './choreography';

interface SpringAxis {
  pos: number;
  vel: number;
  target: number;
}

/** Spring state of one rigged layer, independent of the DOM. */
export interface LayerPhysics {
  spring: SpringConfig;
  tx: SpringAxis;
  ty: SpringAxis;
  rot: SpringAxis;
  sx: SpringAxis;
  sy: SpringAxis;
  skewX: SpringAxis;
  op: SpringAxis;
  stages: Array<SpringKeyframe & { fired: boolean }>;
  snapResetPending: boolean;
}

/** A layer's displayable pose, clamped and rounded the way it is painted. */
export interface LayerPose {
  tx: number;
  ty: number;
  rot: number;
  sx: number;
  sy: number;
  skewX: number;
  op: number;
}

interface LayerState extends LayerPhysics {
  el: SVGGElement;
  baseOrigin: string;
}

const MAX_SUBSTEP = 1 / 240;
const EPS_POS = 0.004;
const EPS_VEL = 0.025;
/** Hard cap on one triggered animation; layers are reset to rest after this. */
export const MAX_ANIMATION_MS = 4000;

function stepAxis(axis: SpringAxis, k: number, c: number, m: number, dt: number): boolean {
  const force = -k * (axis.pos - axis.target) - c * axis.vel;
  const acc = force / m;
  axis.vel += acc * dt;
  axis.pos += axis.vel * dt;
  const settled = Math.abs(axis.pos - axis.target) < EPS_POS && Math.abs(axis.vel) < EPS_VEL;
  if (settled) {
    axis.pos = axis.target;
    axis.vel = 0;
  }
  return settled;
}

export function createLayerPhysics(motion: RoleMotion, prev?: LayerPhysics): LayerPhysics {
  return {
    spring: { ...motion.spring },
    tx: prev ? { ...prev.tx, target: 0 } : { pos: 0, vel: 0, target: 0 },
    ty: prev ? { ...prev.ty, target: 0 } : { pos: 0, vel: 0, target: 0 },
    rot: prev ? { ...prev.rot, target: 0 } : { pos: 0, vel: 0, target: 0 },
    sx: prev ? { ...prev.sx, target: 1 } : { pos: 1, vel: 0, target: 1 },
    sy: prev ? { ...prev.sy, target: 1 } : { pos: 1, vel: 0, target: 1 },
    skewX: prev ? { ...prev.skewX, target: 0 } : { pos: 0, vel: 0, target: 0 },
    op: prev ? { ...prev.op, target: 1 } : { pos: 1, vel: 0, target: 1 },
    stages: motion.stages.map((st) => ({ ...st, fired: false })),
    snapResetPending: false
  };
}

/**
 * Fires any stages due at `elapsedMs`, then integrates the layer's springs over `rawDt` seconds.
 * Returns true while the layer still has motion or pending stages.
 */
export function advanceLayerPhysics(ls: LayerPhysics, elapsedMs: number, rawDt: number): boolean {
  let hasPendingStages = false;
  for (const st of ls.stages) {
    if (!st.fired && elapsedMs >= st.atMs) {
      st.fired = true;
      if (st.tx !== undefined) ls.tx.target = st.tx;
      if (st.ty !== undefined) ls.ty.target = st.ty;
      if (st.rot !== undefined) ls.rot.target = st.rot;
      if (st.sx !== undefined) ls.sx.target = st.sx;
      if (st.sy !== undefined) ls.sy.target = st.sy;
      if (st.skewX !== undefined) ls.skewX.target = st.skewX;
      if (st.op !== undefined) ls.op.target = st.op;
      if (st.vx) ls.tx.vel += st.vx;
      if (st.vy) ls.ty.vel += st.vy;
      if (st.vrot) ls.rot.vel += st.vrot;
      if (st.vsx) ls.sx.vel += st.vsx;
      if (st.vsy) ls.sy.vel += st.vsy;
      if (st.spring) {
        ls.spring = {
          stiffness: st.spring.stiffness ?? ls.spring.stiffness,
          damping: st.spring.damping ?? ls.spring.damping,
          mass: st.spring.mass ?? ls.spring.mass
        };
      }
      if (st.snapReset) {
        ls.snapResetPending = true;
      }
    }
    if (!st.fired) hasPendingStages = true;
  }

  const steps = Math.max(1, Math.ceil(rawDt / MAX_SUBSTEP));
  const h = rawDt / steps;
  const { stiffness: k, damping: c, mass: m } = ls.spring;

  let settled = true;
  for (let i = 0; i < steps; i++) {
    const s1 = stepAxis(ls.tx, k, c, m, h);
    const s2 = stepAxis(ls.ty, k, c, m, h);
    const s3 = stepAxis(ls.rot, k, c, m, h);
    const s4 = stepAxis(ls.sx, k, c, m, h);
    const s5 = stepAxis(ls.sy, k, c, m, h);
    const s6 = stepAxis(ls.skewX, k, c, m, h);
    const s7 = stepAxis(ls.op, k, c, m, h);
    settled = s1 && s2 && s3 && s4 && s5 && s6 && s7;
  }

  if (settled && !hasPendingStages && ls.snapResetPending) {
    ls.tx = { pos: 0, vel: 0, target: 0 };
    ls.ty = { pos: 0, vel: 0, target: 0 };
    ls.rot = { pos: 0, vel: 0, target: 0 };
    ls.sx = { pos: 1, vel: 0, target: 1 };
    ls.sy = { pos: 1, vel: 0, target: 1 };
    ls.skewX = { pos: 0, vel: 0, target: 0 };
    ls.op = { pos: 1, vel: 0, target: 1 };
    ls.snapResetPending = false;
  }

  return !settled || hasPendingStages;
}

export function layerPose(ls: LayerPhysics): LayerPose {
  return {
    tx: Math.abs(ls.tx.pos) < 0.002 ? 0 : ls.tx.pos,
    ty: Math.abs(ls.ty.pos) < 0.002 ? 0 : ls.ty.pos,
    rot: Math.abs(ls.rot.pos) < 0.01 ? 0 : ls.rot.pos,
    sx: Math.max(0.08, Math.min(2.2, ls.sx.pos)),
    sy: Math.max(0.08, Math.min(2.2, ls.sy.pos)),
    skewX: Math.abs(ls.skewX.pos) < 0.01 ? 0 : ls.skewX.pos,
    op: Math.max(0.05, Math.min(1, ls.op.pos))
  };
}

export function isRestPose(p: LayerPose): boolean {
  return (
    p.tx === 0 &&
    p.ty === 0 &&
    p.rot === 0 &&
    Math.abs(p.sx - 1) < 0.002 &&
    Math.abs(p.sy - 1) < 0.002 &&
    p.skewX === 0
  );
}

export interface SpringAnimatorHandle {
  trigger: (springOverride?: Partial<SpringConfig>) => void;
  stop: () => void;
  isRunning: () => boolean;
}

/**
 * Pose-driven multi-stage 7-DOF spring physics driver (tx, ty, rot, sx, sy, skewX, opacity).
 * Transitions each rigged SVG layer smoothly through intentional physical stages
 * (anticipation -> action -> follow-through -> settle).
 */
export function createSpringAnimator(
  svg: SVGSVGElement,
  icon: IconDef,
  onMotionSample?: (tx: number) => void
): SpringAnimatorHandle {
  let rafId = 0;
  let running = false;
  let startTime = 0;
  let lastTime = 0;
  let layers: LayerState[] = [];

  const prefersReducedMotion = () =>
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function applyTransform(ls: LayerState) {
    const p = layerPose(ls);
    ls.el.style.transform = isRestPose(p)
      ? ''
      : `translate(${p.tx.toFixed(2)}px, ${p.ty.toFixed(2)}px) rotate(${p.rot.toFixed(2)}deg) skewX(${p.skewX.toFixed(2)}deg) scale(${p.sx.toFixed(3)}, ${p.sy.toFixed(3)})`;
    ls.el.style.opacity = Math.abs(p.op - 1) < 0.005 ? '' : p.op.toFixed(3);
  }

  function resetAll() {
    for (const ls of layers) {
      ls.el.style.transform = '';
      ls.el.style.opacity = '';
      ls.el.style.transformOrigin = ls.baseOrigin;
    }
  }

  function tick(now: number) {
    if (!running) return;
    const rawDt = Math.min(0.045, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    const elapsedMs = now - startTime;

    let anyActive = false;
    for (const ls of layers) {
      if (advanceLayerPhysics(ls, elapsedMs, rawDt)) anyActive = true;
      applyTransform(ls);
    }

    if (onMotionSample && layers[0]) {
      onMotionSample(layers[0].tx.pos);
    }

    if (anyActive && elapsedMs < MAX_ANIMATION_MS) {
      rafId = requestAnimationFrame(tick);
    } else {
      running = false;
      resetAll();
    }
  }

  function trigger(springOverride?: Partial<SpringConfig>) {
    if (prefersReducedMotion()) return;
    const nodes = svg.querySelectorAll<SVGGElement>('[data-rig-layer]');
    if (!nodes.length) return;

    const mergedOverride = springOverride ?? icon.spring;
    const existingMap = new Map<SVGGElement, LayerState>();
    for (const ls of layers) existingMap.set(ls.el, ls);

    layers = Array.from(nodes).map((el) => {
      const idx = Number(el.getAttribute('data-rig-layer') ?? 0);
      const role =
        (el.getAttribute('data-rig-role') as IconDef['layers'][number]['role']) ??
        icon.layers[idx]?.role ??
        'primary';
      const motion = getRoleMotion(icon, role, mergedOverride);
      const prev = existingMap.get(el);
      const baseOrigin = prev ? prev.baseOrigin : el.style.transformOrigin;
      if (motion.pivotOverride) {
        el.style.transformOrigin = `${motion.pivotOverride[0]}px ${motion.pivotOverride[1]}px`;
      } else {
        el.style.transformOrigin = baseOrigin;
      }
      return { el, baseOrigin, ...createLayerPhysics(motion, prev) };
    });

    startTime = performance.now();
    lastTime = startTime;

    if (!running) {
      running = true;
      rafId = requestAnimationFrame(tick);
    }
  }

  function stop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    running = false;
    resetAll();
  }

  return {
    trigger,
    stop,
    isRunning: () => running
  };
}
