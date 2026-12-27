import type { Bounds } from "./imagery";

/**
 * A first close-up pass paints the drawn box as it is. Cropping that pass
 * changes the mesh, and the finished pick then throws the first photo away.
 */
export function studyMosaicMayCrop(partial: boolean): boolean {
  return !partial;
}

/** The opening frame waits for the finished photo, not the first day. */
export function studyMosaicMaySettle(partial: boolean): boolean {
  return !partial;
}

/**
 * A failed download stays off the chip when another photo is already
 * queued or painted. The visitor still has a picture, or one is on the way.
 */
export function studyMosaicFailureOnChip(input: {
  queued: boolean;
  painted: boolean;
  aborted: boolean;
}): boolean {
  if (input.aborted) return false;
  if (input.queued || input.painted) return false;
  return true;
}

/** True when the mesh already covers the box this photo was fetched for. */
export function studyMeshMatchesView(
  mesh: Bounds | undefined,
  view: Bounds
): boolean {
  if (!mesh) return false;
  return (
    Math.abs(mesh.south - view.south) < 1e-4 &&
    Math.abs(mesh.north - view.north) < 1e-4 &&
    Math.abs(mesh.west - view.west) < 1e-4 &&
    Math.abs(mesh.east - view.east) < 1e-4
  );
}

export interface StudyMosaicJob<T> {
  seq: number;
  partial: boolean;
  payload: T;
}

/**
 * One close-up download at a time. A finished pick waits behind the first
 * day, and a failed download stays off the chip while that wait or a
 * painted photo is still there.
 */
export class StudyMosaicQueue<T> {
  busy = false;
  painted = false;
  queued: StudyMosaicJob<T> | null = null;

  start(job: StudyMosaicJob<T>): "start" | "queue" | "stale" {
    if (job.seq < 0) return "stale";
    if (this.busy) {
      this.queued = job;
      return "queue";
    }
    this.busy = true;
    return "start";
  }

  finish(): StudyMosaicJob<T> | null {
    this.busy = false;
    const next = this.queued;
    this.queued = null;
    return next;
  }

  failureOnChip(aborted: boolean): boolean {
    return studyMosaicFailureOnChip({
      queued: this.queued != null,
      painted: this.painted,
      aborted,
    });
  }
}
