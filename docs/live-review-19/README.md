# Live review 19

25 December 2026, on https://roamingeye.org while it served
`index-CWaMAqzI.js` (main `4098a126`). Desktop is 1440x900. Phone is
390x844. Each try started from a cold page, the way a first visit does.
The Fast 4G curtain time is in [SCORECARD.md](../SCORECARD.md).

A first visit can now find Austin, Texas, save a postcard that names the
ocean under the camera, and open Discover tries without stacking cards.
The first laptop screen still hides the Explore chips, and the date often
stays on Jul 2026.

Score: **7/10**. The everyday tries work. The first laptop screen and the
old month still get in the way.

## Load

- Phone first globe, 7 cold Fast 4G loads: median **1.9s**. The seven
  times were 2.2s, 2.2s, 1.9s, 1.9s, 1.9s, 2.0s, and 1.8s. The picture
  was ready at 0.7s and the scripts at 2.1s. Stop is `#loader` gaining
  `is-hidden`, before the 0.6s fade.
- One unthrottled desktop load hid the curtain in 0.7s. One unthrottled
  phone load hid it in 0.9s.
- Eager JS is 228.1 kB gzip. Entry is 42.7 kB gzip. 32 scripts.
- App page errors: none. Nominatim from this review machine answered
  with a blocked cross-origin search, so a few console lines mention
  that host. The Austin list still ranked Austin, Texas first.

## What worked

- Discover lists Surprise me, Happening now, Tours, Wonders, Northern
  Lights, Guess Where, Day & Night, Countries, Space Station, and
  Earth's Extremes. Shots: `desk-discover.jpg`, `phone-discover.jpg`.
- Surprise me flew to the Grand Canyon on a laptop and the Eye of the
  Sahara on a phone, with a short plain sentence. Shots:
  `desk-surprise.jpg`, `phone-surprise.jpg`.
- Happening now listed the Space Station and recent quakes, each with
  Fly there. Shots: `desk-happening.jpg`, `phone-happening.jpg`.
- A tap on the ocean opened What's here, named the water, and said it
  was far from land. Shots: `desk-whats-here.jpg`, `phone-whats-here.jpg`.
- Save postcard followed the camera. Laptop: "View from the Pacific
  Ocean". Phone: "View from the Atlantic Ocean". The old Tokyo greeting
  is gone. Shots: `desk-postcard-ocean.jpg`, `phone-postcard-ocean.jpg`.
- Typing Austin lists Austin, Travis County, Texas first, then Austin
  County, then the Oregon wildfires. Shots: `desk-austin.jpg`,
  `phone-austin.jpg`.
- Guided tours open, and Ring of Fire Volcanoes plays stop 1 of 8 over
  Mount Fuji. Shots: `desk-tours.jpg`, `desk-tours-play.jpg`,
  `phone-tours.jpg`.
- Day & Night shows the sun line and a 24 hour slider. Northern Lights
  says the sky is quiet and offers Fly there. Space Station view follows
  the station. Guess Where offers Today's Challenge and Endless.
  Shots: `desk-day-night.jpg`, `desk-northern-lights.jpg`,
  `desk-station.jpg`, `desk-guess-where.jpg`, `phone-day-night.jpg`,
  `phone-northern-lights.jpg`, `phone-station.jpg`, `phone-guess-where.jpg`.
- On a 390px phone the drag hint stays clear of Orbit here, the sunrise
  chip says Sunrise now, and opening Guess Where closes Northern Lights.
  Shots: `phone-cold.jpg`, `phone-home.jpg`, `phone-home-hint.jpg`,
  `phone-card-switch.jpg`.

## What still trips a first visit

1. **Laptop welcome hides Explore.** On 1440x900 the welcome card sits
   on the left and the Explore row is squeezed to a 60px strip. The
   chips vanish and Hide sits on Draw. The welcome line "Earth right
   now. Try a place, or open Stories." also wraps onto Close. Shot:
   `desk-cold.jpg`. This tree drops Explore under the welcome card,
   shortens the welcome line to "Earth right now. Try a place.", and
   names the sunrise chip Sunrise now on a laptop too.
2. **The date often stays on Jul 2026.** After Close, several loads
   still showed Jul 2026 and "5 months behind", even though #1533
   resets the newest date. Some later loads did reach Nov 2026. Shots:
   `desk-home.jpg`, `phone-home.jpg`, `phone-home-hint.jpg`.
3. **Laptop sunrise chip is cut.** After Close the chip reads "Sunrise
   is sweepi" beside Hide. Shot: `desk-home.jpg`.
4. **Phone Discover covers Whole Earth and Orbit here.** The open menu
   sits on those two buttons. Shot: `phone-discover.jpg`.
5. **Phone search covers N.** The Austin list sits on the north button.
   Shot: `phone-austin.jpg`.

## Loop 2

Ranked by how much a first visit notices them:

1. Keep the newest month on the slider after Close, every load.
2. Keep Whole Earth and Orbit here clear of the phone Discover menu.
3. Keep the phone search list off the N button.
4. The open queue items from Live Review 17, starting with "Where is it
   night right now".

## Shots

Desktop: `desk-cold.jpg`, `desk-home.jpg`, `desk-explore.jpg`,
`desk-explore-chips.jpg`, `desk-discover.jpg`, `desk-surprise.jpg`,
`desk-happening.jpg`, `desk-whats-here.jpg`, `desk-postcard-ocean.jpg`,
`desk-austin.jpg`, `desk-tours.jpg`, `desk-tours-play.jpg`,
`desk-day-night.jpg`, `desk-northern-lights.jpg`, `desk-station.jpg`,
`desk-guess-where.jpg`.

Phone: `phone-cold.jpg`, `phone-home.jpg`, `phone-home-hint.jpg`,
`phone-discover.jpg`, `phone-surprise.jpg`, `phone-happening.jpg`,
`phone-whats-here.jpg`, `phone-postcard-ocean.jpg`, `phone-austin.jpg`,
`phone-tours.jpg`, `phone-day-night.jpg`, `phone-northern-lights.jpg`,
`phone-card-switch.jpg`, `phone-guess-where.jpg`, `phone-station.jpg`.
