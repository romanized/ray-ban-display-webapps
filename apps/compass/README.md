# Compass

A live magnetic compass for the Meta Ray-Ban Display (600×600, dark, D-pad).

- **Shows:** real-time heading in degrees + cardinal direction, with a smoothly rotating ring.
- **Controls:** `Enter` grants the device-orientation permission (required from a user gesture); `Escape` resets the readout.
- **Sensors:** `DeviceOrientationEvent` — handles the iOS `requestPermission()` flow and the Android `alpha` fallback. This is the example to read if you want to learn the sensor-permission pattern.

## Run it

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

Press `Enter` to enable. To simulate a heading on desktop, use **Chrome DevTools → Sensors → Orientation**.

## Deploy

Copy this folder to a path on any HTTPS host (e.g. `https://yourdomain.com/compass/`), then add that URL in the Meta AI app under **App Connections → Web Apps → Add a Web App**.

See the [repo README](../../README.md) for the full build-your-own guide.
