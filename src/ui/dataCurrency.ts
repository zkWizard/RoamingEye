import {
  type LayerConfig,
  type YearMonth,
  MONTH_NAMES,
  compareYm,
  formatYm,
} from "../lib/timeline";

/**
 * Says, in one line, what "current" means for the layer on screen.
 *
 * The timeline stops at the newest month NASA has actually published, which
 * is never the current month: a monthly composite can only be built once its
 * month has closed, and each product then takes its own processing time :
 * MODIS composites land a few weeks later, MERRA-2 reanalysis a couple of
 * months, GLDAS around five. The UI never said so, and the silence read as a
 * fault: users hit the end of the scrubber in August, found no July, and
 * concluded the site was broken rather than that July does not exist yet.
 *
 * The lag is computed from the record end rather than written down per
 * product, so it cannot drift: boot-time freshness probing (lib/freshness.ts)
 * moves a layer's record end forward whenever GIBS publishes, and this line
 * follows it in the same breath.
 */
export interface DataCurrencyNote {
  /** Resting line for the timeline status row. Kept short enough to stay on
   *  one line at 390px: the row's reserved height is what keeps the bottom
   *  HUD from growing over the globe. */
  text: string;
  /** The fuller "why", for the row's tooltip and accessible description. */
  detail: string;
  /**
   * Whether the record is as new as the product can be, which drives the
   * row's status dot. A monthly composite can only exist once its month has
   * closed, so one month behind is the freshest a monthly layer ever gets and
   * counts as fresh; an annual layer is fresh when no closed year is missing.
   * Anything later than that is a publication delay.
   */
  fresh: boolean;
}

/** Whole months from `from` to `to`, negative when `from` is the later one. */
function monthsBetween(from: YearMonth, to: YearMonth): number {
  return (to.year - from.year) * 12 + (to.month - from.month);
}

export interface DataCurrencyOptions {
  /**
   * True while the boot capabilities probe is still in flight. The compiled
   * pin can trail the live record, so the lag clause would flash a stale
   * "months behind" count and then jump. While pending, name the month on
   * the slider and leave the lag for after the probe settles.
   */
  capabilitiesPending?: boolean;
}

/**
 * @param layer   the layer on screen (for cadence and the product's name)
 * @param recordEnd the newest entry the timeline offers for it
 * @param today   the real-world current month, passed in to stay pure
 * @param options pending capabilities hide the lag clause
 */
export function dataCurrencyNote(
  layer: LayerConfig,
  recordEnd: YearMonth,
  today: YearMonth,
  options: DataCurrencyOptions = {}
): DataCurrencyNote {
  const product = layer.sourcePlain;

  // Annual products are a year behind by construction, so a month count would
  // overstate a lag that is really just the cadence. Whole years are the unit
  // here for the same reason the monthly branch counts months.
  //
  // But the cadence only explains the years that have not closed yet. A year
  // that HAS closed and still carries no release is an ordinary publication
  // lag, and it is the land-cover layer's normal state rather than an edge
  // case: MCD12Q1's collection is released well after its product year ends,
  // so in Aug 2026 the newest year on the timeline is 2024 while 2025 has been
  // complete since December. Saying only "annual product" over that reads as a
  // reassurance that 2024 is as new as the product gets: the same silence the
  // monthly branch exists to break, left in place at the one end of this
  // formatter that never got it. A closed annual record, such as night
  // lights, ends on purpose and must not be described as waiting on later
  // years.
  if (layer.cadence === "annual") {
    if (layer.closed) {
      const endYear = layer.latest?.year ?? recordEnd.year;
      const startYear = layer.start.year;
      return {
        fresh: true,
        text: `Years on file: ${startYear} and ${endYear}.`,
        detail:
          `${product}. This map has two pictures, ${startYear} and ` +
          `${endYear}. Later years were not published.`,
      };
    }
    // A year is publishable only once it has closed, so the newest one that
    // could carry a release is last year: never the current one.
    const newestClosed = today.year - 1;
    const unreleased = newestClosed - recordEnd.year;

    if (unreleased <= 0) {
      return {
        fresh: true,
        text: `Latest year: ${recordEnd.year}. One picture a year.`,
        detail:
          `${product}. One picture covers the whole year, so the newest ` +
          `year here is ${recordEnd.year}. Later years are not out yet.`,
      };
    }

    // Named, not counted: "2025" says which year is missing, where "1 year
    // behind" would have to be measured against a moving calendar.
    const span =
      unreleased === 1
        ? `${newestClosed}`
        : `${recordEnd.year + 1} to ${newestClosed}`;
    return {
      fresh: false,
      text: `Latest year: ${recordEnd.year}. ${span} not out yet.`,
      detail:
        `${product}. This comes out once a year, after the year ends, so ` +
        `the newest year here is ${recordEnd.year}. ${span} has ended and ` +
        `is not out yet. ${today.year} has to finish first.`,
    };
  }

  const label = recordEnd.day
    ? `${recordEnd.day} ${MONTH_NAMES[recordEnd.month - 1]} ${recordEnd.year}`
    : formatYm(recordEnd);

  // The compiled pin is the best month we can name before GIBS answers.
  // Counting months behind that pin is what flashed "5 months behind" on a
  // cold load, then flipped once the live newest month arrived.
  if (options.capabilitiesPending) {
    return {
      fresh: true,
      text: `Latest: ${label}`,
      detail: `${product}. Pictures run through ${label}.`,
    };
  }

  const lag = monthsBetween(recordEnd, today);

  // A record that reaches the current month (or somehow past it) has no lag
  // worth explaining: say where it ends and stop.
  if (lag <= 0 || compareYm(recordEnd, today) >= 0) {
    return {
      fresh: true,
      text: `Latest: ${label}`,
      detail: `${product}. Pictures run through ${label}.`,
    };
  }

  const plural = lag === 1 ? "month" : "months";
  return {
    fresh: lag <= 1,
    text: `Latest: ${label}. ${lag} ${plural} behind.`,
    detail:
      `${product}. A month comes out after it ends, so this record stops ` +
      `at ${label}, ${lag} ${plural} behind ${formatYm(today)}. Later ` +
      `months are not published yet.`,
  };
}
