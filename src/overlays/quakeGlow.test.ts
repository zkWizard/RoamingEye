import { describe, expect, it } from "vitest";
import { Group, ShaderMaterial } from "three";
import { mountQuakeGlow, type GlowQuake } from "./quakeGlow";
import { answerMarkerPx, answerRingPx } from "../ask/quakeMarkers";

function quake(extra: Partial<GlowQuake> = {}): GlowQuake {
  return {
    lat: -6,
    lon: 120,
    depthKm: 20,
    magnitude: 5,
    time: Date.UTC(2026, 11, 9, 12),
    ...extra,
  };
}

describe("mountQuakeGlow", () => {
  const now = Date.UTC(2026, 11, 9, 18);

  it("sizes each mark by magnitude, pulses the last hour, and rings the biggest", () => {
    const events = [
      quake({ magnitude: 4.6, time: now - 3 * 60 * 60 * 1000, lat: -6 }),
      quake({ magnitude: 6.8, time: now - 20 * 60 * 1000, lat: -5.2 }),
      quake({ magnitude: 5.4, time: now - 10 * 60 * 1000, lat: -7 }),
    ];
    const group = new Group();
    const glow = mountQuakeGlow(group, events, 1.01, now);
    expect(glow).not.toBeNull();
    if (!glow) return;
    const size = glow.points.geometry.getAttribute("aSize");
    const pulse = glow.points.geometry.getAttribute("aPulse");
    expect(size.getX(0)).toBe(answerMarkerPx(4.6));
    expect(size.getX(1)).toBe(answerMarkerPx(6.8));
    expect(size.getX(2)).toBe(answerMarkerPx(5.4));
    expect(size.getX(1)).toBeGreaterThan(size.getX(2));
    expect(pulse.getX(0)).toBe(0);
    expect(pulse.getX(1)).toBe(1);
    expect(pulse.getX(2)).toBe(1);
    expect(glow.ring.geometry.getAttribute("aSize").getX(0)).toBe(
      answerRingPx(6.8)
    );
    const discAt = glow.points.geometry.getAttribute("position");
    const ringAt = glow.ring.geometry.getAttribute("position");
    expect(ringAt.getX(0)).toBeCloseTo(discAt.getX(1));
    expect(ringAt.getY(0)).toBeCloseTo(discAt.getY(1));
    expect(ringAt.getZ(0)).toBeCloseTo(discAt.getZ(1));
    expect(group.children).toHaveLength(2);
    const disc = glow.points.material as ShaderMaterial;
    const ring = glow.ring.material as ShaderMaterial;
    expect(disc.depthTest).toBe(false);
    expect(ring.depthTest).toBe(false);
    expect(disc.fragmentShader).not.toContain("vec3(1.0)");
    expect(disc.fragmentShader).toContain("vec3(0.04, 0.05, 0.08)");
    expect(ring.fragmentShader).toContain("0.04, 0.05, 0.08");
    expect(ring.fragmentShader).not.toContain("0.96, 0.97, 0.98");
    glow.dispose();
    expect(group.children).toHaveLength(0);
  });

  it("draws nothing when the answer counted no quakes", () => {
    expect(mountQuakeGlow(new Group(), [], 1, now)).toBeNull();
  });
});
