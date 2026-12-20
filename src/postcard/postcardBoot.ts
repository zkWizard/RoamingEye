/**
 * First press of Save postcard. The modal and compositor stay in this
 * chunk so the first globe script does not carry them.
 */

import { oceanAt, seaAt } from "../ask/ocean";
import { PostcardModal, type PostcardModalHost } from "./postcardModal";
import { defaultPostcardTitle } from "./postcardMeta";

export interface PostcardBootHost {
  captureGlobe: () => HTMLCanvasElement | null;
  searchedPlace: () => string | null;
  regionName: () => string | null;
  aim: () => { lat: number; lon: number };
  layerName: () => string;
  dateLabel: () => string;
  dateStamp: () => string;
  announce?: (message: string) => void;
  fail?: (message: string) => void;
}

let modal: PostcardModal | undefined;

function oceanName(lat: number, lon: number): string {
  return seaAt(lat, lon) ?? oceanAt(lat, lon);
}

function modalHost(host: PostcardBootHost): PostcardModalHost {
  return {
    captureGlobe: host.captureGlobe,
    facts: () => {
      const aim = host.aim();
      return {
        title: defaultPostcardTitle({
          searchedPlace: host.searchedPlace(),
          regionName: host.regionName(),
          oceanName: oceanName(aim.lat, aim.lon),
        }),
        layerName: host.layerName(),
        dateLabel: host.dateLabel(),
        dateStamp: host.dateStamp(),
      };
    },
    announce: host.announce,
    fail: host.fail,
  };
}

/** Open the postcard preview, building the dialog on the first press. */
export function openPostcard(host: PostcardBootHost): void {
  modal ??= new PostcardModal(modalHost(host));
  modal.open();
}
