# Action links

A link can run the same steps as the command bar, after the globe loads.
Put the steps in the hash after `do=`, separated by semicolons.

```
#do=layer:wind;look:nvg;fly:everest;tilt:60;time:2026-11
```

That link turns on wind, switches to night vision, flies to Everest, tilts
the view to 60 degrees, and shows November 2026.

Unknown steps are skipped. The steps the map does know still run. If
something could not be done, one short note appears.

A share link can carry `do` as one more field. The other fields still
open the view they always opened (layer, month, camera, place, probe).
`do` is not written back into the address bar. After the steps run, the
address is a normal share link, so a refresh does not run them again.

Steps run in the order they are written, after the share view is
restored. A later step wins. At most eight steps are run.

Spaces in a place name are `+` or `%20`. A semicolon ends a step, and
`&` ends the `do` field, so encode those as `%3B` and `%26` if a name
needs them.

An agent, or a tool that builds links, can use the verbs below. They
are the whole set.

## layer

Switch the map, or turn on a live overlay. Wind, fires, earthquakes,
cyclones, and Today's Earth are overlays. The monthly map underneath
stays selected. Today's Earth draws yesterday's true-colour photo on
top of it.

| Example                   | What it does        |
| ------------------------- | ------------------- |
| `layer:wind`              | Animated wind       |
| `layer:weather`           | Same as wind        |
| `layer:fires`             | Active fires        |
| `layer:quakes`            | Earthquakes         |
| `layer:earthquakes`       | Same as quakes      |
| `layer:cyclones`          | Cyclones            |
| `layer:today-earth`       | Today's Earth       |
| `layer:true-colour`       | Same as today-earth |
| `layer:true-color`        | Same as today-earth |
| `layer:greenness`         | Greenery (NDVI)     |
| `layer:ndvi`              | Same as greenery    |
| `layer:rain`              | Rain                |
| `layer:snow`              | Snow and ice        |
| `layer:temperature`       | Air temperature     |
| `layer:land-temperature`  | Land temperature    |
| `layer:ocean-temperature` | Ocean temperature   |
| `layer:smoke`             | Smoke & dust        |
| `layer:land-cover`        | Land cover          |
| `layer:terrain`           | Land shape          |
| `layer:evi`               | Lush vegetation     |
| `layer:soil`              | Ground moisture     |

The plain name works too (`layer:Snow%20%26%20ice`). So does the name
on the button (`layer:Earthquakes`, `layer:Cyclones`,
`layer:Today's%20Earth`, `layer:Weather%20now`). A name the map does
not have is skipped.

## look

Change how the globe looks. `nvg` is night vision.

| Example          | What it does       |
| ---------------- | ------------------ |
| `look:nvg`       | Night vision       |
| `look:night`     | Same as nvg        |
| `look:thermal`   | Thermal            |
| `look:noir`      | Noir               |
| `look:crt`       | Retro CRT          |
| `look:blueprint` | Blueprint          |
| `look:cinematic` | Cinematic finish   |
| `look:natural`   | The ordinary globe |

`look:cinematic` turns on a soft glow, darker corners, and a little grain.
The style (Night vision, Thermal, and the rest) stays as it was. A shared
link writes that finish as `cine=1`, next to `look` when a style is on.

## fly

Go to a place. Same as typing "go to Everest" in the command bar.

| Example        | What it does    |
| -------------- | --------------- |
| `fly:everest`  | Fly to Everest  |
| `fly:New+York` | Fly to New York |

If the place cannot be found, the note says so and the later steps
still run.

## tilt

Tip the view, in degrees from straight down. `0` looks straight down.
`80` is as far as the view will tip. `on` uses the same angle as the
Tilt command (55 degrees).

| Example   | What it does             |
| --------- | ------------------------ |
| `tilt:60` | Tip to 60 degrees        |
| `tilt:0`  | Look straight down       |
| `tilt:on` | The Tilt command's angle |

Put `tilt` after `fly` when the link should arrive and then tip.
`tilt:60;fly:everest` tips first, and the flight keeps that tip.

## time

Show a month. Same as typing a date in the command bar. A bare year
means January of that year.

| Example           | What it does                       |
| ----------------- | ---------------------------------- |
| `time:2026-11`    | November 2026                      |
| `time:2026-11-01` | November 2026 (the day is ignored) |
| `time:Nov+2026`   | November 2026                      |
| `time:2026`       | January 2026                       |

The month has to be one the map can show. `time:2026-13` is skipped.

## orbit

Circle a place. `here` circles the place already in view.

| Example         | What it does                 |
| --------------- | ---------------------------- |
| `orbit:here`    | Circle this place            |
| `orbit:Everest` | Fly to Everest and circle it |

## track

Follow the International Space Station. That is the only satellite
the command bar follows.

| Example               | What it does             |
| --------------------- | ------------------------ |
| `track:iss`           | Follow the space station |
| `track:space-station` | Same as iss              |

## A full link

Wind, night vision, Everest, a 60 degree tip, November 2026:

```
https://roamingeye.org/#do=layer:wind;look:nvg;fly:everest;tilt:60;time:2026-11
```

Night vision on a shared view of land temperature in August 2024:

```
https://roamingeye.org/#layer=lst&t=2024-08&lat=-21.2&lon=55.7&alt=1.8&do=look:nvg
```
