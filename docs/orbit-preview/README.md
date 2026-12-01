# Orbit here preview

Two frames of one circle around the Himalaya, at the same tilt. The camera
has swung between them. Drag, scroll, or tap the globe to stop.

- `before-orbit.png`: a few degrees into the turn.
- `after-orbit.png`: the same place after the camera has come around further.

Regenerate with the dev server up, then:

```bash
node scripts/capture-orbit-preview.mjs
```

Set `ORBIT_URL` if the server is not on port 5173.
