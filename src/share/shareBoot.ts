/**
 * First press of Share view. The sheet, postcard capture, and compositor
 * stay in this chunk so the first globe script does not carry them.
 */

import { oceanAt, seaAt } from "../ask/ocean";
import { shareViewTitle } from "./shareCopy";
import { ShareSheet, type ShareSheetHost } from "./shareSheet";

export interface ShareBootHost {
  captureGlobe: () => HTMLCanvasElement | null;
  searchedPlace: () => string | null;
  regionName: () => string | null;
  aim: () => { lat: number; lon: number };
  cameraDistance: () => number;
  viewReady?: () => boolean;
  photoSharpening?: () => boolean;
  layerName: () => string;
  dateLabel: () => string;
  dateStamp: () => string;
  shareUrl: () => string;
  announce?: (message: string) => void;
  fail?: (message: string) => void;
}

let sheet: ShareSheet | undefined;

function oceanName(lat: number, lon: number): string {
  return seaAt(lat, lon) ?? oceanAt(lat, lon);
}

function sheetHost(host: ShareBootHost): ShareSheetHost {
  return {
    captureGlobe: host.captureGlobe,
    cameraDistance: host.cameraDistance,
    viewReady: host.viewReady,
    photoSharpening: host.photoSharpening,
    facts: () => {
      const aim = host.aim();
      return {
        place: shareViewTitle({
          searchedPlace: host.searchedPlace(),
          regionName: host.regionName(),
          oceanName: oceanName(aim.lat, aim.lon),
          cameraDistance: host.cameraDistance(),
        }),
        layerName: host.layerName(),
        dateLabel: host.dateLabel(),
        dateStamp: host.dateStamp(),
        shareUrl: host.shareUrl(),
      };
    },
    announce: host.announce,
    fail: host.fail,
  };
}

/** Open the Share this view sheet, building it on the first press. */
export function openShareSheet(host: ShareBootHost): void {
  const postcardClose = document.querySelector<HTMLButtonElement>(
    ".postcard.is-open .postcard__close"
  );
  postcardClose?.click();
  sheet ??= new ShareSheet(sheetHost(host));
  sheet.open();
}
