# Weather

A glanceable weather HUD for the Meta Ray-Ban Display (600×600, dark, D-pad).

- **Shows:** current conditions, an hourly outlook, and a short forecast, tuned for one-glance legibility.
- **Controls:** Arrow keys to move between views, `Enter` to refresh / act.
- **Location:** uses `navigator.geolocation` (sourced from the paired phone) with permission; degrades gracefully if denied.

## Run it

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

Use arrow keys + Enter. To fake location/weather data on desktop, use **Chrome DevTools → Sensors** to override geolocation.

## Deploy

Copy this folder to a path on any HTTPS host (e.g. `https://yourdomain.com/weather/`), then add that URL in the Meta AI app under **App Connections → Web Apps → Add a Web App**.

See the [repo README](../../README.md) for the full build-your-own guide.
