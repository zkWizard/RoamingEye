import type { IconDef } from "./types";

/**
 * The Cute Icons drawings this app shows. Copied from the packs, not generated
 * at runtime. Motion for these ids lives in engine/choreography.ts.
 */
export const CUTE_ICONS: IconDef[] = [
{
    id: 'leaf',
    name: 'Leaf',
    category: 'weather-nature',
    tags: ['leaf', 'plant', 'eco', 'green', 'nature', 'organic', 'botanical'],
    sound: 'paper-rustle',
    preset: 'swing-lag',
    layers: [
      {
        role: 'primary',
        pivot: [6.5, 17.5],
        fillable: true,
        glass: 'front',
        shapes: [
          {
            type: 'path',
            d: 'M19.5 4.5C12.8 4.4 6.6 7.5 5.4 13.8c-.4 1.8 0 3.3.9 4.3 1 .9 2.5 1.3 4.3.9 6.3-1.2 9.4-7.4 8.9-14.5Z',
          },
        ],
      },
      {
        role: 'secondary',
        pivot: [6.5, 17.5],
        fillable: false,
        cutout: true,
        glass: 'accent',
        shapes: [
          { type: 'path', d: 'M4.2 19.8C8 15.8 11.4 12.6 15.2 9.4' },
          { type: 'path', d: 'M9.5 14.5h3.2' },
          { type: 'path', d: 'M12.2 11.8V8.8' },
        ],
      },
    ],
  },
{
    id: 'thermometer',
    name: 'Thermometer',
    category: 'weather-nature',
    tags: ['thermometer', 'temperature', 'heat', 'cold', 'climate', 'weather'],
    sound: 'bubble-pop',
    preset: 'heartbeat-wave',
    layers: [
      {
        role: 'primary',
        pivot: [11, 16.8],
        fillable: true,
        glass: 'back',
        shapes: [
          {
            type: 'path',
            d: 'M13.5 13.6V5.5a2.5 2.5 0 0 0-5 0v8.1a4.2 4.2 0 1 0 5 0Z',
          },
        ],
      },
      {
        role: 'accent',
        pivot: [11, 16.8],
        fillable: true,
        cutout: true,
        glass: 'accent',
        shapes: [
          { type: 'line', x1: 11, y1: 9.2, x2: 11, y2: 16.8 },
          { type: 'circle', cx: 11, cy: 16.8, r: 1.8, fillDot: true },
        ],
      },
      {
        role: 'secondary',
        pivot: [17, 9],
        fillable: false,
        shapes: [
          { type: 'line', x1: 16.2, y1: 6.5, x2: 18.8, y2: 6.5 },
          { type: 'line', x1: 16.2, y1: 9.5, x2: 18.2, y2: 9.5 },
          { type: 'line', x1: 16.2, y1: 12.5, x2: 18.8, y2: 12.5 },
        ],
      },
    ],
  },
{
    id: 'droplet',
    name: 'Droplet',
    category: 'weather-nature',
    tags: ['droplet', 'water', 'rain', 'liquid', 'moisture', 'hydration'],
    sound: 'water-drop',
    preset: 'bounce-squash',
    layers: [
      {
        role: 'primary',
        pivot: [12, 14.5],
        fillable: true,
        glass: 'front',
        shapes: [
          {
            type: 'path',
            d: 'M12 3.2S5.8 10 5.8 14.5a6.2 6.2 0 1 0 12.4 0C18.2 10 12 3.2 12 3.2Z',
          },
        ],
      },
      {
        role: 'detail',
        pivot: [10.5, 15.5],
        fillable: false,
        cutout: true,
        glass: 'accent',
        shapes: [
          {
            type: 'path',
            d: 'M8.8 14.6a3.2 3.2 0 0 0 2.6 3.1',
          },
        ],
      },
    ],
  },
{
    id: 'snowflake',
    name: 'Snowflake',
    category: 'weather-nature',
    tags: ['snowflake', 'winter', 'ice', 'freeze', 'cold', 'crystal'],
    sound: 'sparkle-chime',
    preset: 'spin-spring',
    layers: [
      {
        role: 'primary',
        pivot: [12, 12],
        fillable: false,
        glass: 'front',
        shapes: [
          { type: 'line', x1: 12, y1: 3, x2: 12, y2: 21 },
          { type: 'line', x1: 4.2, y1: 7.5, x2: 19.8, y2: 16.5 },
          { type: 'line', x1: 19.8, y1: 7.5, x2: 4.2, y2: 16.5 },
        ],
      },
      {
        role: 'secondary',
        pivot: [12, 12],
        fillable: false,
        glass: 'accent',
        shapes: [
          { type: 'polyline', points: '9.8,4.8 12,7 14.2,4.8' },
          { type: 'polyline', points: '9.8,19.2 12,17 14.2,19.2' },
          { type: 'polyline', points: '5,10.4 7.7,9.5 6.8,6.8' },
          { type: 'polyline', points: '17.2,17.2 16.3,14.5 19,13.6' },
          { type: 'polyline', points: '17.2,6.8 16.3,9.5 19,10.4' },
          { type: 'polyline', points: '5,13.6 7.7,14.5 6.8,17.2' },
        ],
      },
      {
        role: 'accent',
        pivot: [12, 12],
        fillable: true,
        glass: 'back',
        shapes: [{ type: 'circle', cx: 12, cy: 12, r: 2 }],
      },
    ],
  },
{
    id: 'cloud',
    name: 'Cloud',
    category: 'weather-nature',
    tags: ['cloud', 'sky', 'overcast', 'weather', 'fluffy', 'air'],
    sound: 'soft-thud',
    preset: 'float-bob',
    layers: [
      {
        role: 'secondary',
        pivot: [17, 8],
        fillable: true,
        glass: 'back',
        shapes: [
          {
            type: 'path',
            d: 'M14.2 8.2a2.6 2.6 0 0 1 5 .8 2 2 0 0 1-.2 4h-4.6',
          },
        ],
      },
      {
        role: 'primary',
        pivot: [11.2, 14],
        fillable: true,
        glass: 'front',
        shapes: [
          {
            type: 'path',
            d: 'M6.8 18.5h10.4a3.6 3.6 0 0 0 .5-7.15A5.2 5.2 0 0 0 7.6 10.6a3.7 3.7 0 0 0-.8 7.9Z',
          },
        ],
      },
    ],
  },
{
    id: 'map',
    name: 'Map',
    category: 'arrows-nav',
    tags: ['atlas', 'travel', 'guide', 'geography', 'fold'],
    sound: 'paper-rustle',
    preset: 'hinge-open',
    layers: [
      {
        role: 'primary',
        pivot: [12, 12],
        fillable: true,
        glass: 'back',
        shapes: [
          {
            type: 'path',
            d: 'M3.6 6.4 L9.2 4.3 L14.8 6.4 L19.6 4.6 C20.1 4.4 20.6 4.8 20.6 5.3 L20.6 17.6 L14.8 19.7 L9.2 17.6 L4.4 19.4 C3.9 19.6 3.4 19.2 3.4 18.7 L3.4 6.9 C3.4 6.7 3.5 6.5 3.6 6.4 Z',
          },
        ],
      },
      {
        role: 'secondary',
        pivot: [12, 12],
        fillable: false,
        cutout: true,
        glass: 'front',
        shapes: [
          { type: 'line', x1: 9.2, y1: 4.5, x2: 9.2, y2: 17.4 },
          { type: 'line', x1: 14.8, y1: 6.6, x2: 14.8, y2: 19.5 },
        ],
      },
      {
        role: 'accent',
        pivot: [12, 11.4],
        fillable: true,
        cutout: true,
        glass: 'accent',
        shapes: [
          { type: 'circle', cx: 12, cy: 11.4, r: 1.15, fillDot: true },
        ],
      },
    ],
  },
{
    id: 'mountain-peak',
    name: 'Mountain Peak',
    category: 'weather-nature',
    tags: ['mountain', 'peak', 'summit', 'alps', 'hiking', 'landscape'],
    sound: 'soft-thud',
    preset: 'peek-pop',
    layers: [
      {
        role: 'secondary',
        pivot: [16.5, 19.5],
        fillable: true,
        glass: 'back',
        shapes: [
          {
            type: 'path',
            d: 'M12.5 19.5 16.5 10.2a.8.8 0 0 1 1.4 0l3.6 9.3h-9Z',
          },
        ],
      },
      {
        role: 'primary',
        pivot: [10, 19.5],
        fillable: true,
        glass: 'front',
        shapes: [
          {
            type: 'path',
            d: 'M3 19.5 9.3 5.8a.9.9 0 0 1 1.6 0l6.3 13.7H3Z',
          },
        ],
      },
      {
        role: 'accent',
        pivot: [10.1, 10],
        fillable: false,
        cutout: true,
        glass: 'accent',
        shapes: [{ type: 'polyline', points: '7.4,10.6 9.1,11.8 10.6,10.3 12.8,11.6' }],
      },
    ],
  },
{
    id: 'heartbeat-monitor',
    name: 'Heartbeat Monitor',
    category: 'health-science',
    tags: ['ecg', 'vitals', 'icu', 'hospital', 'screen', 'telemetry'],
    sound: 'double-thump',
    preset: 'heartbeat-wave',
    layers: [
      {
        role: 'secondary',
        pivot: [12, 18.5],
        glass: 'back',
        shapes: [
          { type: 'line', x1: 12, y1: 17, x2: 12, y2: 19.8 },
          { type: 'line', x1: 8, y1: 19.8, x2: 16, y2: 19.8 },
        ],
      },
      {
        role: 'primary',
        pivot: [12, 10.75],
        fillable: true,
        glass: 'front',
        shapes: [
          { type: 'rect', x: 3, y: 4.5, width: 18, height: 12.5, rx: 2.5 },
        ],
      },
      {
        role: 'accent',
        pivot: [12, 11],
        cutout: true,
        glass: 'accent',
        shapes: [
          { type: 'polyline', points: '5.5,11 8.5,11 10,7.8 12,14 13.8,9.5 15.2,11 18.5,11' },
        ],
      },
      {
        role: 'detail',
        pivot: [17.8, 7.2],
        cutout: true,
        shapes: [
          { type: 'circle', cx: 17.8, cy: 7.2, r: 0.8, fillDot: true },
        ],
      },
    ],
  },
{
    id: 'volcano',
    name: 'Volcano',
    category: 'weather-nature',
    tags: ['volcano', 'lava', 'eruption', 'magma', 'mountain', 'fire'],
    sound: 'double-thump',
    preset: 'launch-flame',
    layers: [
      {
        role: 'primary',
        pivot: [12, 19.5],
        fillable: true,
        glass: 'front',
        shapes: [
          {
            type: 'path',
            d: 'M3.5 20.2 8.8 10.8h6.4l5.3 9.4H3.5Z',
          },
        ],
      },
      {
        role: 'detail',
        pivot: [12, 13],
        fillable: false,
        cutout: true,
        shapes: [
          { type: 'path', d: 'M10 10.8c.2 1.8 1 2.4 1.8 1.4.8 1.2 1.8 1 2.2-1.4' },
        ],
      },
      {
        role: 'accent',
        pivot: [12, 8],
        fillable: true,
        glass: 'accent',
        shapes: [
          {
            type: 'path',
            d: 'M10.2 8.2a2.4 2.4 0 0 1 3.6-3.1 2.3 2.3 0 0 1 3.4 2.7',
          },
          { type: 'circle', cx: 7.4, cy: 6.8, r: 0.9, fillDot: true },
          { type: 'circle', cx: 16.8, cy: 4.5, r: 0.75, fillDot: true },
        ],
      },
    ],
  },
{
    id: 'flame',
    name: 'Flame',
    category: 'weather-nature',
    tags: ['flame', 'fire', 'heat', 'burn', 'hot', 'energy', 'spark'],
    sound: 'whoosh-launch',
    preset: 'launch-flame',
    layers: [
      {
        role: 'primary',
        pivot: [12, 18.5],
        fillable: true,
        glass: 'back',
        shapes: [
          {
            type: 'path',
            d: 'M12.2 2.8c3.6 3.5 6.2 7 6.2 11a6.4 6.4 0 1 1-12.8 0c0-2.6 1.2-4.9 2.8-6.9.4 1.6 1.2 2.4 2 2.6-.5-2.5.3-4.9 1.8-6.7Z',
          },
        ],
      },
      {
        role: 'accent',
        pivot: [12, 18],
        fillable: true,
        cutout: true,
        glass: 'front',
        shapes: [
          {
            type: 'path',
            d: 'M12 12.2c1.7 1.6 2.6 3.1 2.6 4.6a2.6 2.6 0 1 1-5.2 0c0-1.5.9-3 2.6-4.6Z',
          },
        ],
      },
    ],
  },
{
    id: 'cloud-lightning',
    name: 'Cloud Lightning',
    category: 'weather-nature',
    tags: ['thunder', 'storm', 'lightning', 'tempest', 'bolt', 'weather'],
    sound: 'electric-zap',
    preset: 'spark-burst',
    layers: [
      {
        role: 'primary',
        pivot: [12, 9.2],
        fillable: true,
        glass: 'back',
        shapes: [
          {
            type: 'path',
            d: 'M6.8 14.2h10.6a3.3 3.3 0 0 0 .45-6.55A4.9 4.9 0 0 0 8.2 7.1a3.4 3.4 0 0 0-1.4 7.1Z',
          },
        ],
      },
      {
        role: 'accent',
        pivot: [12, 16.5],
        fillable: true,
        glass: 'accent',
        shapes: [
          {
            type: 'path',
            d: 'M12.8 12.2 8.8 17h3.1l-.9 4.2 4.4-5.4h-3.1l.5-3.6Z',
          },
        ],
      },
    ],
  },
{
    id: 'office-building',
    name: 'Office Building',
    category: 'commerce-finance',
    tags: ['office', 'building', 'company', 'enterprise', 'headquarters', 'tower'],
    sound: 'soft-thud',
    preset: 'bounce-squash',
    layers: [
      {
        role: 'primary',
        pivot: [9.8, 12],
        fillable: true,
        glass: 'back',
        shapes: [
          { type: 'rect', x: 4.5, y: 3.5, width: 10.5, height: 17, rx: 1.8 },
        ],
      },
      {
        role: 'secondary',
        pivot: [17.5, 15],
        fillable: true,
        glass: 'front',
        shapes: [
          { type: 'rect', x: 15, y: 9.5, width: 5, height: 11, rx: 1.4 },
        ],
      },
      {
        role: 'detail',
        pivot: [9.8, 11.5],
        cutout: true,
        shapes: [
          { type: 'line', x1: 7.4, y1: 7.2, x2: 8.8, y2: 7.2 },
          { type: 'line', x1: 10.8, y1: 7.2, x2: 12.2, y2: 7.2 },
          { type: 'line', x1: 7.4, y1: 10.5, x2: 8.8, y2: 10.5 },
          { type: 'line', x1: 10.8, y1: 10.5, x2: 12.2, y2: 10.5 },
          { type: 'line', x1: 7.4, y1: 13.8, x2: 8.8, y2: 13.8 },
          { type: 'line', x1: 10.8, y1: 13.8, x2: 12.2, y2: 13.8 },
          { type: 'line', x1: 9.8, y1: 17.2, x2: 9.8, y2: 20.5 },
        ],
      },
    ],
  },
{
    id: 'pencil',
    name: 'Pencil',
    category: 'tools-craft',
    tags: ['edit', 'write', 'sketch', 'draw', 'note', 'school'],
    sound: 'paper-rustle',
    preset: 'draw-write',
    spring: { stiffness: 360, damping: 16 },
    layers: [
      {
        role: 'secondary',
        pivot: [17, 7],
        fillable: true,
        glass: 'back',
        shapes: [
          {
            type: 'path',
            d: 'M14.7 5.3l1.7-1.7a2.1 2.1 0 0 1 3 0l1 1a2.1 2.1 0 0 1 0 3l-1.7 1.7-4-4Z',
          },
        ],
      },
      {
        role: 'primary',
        pivot: [5, 19],
        fillable: true,
        glass: 'front',
        shapes: [
          {
            type: 'path',
            d: 'M14.7 5.3l4 4-10 10-4.7 1a0.7 0.7 0 0 1-0.8-0.8l1-4.7 10.5-9.5Z',
          },
        ],
      },
      {
        role: 'detail',
        pivot: [5, 19],
        cutout: true,
        shapes: [
          { type: 'line', x1: 12.7, y1: 7.3, x2: 16.7, y2: 11.3 },
          { type: 'line', x1: 5.5, y1: 14.5, x2: 9.5, y2: 18.5 },
        ],
      },
      {
        role: 'accent',
        pivot: [5, 19],
        glass: 'accent',
        shapes: [
          { type: 'path', d: 'M3.5 20.5h4.2' },
        ],
      },
    ],
  },
{
    id: 'video-cam',
    name: 'Video Cam',
    category: 'communication',
    tags: ['video', 'call', 'meeting', 'camera', 'record', 'stream'],
    sound: 'shutter-click',
    preset: 'shutter-snap',
    layers: [
      {
        role: 'primary',
        pivot: [9.5, 12],
        fillable: true,
        glass: 'back',
        shapes: [{ type: 'rect', x: 2.8, y: 6.2, width: 12.6, height: 11.6, rx: 3 }],
      },
      {
        role: 'secondary',
        pivot: [16, 12],
        fillable: true,
        glass: 'front',
        shapes: [
          {
            type: 'path',
            d: 'M15.4 10.2 19.7 7.6a1.1 1.1 0 0 1 1.7.9v7a1.1 1.1 0 0 1-1.7.9l-4.3-2.6v-3.6Z',
          },
        ],
      },
      {
        role: 'accent',
        pivot: [6.8, 10],
        cutout: true,
        glass: 'accent',
        shapes: [{ type: 'circle', cx: 6.8, cy: 10, r: 1.25, fillDot: true }],
      },
    ],
  },
{
    id: 'wind-gust',
    name: 'Wind Gust',
    category: 'weather-nature',
    tags: ['wind', 'breeze', 'gust', 'air', 'blow', 'weather'],
    sound: 'whoosh-launch',
    preset: 'slide-glide',
    layers: [
      {
        role: 'primary',
        pivot: [12, 11.5],
        fillable: false,
        glass: 'front',
        shapes: [
          {
            type: 'path',
            d: 'M3.2 12.2h14.6a2.6 2.6 0 1 0-2.5-3.3',
          },
        ],
      },
      {
        role: 'secondary',
        pivot: [10, 7.5],
        fillable: false,
        glass: 'back',
        shapes: [
          {
            type: 'path',
            d: 'M4.8 8.2h6.8a2.1 2.1 0 1 0-2-2.7',
          },
        ],
      },
      {
        role: 'accent',
        pivot: [12, 16.5],
        fillable: false,
        glass: 'accent',
        shapes: [
          {
            type: 'path',
            d: 'M5.5 16h9.6a2.3 2.3 0 1 1-2.2 2.9',
          },
        ],
      },
    ],
  },
{
    id: 'hourglass',
    name: 'Hourglass',
    category: 'tools-craft',
    tags: ['timer', 'time', 'sand', 'wait', 'loading', 'duration'],
    sound: 'tick-mech',
    preset: 'flip-turn',
    spring: { stiffness: 260, damping: 16 },
    layers: [
      {
        role: 'secondary',
        pivot: [12, 12],
        fillable: true,
        glass: 'back',
        shapes: [
          { type: 'rect', x: 5.5, y: 3.2, width: 13, height: 2.2, rx: 1.1 },
          { type: 'rect', x: 5.5, y: 18.6, width: 13, height: 2.2, rx: 1.1 },
        ],
      },
      {
        role: 'primary',
        pivot: [12, 12],
        fillable: true,
        glass: 'front',
        shapes: [
          {
            type: 'path',
            d: 'M7.2 5.4h9.6v1.4c0 2.6-2.4 4.3-4.2 5.2 1.8 0.9 4.2 2.6 4.2 5.2v1.4H7.2v-1.4c0-2.6 2.4-4.3 4.2-5.2-1.8-0.9-4.2-2.6-4.2-5.2V5.4Z',
          },
        ],
      },
      {
        role: 'accent',
        pivot: [12, 14.5],
        fillable: true,
        glass: 'accent',
        shapes: [
          { type: 'path', d: 'M9.3 18.4c0.6-1.8 1.6-2.7 2.7-2.7s2.1 0.9 2.7 2.7H9.3Z' },
          { type: 'circle', cx: 12, cy: 13.7, r: 0.65, fillDot: true },
        ],
      },
    ],
  },
{
    id: 'map-pin',
    name: 'Map Pin',
    category: 'arrows-nav',
    tags: ['location', 'marker', 'place', 'gps', 'drop-pin'],
    sound: 'bubble-pop',
    preset: 'bounce-squash',
    layers: [
      {
        role: 'secondary',
        pivot: [12, 20.8],
        fillable: false,
        glass: 'back',
        shapes: [
          { type: 'path', d: 'M8.0 20.6 Q12 21.6 16.0 20.6' },
        ],
      },
      {
        role: 'primary',
        pivot: [12, 18.5],
        fillable: true,
        glass: 'front',
        shapes: [
          {
            type: 'path',
            d: 'M12 19.6 C12 19.6 18.3 14.6 18.3 9.5 C18.3 6.0 15.5 3.2 12 3.2 C8.5 3.2 5.7 6.0 5.7 9.5 C5.7 14.6 12 19.6 12 19.6 Z',
          },
        ],
      },
      {
        role: 'detail',
        pivot: [12, 9.5],
        fillable: true,
        cutout: true,
        shapes: [
          { type: 'circle', cx: 12, cy: 9.5, r: 2.4 },
        ],
      },
    ],
  }
];

const BY_ID = new Map(CUTE_ICONS.map((icon) => [icon.id, icon]));

export function getCuteIcon(id: string): IconDef | undefined {
  return BY_ID.get(id);
}
