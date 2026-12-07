import type { IconDef, RigLayer, RigPreset, SpringConfig } from '../types';

export interface SpringKeyframe {
  /** Time in milliseconds after trigger when this stage begins */
  atMs: number;
  /** Target pose values the spring smoothly pulls toward (omitted axes keep previous target) */
  tx?: number;
  ty?: number;
  rot?: number;
  sx?: number;
  sy?: number;
  skewX?: number;
  op?: number;
  /** Optional instantaneous velocity kick for sharp mechanical impacts */
  vx?: number;
  vy?: number;
  vrot?: number;
  vsx?: number;
  vsy?: number;
  /** Optional per-stage spring parameters (e.g. taut launch vs. heavy landing) */
  spring?: Partial<SpringConfig>;
  /** If true, instantly reset transform to rest once settled at this pose (for symmetric rotations like +90°/+180°) */
  snapReset?: boolean;
}

export interface RoleMotion {
  spring: SpringConfig;
  stages: SpringKeyframe[];
  /** Override pivot for this role if needed (in 0..24 SVG units) */
  pivotOverride?: [number, number];
}

export interface ChoreographySpec {
  /** Short human description of the physical intent */
  intent: string;
  /** Horizontal stereo pan sweep (-1..1) matching the motion direction */
  panSweep?: number;
  primary: RoleMotion;
  secondary?: RoleMotion;
  accent?: RoleMotion;
  detail?: RoleMotion;
}

const S = {
  /** Crisp mechanical detent : taut, virtually zero rubber wobble */
  mech: { stiffness: 520, damping: 28, mass: 0.9 },
  /** Firm decisive motion with slight organic overshoot */
  firm: { stiffness: 380, damping: 20, mass: 1.0 },
  /** Expressive pop with clean settle */
  pop: { stiffness: 360, damping: 16, mass: 0.9 },
  /** Smooth weighted glide / return */
  glide: { stiffness: 210, damping: 22, mass: 1.0 },
  /** Pendulum / swing : natural damped oscillation */
  swing: { stiffness: 230, damping: 12, mass: 1.0 },
  /** Lags behind primary like a physical clapper or tassel */
  lag: { stiffness: 185, damping: 9.5, mass: 1.05 },
  /** Organic fluid / flame / steam / levitation */
  fluid: { stiffness: 150, damping: 14, mass: 1.05 },
  /** Ultra-fast crisp blink / flash / shutter */
  snap: { stiffness: 760, damping: 30, mass: 0.7 },
  /** Heavy grounded reaction */
  heavy: { stiffness: 420, damping: 24, mass: 1.2 }
} as const;

const STILL: RoleMotion = {
  spring: S.heavy,
  stages: [{ atMs: 0, tx: 0, ty: 0, rot: 0, sx: 1, sy: 1, skewX: 0, op: 1 }]
};

const REST: SpringKeyframe = {
  atMs: 0,
  tx: 0,
  ty: 0,
  rot: 0,
  sx: 1,
  sy: 1,
  skewX: 0,
  op: 1
};

const restAt = (atMs: number, spring?: Partial<SpringConfig>): SpringKeyframe => ({
  ...REST,
  atMs,
  spring
});

/**
 * 25 intentional, multi-stage physical choreographies (Anticipation -> Action -> Follow-through -> Rest).
 * Grounded parts stay anchored or absorb landing reactions instead of bouncing blindly.
 */
export const CHOREOGRAPHIES: Record<RigPreset, ChoreographySpec> = {
  'swing-lag': {
    intent: 'swings on top hinge while secondary weight lags out of phase',
    panSweep: 0.24,
    primary: {
      spring: S.swing,
      stages: [
        { atMs: 0, rot: -16 },
        { atMs: 115, rot: 13 },
        { atMs: 240, rot: -6 },
        restAt(355, S.firm)
      ]
    },
    secondary: {
      spring: S.lag,
      stages: [
        { atMs: 55, rot: -26, tx: -1.5 },
        { atMs: 175, rot: 22, tx: 1.4 },
        { atMs: 300, rot: -10, tx: -0.6 },
        restAt(410, S.glide)
      ]
    },
    accent: {
      spring: S.firm,
      stages: [
        { atMs: 0, rot: -8 },
        { atMs: 115, rot: 6 },
        restAt(260)
      ]
    },
    detail: {
      spring: S.swing,
      stages: [
        { atMs: 0, rot: -16 },
        { atMs: 115, rot: 13 },
        { atMs: 240, rot: -6 },
        restAt(355, S.firm)
      ]
    }
  },

  'double-thump': {
    intent: 'crisp systole-diastole double beat with calm settle',
    panSweep: 0,
    primary: {
      spring: S.mech,
      stages: [
        { atMs: 0, sx: 0.94, sy: 0.94 },
        { atMs: 55, sx: 1.2, sy: 1.2, spring: S.firm },
        { atMs: 145, sx: 0.98, sy: 0.98, spring: S.mech },
        { atMs: 215, sx: 1.12, sy: 1.12, spring: S.firm },
        restAt(305, S.glide)
      ]
    },
    secondary: {
      spring: S.mech,
      stages: [
        { atMs: 55, sx: 1.16, sy: 1.16 },
        { atMs: 145, sx: 0.98, sy: 0.98 },
        { atMs: 215, sx: 1.08, sy: 1.08 },
        restAt(305, S.glide)
      ]
    },
    accent: {
      spring: S.snap,
      stages: [
        { atMs: 45, sx: 0.4, sy: 0.4, op: 0.3 },
        { atMs: 95, sx: 1.35, sy: 1.35, op: 1 },
        restAt(260, S.glide)
      ]
    },
    detail: {
      spring: S.mech,
      stages: [
        { atMs: 0, sx: 0.94, sy: 0.94 },
        { atMs: 55, sx: 1.2, sy: 1.2 },
        { atMs: 145, sx: 0.98, sy: 0.98 },
        { atMs: 215, sx: 1.12, sy: 1.12 },
        restAt(305, S.glide)
      ]
    }
  },

  'lid-pop': {
    intent: 'anticipation crouch → lid pops & hangs → box absorbs landing',
    panSweep: -0.1,
    primary: {
      spring: S.mech,
      stages: [
        { atMs: 0, ty: 1.1, sx: 1.07, sy: 0.9 },
        { atMs: 80, ty: 0, sx: 0.98, sy: 1.03, spring: S.firm },
        { atMs: 200, ty: 0, sx: 1, sy: 1 },
        { atMs: 310, ty: 0.85, sx: 1.05, sy: 0.93, spring: S.mech },
        restAt(395, S.glide)
      ]
    },
    secondary: {
      spring: S.pop,
      stages: [
        { atMs: 0, ty: 1.1, rot: 0 },
        { atMs: 80, ty: -4.4, rot: -15, spring: S.firm },
        { atMs: 245, ty: 0, rot: 0, spring: S.mech }
      ]
    },
    accent: {
      spring: S.pop,
      stages: [
        { atMs: 0, ty: 1.1, rot: 0 },
        { atMs: 92, ty: -5.2, rot: -20, sx: 1.12, sy: 1.12, spring: S.firm },
        { atMs: 255, ty: 0, rot: 0, sx: 1, sy: 1, spring: S.mech }
      ]
    },
    detail: {
      spring: S.mech,
      stages: [
        { atMs: 0, ty: 1.1, sx: 1.07, sy: 0.9 },
        { atMs: 80, ty: 0, sx: 0.98, sy: 1.03 },
        { atMs: 310, ty: 0.85, sx: 1.05, sy: 0.93 },
        restAt(395, S.glide)
      ]
    }
  },

  'launch-flame': {
    intent: 'ignition crouch → diagonal surge with roaring exhaust → smooth dock',
    panSweep: 0.32,
    primary: {
      spring: S.firm,
      stages: [
        { atMs: 0, tx: -1.4, ty: 1.4, sx: 0.95, sy: 0.95, spring: S.mech },
        { atMs: 90, tx: 3.5, ty: -3.5, sx: 1.03, sy: 1.03, spring: S.firm },
        restAt(295, S.glide)
      ]
    },
    secondary: {
      spring: S.firm,
      stages: [
        { atMs: 0, tx: -1.4, ty: 1.4, sx: 0.95, sy: 0.95, spring: S.mech },
        { atMs: 90, tx: 3.5, ty: -3.5, sx: 1.03, sy: 1.03, spring: S.firm },
        restAt(295, S.glide)
      ]
    },
    accent: {
      spring: S.snap,
      stages: [
        { atMs: 0, tx: -1.4, ty: 1.4, sx: 0.7, sy: 0.7, op: 0.5 },
        { atMs: 85, tx: 1.8, ty: -1.8, sx: 1.45, sy: 1.5, op: 1 },
        { atMs: 175, tx: 2.2, ty: -2.2, sx: 1.05, sy: 1.15, op: 0.75 },
        { atMs: 240, tx: 1.6, ty: -1.6, sx: 1.3, sy: 1.35, op: 1 },
        restAt(310, S.glide)
      ]
    },
    detail: {
      spring: S.firm,
      stages: [
        { atMs: 0, tx: -1.4, ty: 1.4 },
        { atMs: 90, tx: 3.5, ty: -3.5 },
        restAt(295, S.glide)
      ]
    }
  },

  'shutter-snap': {
    intent: 'tactile shutter press → iris snaps closed → flash fires & reopens',
    panSweep: 0,
    primary: {
      spring: S.mech,
      stages: [
        { atMs: 0, ty: 1.0, sx: 1.03, sy: 0.96 },
        { atMs: 95, ty: -0.3, sx: 1, sy: 1 },
        restAt(210, S.glide)
      ]
    },
    secondary: {
      spring: S.snap,
      stages: [
        { atMs: 0, sx: 0.52, sy: 0.52, rot: 28 },
        { atMs: 105, sx: 1.06, sy: 1.06, rot: 0, spring: S.firm },
        restAt(220, S.mech)
      ]
    },
    accent: {
      spring: S.snap,
      stages: [
        { atMs: 0, sx: 0.6, sy: 0.6, op: 0.35 },
        { atMs: 70, sx: 2.1, sy: 2.1, op: 1 },
        { atMs: 155, sx: 0.85, sy: 0.85, op: 0.5 },
        restAt(240, S.glide)
      ]
    },
    detail: {
      spring: S.mech,
      stages: [
        { atMs: 0, ty: 1.0 },
        restAt(120)
      ]
    }
  },

  'hinge-open': {
    intent: 'body anchors while hinged flap opens smoothly, holds, and closes',
    panSweep: 0.12,
    primary: {
      spring: S.heavy,
      stages: [
        { atMs: 0, ty: 0.45 },
        { atMs: 310, ty: 0.55 },
        restAt(390)
      ]
    },
    secondary: {
      spring: S.firm,
      stages: [
        { atMs: 0, sy: -0.68, ty: -0.4 },
        { atMs: 285, sy: 1, ty: 0, spring: S.mech }
      ]
    },
    accent: {
      spring: S.firm,
      stages: [
        { atMs: 75, ty: -2.6, sx: 1.06, sy: 1.06 },
        restAt(265, S.mech)
      ]
    },
    detail: {
      spring: S.heavy,
      stages: [
        { atMs: 0, ty: 0.45 },
        restAt(360)
      ]
    }
  },

  'shackle-pop': {
    intent: 'crisp unlock detent → shackle lifts & swings open → clicks shut',
    panSweep: 0.1,
    primary: {
      spring: S.heavy,
      stages: [
        { atMs: 0, ty: 0.55 },
        { atMs: 90, ty: 0 },
        { atMs: 365, ty: 0.75, spring: S.mech },
        restAt(435, S.glide)
      ]
    },
    secondary: {
      spring: S.mech,
      stages: [
        { atMs: 45, ty: -3.0, rot: 0 },
        { atMs: 120, ty: -3.2, rot: -18, spring: S.firm },
        { atMs: 315, ty: 0, rot: 0, spring: S.mech }
      ]
    },
    accent: {
      spring: S.snap,
      stages: [
        { atMs: 80, sx: 1.25, sy: 1.25 },
        restAt(240, S.glide)
      ]
    },
    detail: {
      spring: S.mech,
      stages: [
        { atMs: 0, rot: 32 },
        { atMs: 300, rot: 0 }
      ]
    }
  },

  'spin-spring': {
    intent: 'smooth mechanical forward turn to symmetric angle with zero rewind',
    panSweep: 0.1,
    primary: {
      spring: { stiffness: 240, damping: 24, mass: 1.0 },
      stages: [
        { atMs: 0, rot: 90, snapReset: true }
      ]
    },
    secondary: STILL,
    accent: {
      spring: S.firm,
      stages: [
        { atMs: 0, sx: 1.12, sy: 1.12 },
        restAt(220, S.glide)
      ]
    },
    detail: {
      spring: { stiffness: 240, damping: 24, mass: 1.0 },
      stages: [
        { atMs: 0, rot: 90, snapReset: true }
      ]
    }
  },

  'bounce-squash': {
    intent: 'grounded anticipation → crisp purposeful lift → weighted settle',
    panSweep: 0,
    primary: {
      spring: S.firm,
      stages: [
        { atMs: 0, ty: 1.2, sx: 1.08, sy: 0.9, spring: S.mech },
        { atMs: 75, ty: -2.8, sx: 0.95, sy: 1.06, spring: S.firm },
        { atMs: 210, ty: 0.7, sx: 1.05, sy: 0.94, spring: S.mech },
        restAt(300, S.glide)
      ]
    },
    secondary: {
      spring: S.firm,
      stages: [
        { atMs: 0, ty: 1.2, sx: 1.05, sy: 0.93, spring: S.mech },
        { atMs: 90, ty: -3.2, sx: 0.97, sy: 1.04, spring: S.firm },
        { atMs: 225, ty: 0.5, sx: 1.03, sy: 0.96, spring: S.mech },
        restAt(315, S.glide)
      ]
    },
    accent: {
      spring: S.pop,
      stages: [
        { atMs: 95, ty: -3.4, sx: 1.2, sy: 1.2 },
        restAt(275, S.glide)
      ]
    },
    detail: {
      spring: S.firm,
      stages: [
        { atMs: 0, ty: 1.2 },
        { atMs: 75, ty: -2.8 },
        { atMs: 210, ty: 0.7 },
        restAt(300, S.glide)
      ]
    }
  },

  'pendulum': {
    intent: 'gentle weighted sway from anchor point like leaf or lantern',
    panSweep: 0.2,
    primary: {
      spring: S.swing,
      stages: [
        { atMs: 0, rot: -15 },
        { atMs: 145, rot: 11 },
        { atMs: 290, rot: -5 },
        restAt(420, S.glide)
      ]
    },
    secondary: {
      spring: S.lag,
      stages: [
        { atMs: 45, rot: -19 },
        { atMs: 190, rot: 14 },
        { atMs: 335, rot: -6 },
        restAt(460, S.glide)
      ]
    },
    accent: {
      spring: S.fluid,
      stages: [
        { atMs: 60, ty: -1.6, rot: 10 },
        restAt(340, S.glide)
      ]
    },
    detail: {
      spring: S.swing,
      stages: [
        { atMs: 0, rot: -15 },
        { atMs: 145, rot: 11 },
        { atMs: 290, rot: -5 },
        restAt(420, S.glide)
      ]
    }
  },

  'wiggle-ring': {
    intent: 'alert lift + crisp double-ring oscillation + immediate settle',
    panSweep: 0.16,
    primary: {
      spring: S.mech,
      stages: [
        { atMs: 0, ty: -1.3, rot: -14 },
        { atMs: 75, ty: -1.3, rot: 14 },
        { atMs: 150, ty: -1.0, rot: -10 },
        { atMs: 225, ty: -0.6, rot: 7 },
        restAt(300, S.mech)
      ]
    },
    secondary: STILL,
    accent: {
      spring: S.snap,
      stages: [
        { atMs: 20, tx: 1.6, sx: 1.25, sy: 1.25, op: 1 },
        { atMs: 130, tx: 2.4, sx: 1.35, sy: 1.35, op: 0.3 },
        { atMs: 185, tx: 1.6, sx: 1.25, sy: 1.25, op: 1 },
        restAt(300, S.glide)
      ]
    },
    detail: {
      spring: S.mech,
      stages: [
        { atMs: 0, ty: -1.3, rot: -14 },
        { atMs: 75, ty: -1.3, rot: 14 },
        { atMs: 150, ty: -1.0, rot: -10 },
        restAt(300, S.mech)
      ]
    }
  },

  'tick-tock': {
    intent: 'dial stays planted while hands advance in two crisp mechanical ticks',
    panSweep: 0.06,
    primary: STILL,
    secondary: {
      spring: S.mech,
      stages: [
        { atMs: 0, rot: 36 },
        { atMs: 150, rot: 72 },
        restAt(340, S.glide)
      ]
    },
    accent: {
      spring: S.mech,
      stages: [
        { atMs: 25, rot: 12 },
        { atMs: 175, rot: 24 },
        restAt(355, S.glide)
      ]
    },
    detail: STILL
  },

  'snip-clamp': {
    intent: 'blades open wide → crisp double snip shut around hinge pivot',
    panSweep: 0,
    primary: {
      spring: S.mech,
      stages: [
        { atMs: 0, rot: -15 },
        { atMs: 85, rot: 10 },
        { atMs: 175, rot: -12 },
        { atMs: 255, rot: 7 },
        restAt(345, S.glide)
      ]
    },
    secondary: {
      spring: S.mech,
      stages: [
        { atMs: 0, rot: 15 },
        { atMs: 85, rot: -10 },
        { atMs: 175, rot: 12 },
        { atMs: 255, rot: -7 },
        restAt(345, S.glide)
      ]
    },
    accent: STILL,
    detail: STILL
  },

  'float-bob': {
    intent: 'buoyant airy levitation with gentle drift and unhurried return',
    panSweep: 0.14,
    primary: {
      spring: S.fluid,
      stages: [
        { atMs: 0, ty: -2.4, rot: -4.5 },
        { atMs: 195, ty: -1.8, rot: 4.5 },
        restAt(400, S.fluid)
      ]
    },
    secondary: {
      spring: S.fluid,
      stages: [
        { atMs: 35, ty: -2.8, rot: -3 },
        { atMs: 230, ty: -1.5, rot: 4 },
        restAt(430, S.fluid)
      ]
    },
    accent: {
      spring: S.fluid,
      stages: [
        { atMs: 50, ty: -2.0, op: 0.45 },
        { atMs: 210, ty: -3.0, op: 1 },
        restAt(410, S.fluid)
      ]
    },
    detail: {
      spring: S.fluid,
      stages: [
        { atMs: 0, ty: -2.4, rot: -4.5 },
        { atMs: 195, ty: -1.8, rot: 4.5 },
        restAt(400, S.fluid)
      ]
    }
  },

  'peek-pop': {
    intent: 'base stays grounded while rising detail peeks upward and settles',
    panSweep: 0,
    primary: {
      spring: S.heavy,
      stages: [
        { atMs: 0, ty: 0.5 },
        restAt(180)
      ]
    },
    secondary: STILL,
    accent: {
      spring: S.fluid,
      stages: [
        { atMs: 0, ty: 1.0, op: 0.35, skewX: -6 },
        { atMs: 95, ty: -2.6, op: 1, skewX: 7 },
        { atMs: 245, ty: -3.4, op: 0.4, skewX: -5 },
        restAt(365, S.glide)
      ]
    },
    detail: {
      spring: S.firm,
      stages: [
        { atMs: 40, ty: -1.6 },
        restAt(260, S.glide)
      ]
    }
  },

  'tilt-pour': {
    intent: 'vessel tilts decisively to pour while droplet streams downward',
    panSweep: -0.18,
    primary: {
      spring: S.firm,
      stages: [
        { atMs: 0, rot: -22, ty: -0.8 },
        { atMs: 250, rot: 0, ty: 0, spring: S.glide }
      ]
    },
    secondary: {
      spring: S.firm,
      stages: [
        { atMs: 0, rot: -22, ty: -0.8 },
        { atMs: 250, rot: 0, ty: 0, spring: S.glide }
      ]
    },
    accent: {
      spring: S.snap,
      stages: [
        { atMs: 50, ty: 0, op: 0.3, sx: 0.7, sy: 0.7 },
        { atMs: 105, ty: 2.8, op: 1, sx: 0.9, sy: 1.25 },
        { atMs: 235, ty: 4.2, op: 0.15, sx: 0.7, sy: 0.9 },
        restAt(330, S.glide)
      ]
    },
    detail: {
      spring: S.firm,
      stages: [
        { atMs: 0, rot: -22, ty: -0.8 },
        restAt(250, S.glide)
      ]
    }
  },

  'spark-burst': {
    intent: 'core energizes cleanly while outer sparks bloom and twinkle',
    panSweep: 0,
    primary: {
      spring: S.firm,
      stages: [
        { atMs: 0, sx: 0.93, sy: 0.93 },
        { atMs: 65, sx: 1.12, sy: 1.12 },
        restAt(230, S.glide)
      ]
    },
    secondary: {
      spring: S.firm,
      stages: [
        { atMs: 30, sx: 1.15, sy: 1.15, rot: 12 },
        restAt(240, S.glide)
      ]
    },
    accent: {
      spring: S.snap,
      stages: [
        { atMs: 0, sx: 0.45, sy: 0.45, op: 0.25, rot: -20 },
        { atMs: 75, sx: 1.38, sy: 1.38, op: 1, rot: 45 },
        restAt(255, S.glide)
      ]
    },
    detail: {
      spring: S.firm,
      stages: [
        { atMs: 0, sx: 0.93, sy: 0.93 },
        { atMs: 65, sx: 1.12, sy: 1.12 },
        restAt(230, S.glide)
      ]
    }
  },

  'press-click': {
    intent: 'crisp mechanical push down, brief hold, clean snap back',
    panSweep: 0,
    primary: {
      spring: S.mech,
      stages: [
        { atMs: 0, ty: 1.8, sx: 1.03, sy: 0.95 },
        { atMs: 110, ty: 0, sx: 1, sy: 1, spring: S.firm }
      ]
    },
    secondary: {
      spring: S.mech,
      stages: [
        { atMs: 0, ty: 2.1, sx: 0.96, sy: 0.96 },
        { atMs: 110, ty: 0, sx: 1, sy: 1 }
      ]
    },
    accent: {
      spring: S.snap,
      stages: [
        { atMs: 85, sx: 1.25, sy: 1.25, op: 1 },
        restAt(210, S.glide)
      ]
    },
    detail: {
      spring: S.mech,
      stages: [
        { atMs: 0, ty: 1.8 },
        { atMs: 110, ty: 0 }
      ]
    }
  },

  'slide-glide': {
    intent: 'subtle pullback → purposeful directional glide → smooth brake',
    panSweep: 0.3,
    primary: {
      spring: S.firm,
      stages: [
        { atMs: 0, tx: -1.1, spring: S.mech },
        { atMs: 75, tx: 3.4, spring: S.firm },
        restAt(255, S.glide)
      ]
    },
    secondary: {
      spring: S.firm,
      stages: [
        { atMs: 0, tx: -0.9, spring: S.mech },
        { atMs: 85, tx: 2.8, spring: S.firm },
        restAt(265, S.glide)
      ]
    },
    accent: {
      spring: S.snap,
      stages: [
        { atMs: 65, tx: -1.8, op: 0.35, sx: 1.2 },
        restAt(240, S.glide)
      ]
    },
    detail: {
      spring: S.firm,
      stages: [
        { atMs: 0, tx: -1.1 },
        { atMs: 75, tx: 3.4 },
        restAt(255, S.glide)
      ]
    }
  },

  'wave-ripple': {
    intent: 'staggered outward wave propagation with clean opacity pulse',
    panSweep: 0.14,
    primary: {
      spring: S.firm,
      stages: [
        { atMs: 0, sx: 1.09, sy: 1.09 },
        restAt(180, S.glide)
      ]
    },
    secondary: {
      spring: S.firm,
      stages: [
        { atMs: 0, op: 0.35, sx: 0.92, sy: 0.92 },
        { atMs: 75, op: 1, sx: 1.12, sy: 1.12 },
        restAt(255, S.glide)
      ]
    },
    accent: {
      spring: S.firm,
      stages: [
        { atMs: 0, op: 0.25, sx: 0.9, sy: 0.9 },
        { atMs: 145, op: 1, sx: 1.16, sy: 1.16 },
        restAt(325, S.glide)
      ]
    },
    detail: STILL
  },

  'draw-write': {
    intent: 'nib touches down and sketches two crisp purposeful strokes',
    panSweep: 0.16,
    primary: {
      spring: S.mech,
      stages: [
        { atMs: 0, tx: -1.4, ty: 1.2, rot: -10 },
        { atMs: 90, tx: 1.2, ty: -0.6, rot: 8 },
        { atMs: 180, tx: 2.6, ty: 0.5, rot: -5 },
        restAt(290, S.glide)
      ]
    },
    secondary: STILL,
    accent: {
      spring: S.snap,
      stages: [
        { atMs: 70, sx: 1.25, sy: 1.25, op: 1 },
        restAt(240, S.glide)
      ]
    },
    detail: {
      spring: S.mech,
      stages: [
        { atMs: 0, tx: -1.4, ty: 1.2, rot: -10 },
        { atMs: 90, tx: 1.2, ty: -0.6, rot: 8 },
        { atMs: 180, tx: 2.6, ty: 0.5, rot: -5 },
        restAt(290, S.glide)
      ]
    }
  },

  'blink-wink': {
    intent: 'natural eye blink + friendly head tilt and subtle nod',
    panSweep: 0,
    primary: {
      spring: S.firm,
      stages: [
        { atMs: 0, rot: -5, ty: -0.6 },
        { atMs: 180, rot: 3.5, ty: 0 },
        restAt(330, S.glide)
      ]
    },
    secondary: {
      spring: S.snap,
      stages: [
        { atMs: 20, sy: 0.12, sx: 1.12 },
        { atMs: 120, sy: 1.0, sx: 1.0, spring: S.firm }
      ]
    },
    accent: {
      spring: S.swing,
      stages: [
        { atMs: 0, rot: -18 },
        { atMs: 140, rot: 14 },
        restAt(300, S.glide)
      ]
    },
    detail: {
      spring: S.firm,
      stages: [
        { atMs: 0, rot: -5, ty: -0.6 },
        { atMs: 180, rot: 3.5, ty: 0 },
        restAt(330, S.glide)
      ]
    }
  },

  'shake-no': {
    intent: 'firm horizontal "no" head-shake with taut mechanical stop',
    panSweep: 0.22,
    primary: {
      spring: S.mech,
      stages: [
        { atMs: 0, tx: -2.4, rot: -4 },
        { atMs: 85, tx: 2.4, rot: 4 },
        { atMs: 170, tx: -1.2, rot: -2 },
        restAt(250, S.mech)
      ]
    },
    secondary: {
      spring: S.mech,
      stages: [
        { atMs: 0, tx: -2.4, rot: -4 },
        { atMs: 85, tx: 2.4, rot: 4 },
        { atMs: 170, tx: -1.2, rot: -2 },
        restAt(250, S.mech)
      ]
    },
    accent: {
      spring: S.mech,
      stages: [
        { atMs: 0, tx: -2.4, rot: -4 },
        { atMs: 85, tx: 2.4, rot: 4 },
        { atMs: 170, tx: -1.2, rot: -2 },
        restAt(250, S.mech)
      ]
    },
    detail: {
      spring: S.mech,
      stages: [
        { atMs: 0, tx: -2.4 },
        { atMs: 85, tx: 2.4 },
        { atMs: 170, tx: -1.2 },
        restAt(250, S.mech)
      ]
    }
  },

  'heartbeat-wave': {
    intent: 'container anchors while signal levels surge in rhythmic cascade',
    panSweep: 0.12,
    primary: STILL,
    secondary: {
      spring: S.firm,
      stages: [
        { atMs: 0, sy: 1.28, ty: -0.8 },
        { atMs: 120, sy: 0.85, ty: 0.4 },
        restAt(260, S.glide)
      ]
    },
    accent: {
      spring: S.firm,
      stages: [
        { atMs: 55, sy: 1.35, ty: -1.1 },
        { atMs: 175, sy: 0.9, ty: 0.2 },
        restAt(310, S.glide)
      ]
    },
    detail: {
      spring: S.firm,
      stages: [
        { atMs: 30, sy: 1.18, ty: -0.5 },
        restAt(240, S.glide)
      ]
    }
  },

  'flip-turn': {
    intent: 'purposeful 180° flip/turn around center axis and crisp settle',
    panSweep: 0.1,
    primary: {
      spring: S.firm,
      stages: [
        { atMs: 0, ty: -1.4, sx: 0.12 },
        { atMs: 140, ty: 0, sx: 1.0, spring: S.mech }
      ]
    },
    secondary: {
      spring: S.firm,
      stages: [
        { atMs: 0, ty: -1.4, sx: 0.12 },
        { atMs: 140, ty: 0, sx: 1.0, spring: S.mech }
      ]
    },
    accent: {
      spring: S.snap,
      stages: [
        { atMs: 120, sx: 1.3, sy: 1.3, op: 1 },
        restAt(260, S.glide)
      ]
    },
    detail: {
      spring: S.firm,
      stages: [
        { atMs: 0, ty: -1.4, sx: 0.12 },
        { atMs: 140, ty: 0, sx: 1.0, spring: S.mech }
      ]
    }
  }
};

/**
 * Bespoke, object-specific intentional choreographies that match exact physical mechanics
 * (e.g., key inserts & turns in lock, umbrella snaps open, campfire logs stay planted while flames dance,
 * lightning strikes twice, hourglass flips 180° cleanly, home opens its front door).
 */
export const ICON_CHOREOGRAPHIES: Partial<Record<string, ChoreographySpec>> = {
  snowflake: {
    intent: 'glides gently through a crisp 60° hexagonal turn',
    panSweep: 0,
    primary: {
      spring: { stiffness: 180, damping: 22, mass: 1.0 },
      stages: [{ atMs: 0, rot: 60, snapReset: true }]
    },
    secondary: {
      spring: { stiffness: 180, damping: 22, mass: 1.0 },
      stages: [{ atMs: 0, rot: 60, snapReset: true }]
    },
    accent: {
      spring: S.fluid,
      stages: [
        { atMs: 0, sx: 1.18, sy: 1.18 },
        restAt(240, S.glide)
      ]
    }
  },
  flame: {
    intent: 'outer flame sways and licks upward while inner core dances out of phase',
    panSweep: 0,
    primary: {
      spring: S.fluid,
      stages: [
        { atMs: 0, sy: 1.14, sx: 0.93, skewX: -9 },
        { atMs: 125, sy: 0.95, sx: 1.05, skewX: 10 },
        { atMs: 250, sy: 1.1, sx: 0.95, skewX: -5 },
        restAt(370, S.fluid)
      ]
    },
    accent: {
      spring: S.fluid,
      stages: [
        { atMs: 40, sy: 1.22, sx: 0.88, skewX: 11 },
        { atMs: 170, sy: 0.92, sx: 1.08, skewX: -10 },
        restAt(340, S.fluid)
      ]
    }
  },
  'cloud-lightning': {
    intent: 'cloud rumbles overhead while lightning bolt strikes down and flashes twice',
    panSweep: 0.12,
    primary: {
      spring: S.mech,
      stages: [
        { atMs: 0, tx: -1.0, ty: -0.5 },
        { atMs: 85, tx: 1.0, ty: -0.3 },
        restAt(220, S.glide)
      ]
    },
    accent: {
      spring: S.snap,
      stages: [
        { atMs: 0, ty: -1.4, op: 0.15, sx: 0.85, sy: 0.85 },
        { atMs: 55, ty: 2.0, op: 1, sx: 1.1, sy: 1.12 },
        { atMs: 135, ty: 1.2, op: 0.2 },
        { atMs: 190, ty: 2.2, op: 1, sx: 1.12, sy: 1.12 },
        restAt(305, S.glide)
      ]
    }
  },
  hourglass: {
    intent: 'flips a clean 180° smoothly while sand trickles down',
    panSweep: 0,
    primary: {
      spring: { stiffness: 190, damping: 22, mass: 1.0 },
      stages: [{ atMs: 0, rot: 180, snapReset: true }]
    },
    secondary: {
      spring: { stiffness: 190, damping: 22, mass: 1.0 },
      stages: [{ atMs: 0, rot: 180, snapReset: true }]
    },
    accent: {
      spring: { stiffness: 190, damping: 22, mass: 1.0 },
      stages: [
        { atMs: 0, rot: 180, op: 0.55 },
        { atMs: 260, rot: 180, op: 1, snapReset: true }
      ]
    }
  }
}

export function getChoreography(icon: IconDef): ChoreographySpec {
  return ICON_CHOREOGRAPHIES[icon.id] ?? CHOREOGRAPHIES[icon.preset] ?? CHOREOGRAPHIES['bounce-squash'];
}

export function getRoleMotion(
  iconOrPreset: IconDef | RigPreset,
  role: RigLayer['role'],
  override?: Partial<SpringConfig>
): RoleMotion {
  const spec =
    typeof iconOrPreset === 'string'
      ? CHOREOGRAPHIES[iconOrPreset] ?? CHOREOGRAPHIES['bounce-squash']
      : getChoreography(iconOrPreset);
  const base = spec[role] ?? spec.primary;
  if (!override) return base;
  return {
    ...base,
    spring: {
      stiffness: override.stiffness ?? base.spring.stiffness,
      damping: override.damping ?? base.spring.damping,
      mass: override.mass ?? base.spring.mass
    }
  };
}
