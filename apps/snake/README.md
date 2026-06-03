# Snake

The classic Snake game, built for the Meta Ray-Ban Display (600×600, dark, D-pad).

- **Controls:** Arrow keys to steer, `Enter` to start / restart.
- **Goal:** eat the food, grow, don't hit the walls or yourself.
- **Tech:** vanilla JS on a `<canvas>`, neon-on-black so it floats cleanly on the display.

## Run it

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

Use arrow keys + Enter — exactly how the glasses' D-pad drives it.

## Deploy

Copy this folder to a path on any HTTPS host (e.g. `https://yourdomain.com/snake/`), then add that URL in the Meta AI app under **App Connections → Web Apps → Add a Web App**.

See the [repo README](../../README.md) for the full build-your-own guide.
