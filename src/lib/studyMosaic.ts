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

/**
 * Keep a draped photo only when it belongs to the area now on screen.
 * A mesh left from an earlier close-up is a different picture.
 */
export function studyCloseUpKeepsPhoto(
  photoArea: Bounds | undefined,
  nextArea: Bounds
): boolean {
  return studyMeshMatchesView(photoArea, nextArea);
}

/**
 * What a failed close-up download should do. A photo from this same
 * resolve can stay, but loading still has to end. A partial failure
 * waits while the pick is still choosing a day.
 */
export function studyCloseUpAfterDownloadFail(input: {
  aborted: boolean;
  queued: boolean;
  pickRunning: boolean;
  paintedThisResolve: boolean;
}): { showFailure: boolean; clearLoading: boolean } {
  if (input.aborted) return { showFailure: false, clearLoading: false };
  if (input.queued || input.pickRunning) {
    return { showFailure: false, clearLoading: false };
  }
  if (input.paintedThisResolve) {
    return { showFailure: false, clearLoading: true };
  }
  return { showFailure: true, clearLoading: true };
}

/**
 * The pick found no finished day. Wait if the first day is still coming
 * or already painted. If that first day also failed, show the failure.
 */
export function studyCloseUpAfterEmptyPick(input: {
  partialStarted: boolean;
  partialBusy: boolean;
  paintedThisResolve: boolean;
  partialFailed: boolean;
}): "wait" | "keep" | "fail" | "none" {
  if (input.partialStarted && input.paintedThisResolve) return "keep";
  if (input.partialStarted && input.partialBusy) return "wait";
  if (input.partialFailed) return "fail";
  return "none";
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
