/**
 * First press of Save postcard. The modal and compositor stay in this
 * chunk so the first globe script does not carry them.
 */

import { oceanAt, seaAt } from "../ask/ocean";
import { parseCityList, type City } from "../lib/cities";
import { PostcardModal, type PostcardModalHost } from "./postcardModal";
import { defaultPostcardCaption, defaultPostcardTitle } from "./postcardMeta";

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
let cities: City[] = [];
let citiesPromise: Promise<City[]> | undefined;

function oceanName(lat: number, lon: number): string {
  return seaAt(lat, lon) ?? oceanAt(lat, lon);
}

function loadCities(): Promise<City[]> {
  citiesPromise ??= fetch(`${import.meta.env.BASE_URL}data/cities.json`)
    .then((response) => (response.ok ? response.json() : []))
    .then((json) => parseCityList(json))
    .catch(() => []);
  return citiesPromise;
}

function modalHost(host: PostcardBootHost): PostcardModalHost {
  return {
    captureGlobe: host.captureGlobe,
    facts: () => {
      const aim = host.aim();
      const ocean = oceanName(aim.lat, aim.lon);
      const region = host.regionName();
      const searched = host.searchedPlace();
      return {
        title: defaultPostcardTitle({
          searchedPlace: searched,
          regionName: region,
          oceanName: ocean,
        }),
        caption: defaultPostcardCaption({
          lat: aim.lat,
          lon: aim.lon,
          searchedPlace: searched,
          regionName: region,
          oceanName: ocean,
          cities,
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
export async function openPostcard(host: PostcardBootHost): Promise<void> {
  cities = await loadCities();
  modal ??= new PostcardModal(modalHost(host));
  modal.open();
}
