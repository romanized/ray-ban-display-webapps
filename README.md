# Meta Ray-Ban Display Web Apps — Examples & Starter Guide

Three small, open-source web apps that run **on Meta Ray-Ban Display glasses**, plus a from-scratch guide to building your own. No SDK, no build step, no framework — just HTML, CSS, and JavaScript on a 600×600 screen.

If you have a text editor and a place to host a static page over HTTPS, you can build one of these in an afternoon.

| App | What it does | Folder |
|-----|--------------|--------|
| 🐍 **Snake** | The classic game, D-pad controlled, neon-on-black | [`apps/snake`](apps/snake) |
| 🌤️ **Weather** | Glanceable current conditions + forecast | [`apps/weather`](apps/weather) |
| 🧭 **Compass** | Live magnetic heading from the device sensors | [`apps/compass`](apps/compass) |

Each app is a single folder with `index.html`, `app.js`, `styles.css`, and a `manifest.json`. Open the HTML file in a desktop browser and use the **arrow keys + Enter** to drive it — that's exactly how the glasses' D-pad works.

---

## What is a "Display Web App"?

In May 2026 Meta opened the **Ray-Ban Display** glasses to developers. There are two paths: a native Device Access Toolkit (Swift/Kotlin, camera + mic), and a **Web Apps** path that runs **standard web pages directly on the glasses**. This repo is about the Web Apps path — the fastest way to ship something you can actually wear.

A Display Web App is just a website. The glasses run it in an on-device browser. What makes it different from a normal site is the constraints of the hardware:

- **Fixed 600 × 600 viewport.** No scrolling. Everything fits on one square screen, or you paginate with the D-pad.
- **Black is transparent.** The display is an additive waveguide — it *adds* light to what you see. Pure black (`#000`) renders as see-through. So you design **light content on a black background**, always. Light backgrounds wash out.
- **D-pad only.** The only input is **arrow keys + Enter** (and usually Escape for "back"). These come from the Meta Neural Band wristband (finger pinches) or the temple touch strip. **No mouse, no touch, no typing, no voice.**
- **HTTPS only.** The app is loaded from a public `https://` URL. No `http://`, no local files on the device.

That's the whole platform. It's deliberately small — which is exactly why it's approachable.

### What you get

- **D-pad input** → keyboard events: `ArrowUp` / `ArrowDown` / `ArrowLeft` / `ArrowRight` / `Enter` / `Escape`
- **Motion & orientation** → `DeviceMotionEvent`, `DeviceOrientationEvent` (the Compass app uses this)
- **Location** → `navigator.geolocation` (sourced from your paired phone)
- **Storage** → `localStorage` / `sessionStorage` (~5 MB)
- **Networking** → `fetch()` to any HTTPS API

### What you *don't* get (as of 2026)

- ❌ Camera, microphone, voice / "Hey Meta" hooks (Web Apps only — these exist in the native SDK)
- ❌ Notifications / push (poll your own backend instead)
- ❌ Text input / on-screen keyboard
- ❌ Offline support, background execution, WebXR

Design around those and you'll have a smooth experience.

---

## Build your own in 6 steps

You don't need this repo's apps to start — here's the whole loop from a blank folder.

### 1. Create three files

```
my-app/
  index.html
  styles.css
  app.js
```

`index.html` — note the **viewport meta tag**. It's the one line that matters most:

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <!-- The 600x600 contract. Don't change these numbers. -->
  <meta name="viewport" content="width=600, height=600, initial-scale=1.0, user-scalable=no">
  <meta name="theme-color" content="#000000">
  <title>My App</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <div id="app">Hello, glasses.</div>
  <script src="app.js"></script>
</body>
</html>
```

### 2. Make it black-and-bright

```css
*, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }

html, body {
  width: 600px;
  height: 600px;
  overflow: hidden;          /* no scrolling, ever */
  background: #000;          /* black = transparent on the display */
  color: #fff;               /* light content only */
  font-family: system-ui, sans-serif;
  font-size: 20px;           /* keep body text >= 16px, primary 20-24px */
  user-select: none;
}
```

Rules of thumb from Meta's own guidance: **body text ≥ 16px**, primary content **20–24px**, and any focusable/interactive row should be **≥ 88px tall** so it's easy to land on with the D-pad.

### 3. Handle the D-pad

Every interaction is a key event. This is the heart of any Display app:

```js
document.addEventListener('keydown', (e) => {
  switch (e.key) {
    case 'ArrowUp':    moveFocus(-1); e.preventDefault(); break;
    case 'ArrowDown':  moveFocus(+1); e.preventDefault(); break;
    case 'ArrowLeft':  /* ... */      e.preventDefault(); break;
    case 'ArrowRight': /* ... */      e.preventDefault(); break;
    case 'Enter':      activate();    e.preventDefault(); break;
    case 'Escape':     goBack();      e.preventDefault(); break;
  }
});
```

A common pattern is a list of `.focusable` rows where Up/Down moves a highlight and Enter activates the highlighted one. (Look at how [`apps/snake`](apps/snake/app.js) reads direction keys, or how [`apps/compass`](apps/compass/app.js) uses Enter to grant the sensor permission.)

### 4. (Optional) Read sensors

Motion/orientation and location are **permission-gated** and must be requested from a **user gesture** (e.g. on the first `Enter`). The Compass app shows the full pattern, including the iOS-style `requestPermission()` flow:

```js
function enableCompass() {
  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    // iOS-style: must be called from a user gesture (e.g. Enter keypress)
    DeviceOrientationEvent.requestPermission().then((state) => {
      if (state === 'granted') {
        window.addEventListener('deviceorientation', onOrientation, true);
      }
    });
  } else {
    // Android / desktop
    window.addEventListener('deviceorientation', onOrientation, true);
  }
}

function onOrientation(e) {
  // iOS gives webkitCompassHeading; others use alpha
  const heading = e.webkitCompassHeading ?? (360 - (e.alpha ?? 0)) % 360;
  // ...render heading...
}
```

For location: `navigator.geolocation.getCurrentPosition(...)`, and always handle the error cases (`PERMISSION_DENIED`, `POSITION_UNAVAILABLE`, `TIMEOUT`).

### 5. Test on your laptop first

Open `index.html` in Chrome (or run any static server). **Arrow keys + Enter simulate the D-pad exactly.** To fake sensors and GPS, use **Chrome DevTools → ⋮ → More tools → Sensors** to override device orientation and location.

Resize the window to 600×600 (DevTools device toolbar, custom 600×600) to see what fits.

### 6. Host it over HTTPS and put it on the glasses

Any static HTTPS host works — your own domain, GitHub Pages, Netlify, Cloudflare Pages, Vercel. The only hard requirement is **`https://`**.

Then, on the phone paired to the glasses (Meta AI app):

1. **Enable Developer Mode:** Settings → App Info → tap **App version** five times.
2. **Add the app:** App Settings → App Connections → **Web Apps** → **Add a Web App** → enter a name + your HTTPS URL → **Connect**.
3. Your app appears at the bottom of the apps grid on the glasses. Launch it and drive it with the Neural Band / touch strip.

To share with someone else who has Developer Mode on: open your Web App in App Connections → **Share link**.

---

## Design checklist

A quick pass before you ship:

- [ ] Background is pure black; all content is light/high-contrast.
- [ ] Everything fits in 600×600 with **no scrolling**.
- [ ] Body text ≥ 16px; primary text 20–24px; focusables ≥ 88px tall.
- [ ] Fully usable with **only** arrow keys + Enter (+ Escape for back).
- [ ] Sensor/location permission is requested from a **user gesture**, with graceful fallback if denied.
- [ ] No reliance on camera, mic, notifications, text input, or offline.
- [ ] Hosted over **HTTPS**.

---

## Running the examples locally

No install needed. Pick an app and serve the folder (or just open the HTML file):

```bash
# Python
cd apps/snake && python3 -m http.server 8000
# then open http://localhost:8000 and use arrow keys + Enter

# or Node
npx serve apps/compass
```

To deploy: copy any app folder to a path on your HTTPS host. For example, dropping `apps/snake/` at `https://yourdomain.com/snake/` makes the Snake app live at that URL — paste that into the glasses' "Add a Web App" form and you're done.

---

## Reference

Meta's official, public documentation for the Web Apps path:

- **Web Apps docs** — https://wearables.developer.meta.com/docs/develop/webapps
- **Build (capability matrix)** — https://wearables.developer.meta.com/docs/develop/webapps/build/
- **Setup (Developer Mode, hosting)** — https://wearables.developer.meta.com/docs/develop/webapps/setup/
- **Test (loading on glasses)** — https://wearables.developer.meta.com/docs/develop/webapps/test/
- **Launch announcement** — https://developers.meta.com/blog/build-for-display-glasses/
- **Official AI-assisted starter kit** — https://github.com/facebookincubator/meta-wearables-webapp

> Access is a rolling developer preview. Anyone can read the docs and build apps; broad publishing to the public is staged. You can always self-load your own apps in Developer Mode.

See [`docs/PLATFORM.md`](docs/PLATFORM.md) for a deeper reference on the display, input, and sensor surface.

---

## License

MIT — see [`LICENSE`](LICENSE). Use these as a starting point for your own apps. Attribution appreciated but not required.
