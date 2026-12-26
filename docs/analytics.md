# Analytics

RoamingEye can count visits without an account, a cookie, or a backend. The
wiring ships in the app and stays **off** until one line in
[`src/analytics/config.ts`](../src/analytics/config.ts) is filled in. Visitors
of the default build download no analytics script.

Cloudflare Web Analytics is the selected provider. Its JavaScript beacon works
on GitHub Pages without moving DNS. The beacon token is public (it is embedded
in the page), so it belongs in that config file.

## Privacy

- No cookies. The app does not set one, and the three adapters below are the
  cookie-free products.
- No personal data is attached. Search text, coordinates, place names, and the
  URL hash are not sent. The hash is where a shared view stores its camera,
  time, and place.
- Do Not Track (`navigator.doNotTrack` of `1` or `yes`) and Global Privacy
  Control (`navigator.globalPrivacyControl`) turn the whole module off before
  any script is requested. A stored session flag is neither read nor written
  in that case.
- The provider script is added with `async` after the globe is already
  running. A failed load is ignored. The globe, search, and probe behave the
  same way when the script is blocked.
- While the config token is empty, `track` and `pageview` return immediately
  and the analytics chunk is not downloaded.

Cloudflare's beacon removes the URL hash and query before it sends a pageview.
GoatCounter and Plausible are given `location.pathname` only (Plausible via
the `u` option). GoatCounter is also told `no_onload` so it does not fall
back to its own path, which would include the query string.

A tab session remembers which `first_*` events and `activated` have already
fired, under the sessionStorage key `re.ax`. The value is a pair of counters,
not an identifier. It dies with the tab. It is not a cookie.

## Events

Names are stable. Dashboards and tests should use these strings.

| Name                   | When it fires                                                                                                                                                                             |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pageview`             | Once, when the app boots. Pathname only.                                                                                                                                                  |
| `first_search`         | The first time in this tab that a search result is chosen.                                                                                                                                |
| `first_scrub`          | The first time in this tab that the visitor moves the timeline (drag, step, arrow key, or play).                                                                                          |
| `first_probe`          | The first time in this tab that the visitor charts a point. A globe tap opens What's here and does not chart. The chart opens from See history chart, or from Enter / Space on the globe. |
| `compare`              | Each time the visitor turns month comparison on, including a "then and now" choice.                                                                                                       |
| `share`                | Each time the visitor shares or copies a view, a spot, a tour, a saved place, or a postcard.                                                                                              |
| `activated`            | Once, when the visitor has done a search, a scrub, or a new entry-point action and at least one other action.                                                                             |
| `story_autoplay_start` | The first-visit story starts playing on its own.                                                                                                                                          |
| `story_autoplay_skip`  | The visitor presses Stop on that autoplaying story.                                                                                                                                       |
| `example_search_tap`   | The visitor taps a welcome example. The prop `example` is the chip id (`houston-austin`, `arctic-ice`, `growing-city`).                                                                   |
| `explore_chip_tap`     | The visitor taps an Explore highlight. The prop `chip` is `storm`, `fire`, `station`, `sunrise`, or `countries`.                                                                          |
| `discover_open`        | The visitor opens the Discover menu.                                                                                                                                                      |
| `discover_pick`        | The visitor picks a Discover row. The prop `control` is the control id.                                                                                                                   |
| `surprise_open`        | The visitor opens Surprise me.                                                                                                                                                            |
| `surprise_next`        | The visitor asks for another surprise.                                                                                                                                                    |
| `tour_start`           | A guided tour starts. The prop `tour` is the tour id.                                                                                                                                     |
| `tour_complete`        | The visitor reaches the last stop of a guided tour. The prop `tour` is the tour id.                                                                                                       |
| `whats_here_open`      | A globe tap opens the What's here card.                                                                                                                                                   |
| `whats_here_action`    | The visitor uses a What's here action. The prop `action` is `closer`, `overtime`, `history`, `share`, or `postcard`.                                                                      |

`first_search`, `first_scrub`, `first_probe`, and `activated` fire once per
tab session. A second search does not send `first_search` again. `compare`
and `share` fire on every use.

A globe tap opens the What's here card. That tap sends `whats_here_open` and
counts as a What's here action. It does not send `first_probe`. The first
probe fires when the visitor opens See history chart from that card, or when
they press Enter or Space on the globe.

`share` fires for Share view, Share this tour, What's here Share this spot,
Surprise me Share this spot, Countries Share this spot, a searched place
card, a Wonders visit card, Explore Share this spot, My Places Copy link,
and postcard Download, Copy, or Share. A cancelled phone share sheet does
not count.

On a phone or other touch screen, those share buttons open the system share
sheet when the browser has one. A cancelled sheet stays quiet. Desktop and
browsers without a share sheet copy the link and keep the usual Link copied
confirmation. Share links keep the page query string. On a phone that can
share files, Save postcard also offers Share for the PNG, and falls back to
Download or Copy when that share is not available.

`activated` is the project's own engagement metric. Any of these sessions
qualify, because each one includes a search, a scrub, or a new entry-point
action plus one more action:

- search, then probe
- scrub, then share
- search, then scrub
- probe, then search (the earlier probe is the other action)
- two timeline steps (the second scrub is the other action)
- an Explore chip, then share
- the Countries chip, then share
- Surprise me, then another surprise
- a tour start, then What's here
- What's here, then See history chart

A session that only probes and shares does not qualify. One search by itself
does not qualify. Explore chips, Surprise me, tours, and What's here count
toward that metric. Opening Discover fires events and does not by itself
count as an activation action.

Programmatic moves do not count as a scrub: opening a shared link, skipping
the intro, flying to a search result, or playing a story.

The public functions are `pageview()`, `track(event, props?)`, and
`record(action)`. Call sites use `record` with `search`, `scrub`, `probe`,
`compare`, `share`, `explore`, `surprise`, `tour`, or `whatshere`. `record`
is what emits the names in the table. `track` sends an event name as given.
Props are optional short tokens (`button`, `yes`). Place names and free text
are dropped. `example_search_tap` sends `example`. `explore_chip_tap` sends
`chip`. `discover_pick` sends `control`. `tour_start` and `tour_complete`
send `tour`. `whats_here_action` sends `action`.

`story_autoplay_start`, `story_autoplay_skip`, and `example_search_tap` are
not activation actions. They do not change `activated`. An example tap also
calls `record("search")`, so it still counts as the search in that metric.
Stopping the welcome story, or letting it play, is not a scrub.

## Enabling a provider

Edit the single exported line in `src/analytics/config.ts`:

```ts
export const ANALYTICS = "cloudflare:";
```

That line is Cloudflare with an empty token, which is off.

**Cloudflare Web Analytics** (pageviews):

```ts
export const ANALYTICS = "cloudflare:YOUR_BEACON_TOKEN";
```

Paste the token from the Cloudflare snippet, the value of `token` inside
`data-cf-beacon`. Leave the script tag out of `index.html`. The app inserts
`https://static.cloudflareinsights.com/beacon.min.js` itself, once, on the
first pageview.

**Cloudflare has no custom events.** `track` and `record` still run, and a
same-page test sink can see them, but the beacon does not receive
`first_search`, `first_scrub`, `first_probe`, `compare`, `share`, or
`activated`. Those events need a second adapter. GoatCounter and Plausible
are included for that. Switching is the same one line, and it replaces
Cloudflare rather than running beside it:

**GoatCounter** (pageviews and events):

```ts
export const ANALYTICS = "goatcounter:YOUR_CODE";
```

`YOUR_CODE` is the site code in `https://YOUR_CODE.goatcounter.com`. A
self-hosted counter can use its count URL instead:

```ts
export const ANALYTICS = "goatcounter:https://stats.example.com/count";
```

The script is `https://gc.zgo.at/count.js` with `no_onload` and `no_events`.
Pageviews use the pathname. Events use `count({ path, event: true })`.
GoatCounter records the event name and does not receive props. On localhost
the script is allowed to send, so a production build can be checked locally.
GoatCounter's own script may include a referrer and a screen width. Those
come from the provider, and this app adds nothing further.

**Plausible** (pageviews and events):

```ts
export const ANALYTICS = "plausible:roamingeye.org";
```

The value is the site domain configured in Plausible. The script is
`https://plausible.io/js/script.manual.js`, which does not send a pageview
until `pageview()` runs. Every call passes `u` set to the origin plus the
pathname, so the hash is not the page URL. Custom events can carry the safe
props described above. Plausible's script ignores `localhost` unless its own
local flag is set, so local checks need a deployed host or that flag.

Rebuild after changing the line (`npm run build`, or the GitHub Pages
workflow). There is no server to configure and no API key to hide.

## Checking events locally

With the config still off, a page can record the event stream without a
provider. Before the app boots:

```js
window.__reAnalytics = (event, props) => {
  console.log(event, props ?? "");
};
```

Then search, scrub, tap the globe, open See history chart, compare, and
share. The names in the table above are what prints. `pageview` prints on
boot. A globe tap prints `whats_here_open`. See history chart prints
`whats_here_action` and `first_probe`. This sink is for local checks and the
end-to-end test. It does not load a third-party script and it does not
forward data anywhere.

The browser suite covers two cases: a normal visit requests no analytics
host, and a visit with the sink installed records `pageview`,
`whats_here_open`, `whats_here_action`, `activated`, `first_probe`,
`first_search`, `first_scrub`, `compare`, and `share` for that journey.
