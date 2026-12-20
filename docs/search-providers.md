# Search providers

The search field is a list of providers. It groups their rows, moves a highlight, and tells the app which row was chosen. It does not know what a row means.

Adding a source of results — an events index, a plain-language query — means adding a provider and a branch in the select handler (`src/ui/mountSearch.ts`). `SearchBox` stays as it is.

## The interface

```ts
interface SearchProvider {
  id: string;
  /** "instant" runs on each query and must not touch the network.
      "explicit" is one row while typing; search() runs only when that
      row is chosen, or when Enter is pressed and nothing instant matched. */
  when: "instant" | "explicit";
  /** Label of an explicit provider's row. Ignored for instant providers. */
  label?(query: string): string;
  /** An instant provider that must not hold the list. Places and commands
      paint first. These rows arrive later, and a committed Enter stays. */
  defer?: boolean;
  search(query: string): readonly SearchHit[] | Promise<readonly SearchHit[]>;
}

interface SearchHit {
  id: string;
  group: string;
  title: string;
  subtitle?: string;
  score: number;
  data: SearchAction;
}
```

`data` is opaque to the box. `SearchAction` today is a place, a layer, a month, a story, a change hotspot, or Earth's Extremes (`src/lib/search/provider.ts`). Extend that union for a new kind of result, and handle it in `applyHit`.

Instant providers are queried together on each change of the field (two characters or more). Their hits are grouped by `group`, in the order the providers returned them, and sorted by `score` inside a group. Higher scores sort first. An explicit provider is not queried while typing: the box shows `label(query)` as a row under the instant hits. Nominatim is that row ("Search all places"), which is how autocomplete stays off the public geocoder.

Enter takes the highlighted row. With nothing highlighted, a command whose name matches the query wins, then the first real place, then the explicit provider. A fire, a change, or a story that only shares a word with the query does not take Enter, and those rows are listed after "Search all places".

An empty, focused field shows topic chips and a short local starter list. Recent searches still appear above those starters. Typing asks instant providers, including the curated local list, and paints those local matches before slower files answer. `suggest` follows the instant rule: no network.

## Registering a provider

`searchProviders()` in `src/lib/search/providers.ts` is the list the app mounts. Append to it, or pass a different list into `SearchBox` if a test or a second field needs one. Either way the box is unchanged.

The built-in list, in order: coordinates, dates, cities, countries, states, volcanoes, stories, layers, then Nominatim (explicit). A layer row is titled with the name the picker shows (`Greenery`) and still matches the scientific label (`Vegetation (NDVI)`).

## Example: an events provider

An events index that already lives in memory is an instant provider. The live file is large, so that provider sets `defer` and the box does not wait for it. The box will group the rows under "Events" once `applyHit` knows what to do with `data`.

```ts
import type { SearchHit, SearchProvider } from "./provider";

export function eventProvider(
  events: { id: string; title: string }[]
): SearchProvider {
  return {
    id: "events",
    when: "instant",
    search(query): SearchHit[] {
      const q = query.trim().toLowerCase();
      if (q.length < 2) return [];
      return events
        .filter((event) => event.title.toLowerCase().includes(q))
        .map((event) => ({
          id: event.id,
          group: "Events",
          title: event.title,
          score: 500,
          data: { type: "event", eventId: event.id },
        }));
    },
  };
}
```

`SearchAction` gains `| { type: "event"; eventId: string }`. `applyHit` gains a `case "event"` that flies to that event. `SearchBox` is not edited.

## Example: a plain-language provider

A provider that has to think about the whole sentence, or call a service, should be explicit so it does not run on each keystroke. While the user types, the box shows one row. Choosing it, or pressing Enter when no instant hit matched, calls `search`.

```ts
export function plainLanguageProvider(): SearchProvider {
  return {
    id: "plain-language",
    when: "explicit",
    label: () => "Ask about this period",
    async search(query) {
      const parsed = interpret(query); // the other agent's parser
      if (!parsed) return [];
      return [
        {
          id: `nl:${parsed.place}`,
          group: "Question",
          title: parsed.place,
          subtitle: parsed.summary,
          score: 1,
          data: parsed.action,
        },
      ];
    },
  };
}
```

If the sentence also contains a place the instant index knows ("Sahel in August 2023"), Enter takes that instant hit and does not call this provider. The row is still there: highlighting "Ask about this period" and pressing Enter runs it. A parser that must win over the instant hits should be `when: "instant"` and return a higher score instead. Instant providers still must not touch the network.

## What the box will not do

- It does not import Nominatim, the place files, or the stories. Those are providers.
- It does not switch layers, move the timeline, or fly the camera. `mountSearch` does, from `data`.
- It does not rank across groups. Score only orders rows that share a group.
- It does not sample imagery. When a highlighted place has an area, the app asks the place chunk for one change line through the same held import the place panel uses, and the box only draws the text and the trend it is given. A failed fetch is not requested again. A point has no area, so it keeps its ordinary subtitle.
