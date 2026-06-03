# Platform Reference — Meta Ray-Ban Display Web Apps

A condensed, practical reference for the surface a **Web App** can touch on the Meta Ray-Ban Display. This is the "what's actually available" sheet — keep it open while you build.

> Sourced from Meta's public Web Apps documentation and launch materials (2026). Where the public docs are silent, items are marked **untested** — verify on hardware before depending on them.

---

## Display

| Property | Value |
|----------|-------|
| Viewport | **600 × 600 px, fixed.** No scrolling. |
| Optics | Additive waveguide — **black renders transparent**, light content shows. |
| Placement | Monocular (right lens), color. |
| Type sizes | Body ≥ **16px**, primary content **20–24px**. |
| Focusable targets | **≥ 88px tall** for comfortable D-pad selection. |

**Design consequence:** always design light-on-black, high contrast, generous spacing. Thin gray text on a dark gray panel disappears on the display. Use pure `#000` for anything you want to be transparent, and bright accent colors (neon green, cyan, amber, white) for content.

---

## Input

The only input is a **D-pad**, surfaced as keyboard events. It comes from the Meta Neural Band (sEMG finger pinches) or the temple touch strip.

| Event | Source gesture |
|-------|----------------|
| `ArrowUp` / `ArrowDown` / `ArrowLeft` / `ArrowRight` | D-pad directions |
| `Enter` | Index-finger pinch (select / confirm) |
| `Escape` | Middle-finger pinch (cancel / back) |

```js
document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp') { /* ... */ e.preventDefault(); }
  // always preventDefault on the arrow keys to avoid stray scrolling
});
```

**Not available:** mouse, touch, pointer events, text input, on-screen keyboard, raw EMG.

---

## Sensors & Web APIs

| Capability | API | Notes |
|------------|-----|-------|
| Orientation / heading | `DeviceOrientationEvent` | Permission-gated. iOS-style `requestPermission()` must run from a user gesture. iOS exposes `webkitCompassHeading`; others use `alpha`. |
| Motion (accel/gyro) | `DeviceMotionEvent` | Permission-gated. Good for step counting, shake, tilt. |
| Location | `navigator.geolocation` | Sourced from the **paired phone**, not the glasses. Handle `PERMISSION_DENIED` (1), `POSITION_UNAVAILABLE` (2), `TIMEOUT` (3). Suggested timeout 10–15s. |
| Storage | `localStorage`, `sessionStorage` | ~5 MB each. IndexedDB / Cache API **untested** — assume unavailable. |
| Network | `fetch()` | Standard, over HTTPS. No documented offline behavior. |
| Audio | `<audio>`, Web Audio, `speechSynthesis` | **Untested** — not listed as supported or unsupported. Test before depending on it. |

### The permission pattern (important)

`DeviceOrientationEvent`/`DeviceMotionEvent` and geolocation require an explicit permission that **must be triggered by a user gesture**. The idiomatic flow:

1. Show a prompt: "Press Enter to enable …".
2. On the first `Enter` keydown, call `DeviceOrientationEvent.requestPermission()` (where it exists) or `navigator.geolocation.getCurrentPosition(...)`.
3. On `granted`, start listening; on denial, show a graceful fallback state.

The [Compass example](../apps/compass/app.js) implements this end-to-end.

---

## Not supported (Web Apps, 2026)

- **Camera** and **microphone** (these live in the native Device Access Toolkit, not Web Apps).
- **Voice / "Hey Meta" / Meta AI hooks** — no third-party assistant integration for Web Apps.
- **Notifications / Push** — no Notification API, no Push, no Service Worker. *Poll your own backend over `fetch()` instead* (e.g. every 30s) if you need fresh data.
- **Text input** and on-screen keyboard.
- **Offline support**, background execution.
- **WebXR**, `getUserMedia`, WebRTC, Web Bluetooth, WebUSB.

---

## Hosting & loading

- **HTTPS-only public URL.** Any static host works (your domain, GitHub Pages, Netlify, Cloudflare Pages, Vercel).
- App icons: PNG **≥ 52×52px** (or a Web App Manifest `icons` array). **SVG favicons are not supported** — use PNG.
- Load onto glasses via the paired Meta AI app: enable Developer Mode (Settings → App Info → tap App version ×5), then App Settings → App Connections → **Web Apps → Add a Web App** → name + HTTPS URL.

---

## A minimal app skeleton

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=600, height=600, initial-scale=1.0, user-scalable=no">
  <meta name="theme-color" content="#000000">
  <title>App</title>
  <style>
    *,*::before,*::after{margin:0;padding:0;box-sizing:border-box}
    html,body{width:600px;height:600px;overflow:hidden;background:#000;color:#fff;
      font-family:system-ui,sans-serif;font-size:20px;user-select:none}
    #app{width:600px;height:600px;display:flex;align-items:center;justify-content:center}
  </style>
</head>
<body>
  <div id="app">Ready.</div>
  <script>
    document.addEventListener('keydown', (e) => {
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter','Escape'].includes(e.key)) {
        e.preventDefault();
        document.getElementById('app').textContent = e.key;
      }
    });
  </script>
</body>
</html>
```

Save it, open it in a browser, press the arrow keys. You're building for the glasses.
