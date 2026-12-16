# Live review 17

16 December 2026, on https://roamingeye.org while it served
`index-ZwZ9xXGL.js` (main `7f893d29`). Desktop is 1440x900 on a fast
link. Phone is 390x844, device pixel ratio 2, software WebGL, a 4x CPU
slowdown, and Chrome Slow 4G (150 ms delay, 1.6 Mbps down, 750 Kbps up).
Each try started from a cold page, the way a first visit does. The usual
Fast 4G curtain time is in [SCORECARD.md](../SCORECARD.md). It is a
different clock from the slow phone walk below.

A curious person can see an Earth, share the view, and get one straight
answer if they tap a suggestion. Finding their own town, a landmark, or
an ordinary question is where the visit falls apart.

What did work:

- The first globe is a real planet. On the fast desktop the curtain hid
  in about 0.5 to 0.8 seconds (two loads took about 2 seconds). On the
  slow phone it hid at about 2.7 seconds, and the words on the curtain
  were "Loading Earth…".
- The phone layer list uses everyday names: Greenery, Rain, Snow cover,
  Smoke & dust. Shot: `docs/live-review-17/phone-layer-menu.jpg`.
- Share view copies the link. On a laptop the button says "Link copied!"
  within half a second. On a phone one toast says the same thing, and
  the menu closes. Shots: `docs/live-review-17/desk-share-ok.jpg`,
  `docs/live-review-17/phone-share-ok.jpg`.
- Tapping the suggestion "Earthquakes today" answers, and the view goes
  to Russia: "14 earthquakes of magnitude 4.5 or larger in the last 24
  hours. The biggest group is around Russia." The phone picture under
  the dots is blocky. Shot: `docs/live-review-17/phone-ask-chip.jpg`.

## Top 10 frictions

Ranked by how hard they hit a normal first visit.

### 1. Search for a home town waits, then offers a wildfire

How to reproduce: open the site, stop the welcome story, and type
Austin. On a laptop, press Enter. On a phone, wait until the list
appears.

On the slow phone the row says "Searching…" from about 4 seconds until
37 seconds. The rows that finally appear are "Wildfire AUSTIN,
Clackamas, Oregon (2026)" and a second Oregon fire, then "Search all
places". On the fast laptop those same wildfire rows appear in about
1 second, and Enter flies to the Oregon coast, switches the picture to
a satellite photo, and never mentions Austin, Texas. Choosing "Search
all places" does list "Austin, Travis County, Texas", and also a row
that says "Austin NDVI +15% since 2006". Clicking the Texas city made
this software renderer stop answering, so that arrival has no shot.

Why it confuses: a person typed their city and got a fire in another
state, after a long wait on the phone. "NDVI" is not a word they know.
The event list is marked as an instant result, and the box waits for
every instant provider before it shows anything. The event file is
`public/data/events.json`, about 2.1 MB. Cities are a 24 KB file.

Shots: `docs/live-review-17/phone-search-wait.jpg`,
`docs/live-review-17/phone-austin.jpg`,
`docs/live-review-17/desk-austin-list.jpg`,
`docs/live-review-17/desk-austin.jpg`.

Suggested fix: show cities as soon as they are ready. Do not hold the
list for the event file. A city named Austin should come before a
wildfire that happens to use the same name. Say "greener since 2006"
instead of NDVI.

### 2. "Where is it night right now" becomes a fake place

How to reproduce: on a laptop, stop the welcome, type `where is it night right now`, and press Enter.

In about 3 seconds the box offers "Go to It Night Right Now" and "Fly
to this place". Enter rewrites the field to those words. The globe
stays on Africa, on November 2026 greenery. On the slow phone the same
sentence was still "Searching…" at 19 seconds.

Why it confuses: the question is ordinary, and the answer looks like a
broken search. The dark side of the Earth is already something the
globe can draw.

Shot: `docs/live-review-17/desk-night.jpg`. The phone wait is the same
spinner as `docs/live-review-17/phone-night.jpg`.

Suggested fix: treat this as "show me the dark side," fly there, and
say which places are in night. Do not turn the leftover words into a
place name.

### 3. "Volcanoes" does not show volcanoes

How to reproduce: on a laptop, type `volcanoes` and press Enter.

The list is parks and odd places: Hawaiʻi Volcanoes National Park, a
nene sanctuary, a 1961 path at Tristan da Cunha, a park in Rwanda, and
mud volcanoes in Romania. The globe does not move. The side panel
already has a Volcanoes switch, and it stays off. On the slow phone the
word was still "Searching…" at 19 seconds.

Why it confuses: the person asked to see volcanoes. The answer is a
stack of long place names covering Africa.

Shot: `docs/live-review-17/desk-volcanoes.jpg`.

Suggested fix: the word volcanoes should turn on the volcano marks and
say how many are on screen. Parks and old paths can sit lower in the
list.

### 4. "Hurricanes" is renamed, and the note is about glare

How to reproduce: on a laptop, type `hurricanes` and press Enter.

In about 1 second the choice is "Cyclones, Active tropical storms".
Enter changes the search text to "Cyclones", shows one storm named
Bertrand off Africa, and a corner note says "Satellite view from Dec 15. Some areas not imaged. Bright glare filled from Dec 14." The storm
key itself is plain ("The gold line is the path so far"). On the slow
phone, "hurricanes" was still "Searching…" at 19 seconds, so the storm
never appeared there.

Why it confuses: the word they typed disappears, "Cyclones" is the
technical name, and the first sentence about the picture is about
glare and a fill from yesterday.

Shot: `docs/live-review-17/desk-hurricanes.jpg`.

Suggested fix: keep the word hurricane. Say "1 storm right now" in the
search result. Leave the glare sentence under About this layer.

### 5. The Eiffel Tower never gets a turn

How to reproduce: on a laptop, type `Eiffel Tower`.

The first try showed one row after several seconds: the title "Eiffel
Tower" and then the full street address (5, Avenue Anatole France,
through the postcode). The globe was still Africa. Enter had already
been pressed while the only row was "Search all places", and the
address arrived afterwards without a flight. A second try waited 12
seconds and the row never appeared.

Why it confuses: a famous building should be the easy search. The
person gets either a postal address over Africa, or nothing.

Shot: `docs/live-review-17/desk-eiffel.jpg`.

Suggested fix: keep a short landmark row, and let Enter go there even
if the address is still loading. On arrival, show the photo and one
plain fact, not only a camera move.

### 6. A country search only flies there

How to reproduce: on a laptop, type `France` and press Enter.

The list mixes "France, Country" with Cyclone Frances, Hurricane
Frances, and wildfires in France. Enter does fly to France in about 6
seconds. The picture is November 2026 greenery under a tight net of
borders, with no sentence about the country. The hint "Slide this bar
to move through the years" sits on the land.

Why it confuses: the flight works, and then there is nothing to learn.
The border net reads as clutter. Events that merely contain the name
outrank the country in the list.

Shot: `docs/live-review-17/desk-france.jpg`.

Suggested fix: put the country first. On arrival, one sentence about
what the colors mean there. Keep the finer borders off until a region
is big enough to read.

### 7. Play jumps to the year 2000

How to reproduce: stop the welcome on Greenery and press play.

Within about 3 seconds the laptop date is Dec 2000 and the phone date
is Apr 2000. The green note under the laptop bar still says "Newest
data: Nov 2026 · 1 month behind Dec 2026" while the caption says Dec 2000. The same note is on screen during the welcome, when the picture
is an older month.

Why it confuses: play should move on from the month you are looking at,
or say that it is starting over. The newest-month note and the picture
disagree.

Shots: `docs/live-review-17/desk-play.jpg`,
`docs/live-review-17/phone-play.jpg`.

Suggested fix: play forward from the month on screen. If the story
really starts in 2000, say so, and hide the newest-month note while it
plays.

### 8. The first screen is a lesson about an old month

How to reproduce: open the site and do not click anything.

A card says "Earth from satellites. Watch the green spread north, or
try a place." The three tries are "Houston vs Austin rainfall", "Watch
the Arctic ice", and "Then vs now: a fast-growing city". The picture is
Africa. After about 7 seconds the laptop date is Apr 2024. After about
8 seconds the phone date is Jul 2024. The laptop note still says the
newest data is Nov 2026, one month behind Dec 2026. On the phone the
card covers the lower half of the globe, over a short bar that only
says Greenery and the month. The 3D button is already lit.

Why it confuses: a person came to look at Earth today. They get a
moving lesson, a date from 2024, and a warning that the data is behind,
plus examples that sound like homework.

Shots: `docs/live-review-17/desk-cold.jpg`,
`docs/live-review-17/phone-cold.jpg`.

Suggested fix: open on the latest month, on the side of Earth that is
in daylight for the visitor when that is cheap. Offer three plain
tries: a city, earthquakes today, and where it is night. Keep the
stories behind Stories.

### 9. Scrolling in leaves you in unlabeled sand

How to reproduce: on a laptop, stop the welcome and scroll in twice
over the land already on screen (here, the Sahel).

The dock switches to "Satellite photo" and the time bar disappears.
About a second later the ground is a flat tan with no name
(`docs/live-review-17/desk-spin.jpg`). Twelve seconds later it is a
soft photo of sand, still with no place name, and the Esri request
count stayed at 5 the whole time
(`docs/live-review-17/desk-zoom-hold.jpg`). On the slow phone, one zoom
stays on blocky greenery with a heavy border net
(`docs/live-review-17/phone-spin.jpg`).

Why it confuses: looking closer is the natural next move. The planet
turns into dirt, the years vanish, and nothing says where you are.

Suggested fix: keep a place name on the close view, and keep the time
bar. Show a sharper photo as it arrives instead of sitting on one flat
colour, and do not draw a border net over a blocky close-up.

### 10. The chrome assumes a specialist

How to reproduce: look at the laptop after the welcome stops, and on a
phone open the … menu.

The laptop side panel says MAP DETAILS, Borders, Cities, Plates,
Volcanoes, Earthquakes, Time zones, LIVE, SETTINGS, and STORIES, beside
picture cards that each offer Then & now, Share, and Save video. The
footer is a line of office names (NASA GIBS, USGS, NHC, NIFC, and
others). The phone menu that holds Share view also holds Find software,
Picture style, Copy picture link, and Map overlays, and it covers the
globe. The earthquake answer says "magnitude 4.5" and "USGS".

Why it confuses: a person who only wanted to look around has a whole
instrument panel, and the words are the words on a dataset page.

Shots: `docs/live-review-17/desk-cold.jpg`,
`docs/live-review-17/phone-share.jpg`,
`docs/live-review-17/phone-ask-chip.jpg`.

Suggested fix: one short row of actions a person can name. Move Find
software, the office list, and picture tools under About. In the
earthquake sentence, "4.5 or bigger" is enough, with the survey name
available under the sentence rather than in it.

## Waits worth keeping

| What                                              | How long                                                     |
| ------------------------------------------------- | ------------------------------------------------------------ |
| Desktop curtain, fast link                        | usually 0.5 to 0.8 s, twice about 2 s                        |
| Phone curtain, Slow 4G, 4x CPU                    | about 2.7 s (16 loads, 2.7 to 2.9 s), words "Loading Earth…" |
| Phone "Austin" until any row                      | 37 s of "Searching…", then Oregon wildfires                  |
| Laptop "Austin" until the wildfire rows           | about 1 s                                                    |
| "where is it night right now" until the bad row   | about 3 s, then no flight                                    |
| "hurricanes" until the Cyclones row, laptop       | about 1 s                                                    |
| "Eiffel Tower" second try                         | 12 s, no row                                                 |
| France flight                                     | about 6 s, then greenery and borders                         |
| Play until the date is in 2000                    | about 3 s                                                    |
| Close zoom until the sand has texture             | still flat near 1 s, soft photo at 12 s                      |
| "Earthquakes today" suggestion until the sentence | inside an 8 s wait, and the view has moved to Russia         |
| Share confirmation                                | under half a second once the clipboard is allowed            |
