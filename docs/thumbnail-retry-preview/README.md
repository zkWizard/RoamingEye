# Layer picker previews that retry

Before and after, with the NASA GIBS preview service made to fail for the
first three seconds on two cards (Hot spots on land and Rain). That is what
the live site does now and then: GIBS answers a burst of preview requests
with a text error instead of a picture, and the browser reports a failed
image. Desktop is 1440x900. Phone is 390x844.

Before: the card retries once at once, fails again in the same moment, and
shows a plain colour gradient for good.
After: the card waits 1.5 seconds, then 4 seconds more, and the map
preview shows up when the service recovers.

|         | Before             | After             |
| ------- | ------------------ | ----------------- |
| Desktop | before-desktop.png | after-desktop.png |
| Phone   | before-phone.png   | after-phone.png   |
