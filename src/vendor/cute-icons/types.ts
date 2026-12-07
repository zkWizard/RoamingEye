export type IconStyle = 'outline' | 'solid' | 'duotone' | 'glass';

export type CategoryId =
  | 'essentials'
  | 'arrows-nav'
  | 'communication'
  | 'media-audio'
  | 'files-folders'
  | 'commerce-finance'
  | 'weather-nature'
  | 'devices-tech'
  | 'tools-craft'
  | 'food-drink'
  | 'travel-transport'
  | 'people-faces'
  | 'home-living'
  | 'sports-games'
  | 'health-science'
  | 'celebration-magic';

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  description: string;
}

export const CATEGORIES: CategoryMeta[] = [
  { id: 'essentials', label: 'Essentials', description: 'Core UI actions, alerts, favorites & controls' },
  { id: 'arrows-nav', label: 'Arrows & Nav', description: 'Directions, maps, compasses, routing & layout' },
  { id: 'communication', label: 'Communication', description: 'Messages, mail, calls, broadcasts & signals' },
  { id: 'media-audio', label: 'Media & Audio', description: 'Playback, cameras, instruments & production' },
  { id: 'files-folders', label: 'Files & Folders', description: 'Documents, folders, archives, books & storage' },
  { id: 'commerce-finance', label: 'Commerce & Finance', description: 'Shopping, payments, charts, gifts & awards' },
  { id: 'weather-nature', label: 'Weather & Nature', description: 'Sky, storms, plants, landscapes & wildlife' },
  { id: 'devices-tech', label: 'Devices & Tech', description: 'Hardware, gadgets, robots, code & circuits' },
  { id: 'tools-craft', label: 'Tools & Craft', description: 'Workshop tools, art supplies & instruments' },
  { id: 'food-drink', label: 'Food & Drink', description: 'Coffee, meals, bakery, produce & kitchenware' },
  { id: 'travel-transport', label: 'Travel & Transport', description: 'Vehicles, aviation, marine & adventure gear' },
  { id: 'people-faces', label: 'People & Faces', description: 'Expressions, characters, gestures & avatars' },
  { id: 'home-living', label: 'Home & Living', description: 'Furniture, appliances, clocks & everyday items' },
  { id: 'sports-games', label: 'Sports & Games', description: 'Balls, fitness, tabletop, arcade & chess' },
  { id: 'health-science', label: 'Health & Science', description: 'Medical, biology, labware & space exploration' },
  { id: 'celebration-magic', label: 'Celebration & Magic', description: 'Parties, holidays, sparkles & enchantments' }
];

export type SoundProfile =
  | 'brass-chime'
  | 'double-thump'
  | 'lid-pop'
  | 'bubble-pop'
  | 'shutter-click'
  | 'wood-tap'
  | 'metal-clink'
  | 'whoosh-launch'
  | 'sparkle-chime'
  | 'spring-boing'
  | 'tick-mech'
  | 'paper-rustle'
  | 'water-drop'
  | 'electric-zap'
  | 'soft-thud'
  | 'music-note';

export type RigPreset =
  | 'swing-lag'
  | 'double-thump'
  | 'lid-pop'
  | 'launch-flame'
  | 'shutter-snap'
  | 'hinge-open'
  | 'shackle-pop'
  | 'spin-spring'
  | 'bounce-squash'
  | 'pendulum'
  | 'wiggle-ring'
  | 'tick-tock'
  | 'snip-clamp'
  | 'float-bob'
  | 'peek-pop'
  | 'tilt-pour'
  | 'spark-burst'
  | 'press-click'
  | 'slide-glide'
  | 'wave-ripple'
  | 'draw-write'
  | 'blink-wink'
  | 'shake-no'
  | 'heartbeat-wave'
  | 'flip-turn';

export type ShapeElement =
  | { type: 'path'; d: string; fillDot?: boolean }
  | { type: 'circle'; cx: number; cy: number; r: number; fillDot?: boolean }
  | { type: 'rect'; x: number; y: number; width: number; height: number; rx?: number }
  | { type: 'line'; x1: number; y1: number; x2: number; y2: number }
  | { type: 'polyline'; points: string }
  | { type: 'polygon'; points: string }
  | { type: 'ellipse'; cx: number; cy: number; rx: number; ry: number };

export interface RigLayer {
  role: 'primary' | 'secondary' | 'accent' | 'detail';
  /** Pivot point in 0..24 SVG viewBox coordinates */
  pivot?: [number, number];
  /** Whether closed geometry can receive duotone/solid fill */
  fillable?: boolean;
  /** In Solid style, punches clean negative space over earlier layers */
  cutout?: boolean;
  /** Glass layer treatment */
  glass?: 'back' | 'front' | 'accent';
  shapes: ShapeElement[];
}

export interface SpringConfig {
  stiffness: number;
  damping: number;
  mass: number;
}

export interface IconDef {
  id: string;
  name: string;
  category: CategoryId;
  tags: string[];
  sound: SoundProfile;
  preset: RigPreset;
  spring?: Partial<SpringConfig>;
  layers: RigLayer[];
}
