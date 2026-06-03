/**
 * Compass HUD — Meta Ray-Ban Display Web App
 * Device orientation-based compass with smooth interpolation.
 * D-pad: Enter = request permission / toggle view, Escape = reset.
 */

(function () {
  'use strict';

  // ---- Constants ----
  var SMOOTHING = 0.15; // lerp factor per frame (lower = smoother, higher = snappier)
  var RING_RADIUS = 190; // matches CSS --ring-radius

  // ---- DOM refs ----
  var compassRing = document.getElementById('compass-ring');
  var headingDegrees = document.getElementById('heading-degrees');
  var headingCardinal = document.getElementById('heading-cardinal');
  var statusText = document.getElementById('status-text');
  var permissionOverlay = document.getElementById('permission-overlay');

  // ---- State ----
  var rawHeading = 0;       // latest heading from sensor (degrees, 0-360, 0 = N)
  var displayHeading = 0;   // smoothed heading currently rendered
  var hasReading = false;
  var permissionGranted = false;
  var orientationSupported = false;
  var animFrameId = null;

  // ---- Cardinal / intercardinal names ----
  var CARDINALS = [
    { min: 348.75, max: 360,    name: 'N'   },
    { min: 0,      max: 11.25,  name: 'N'   },
    { min: 11.25,  max: 33.75,  name: 'NNE' },
    { min: 33.75,  max: 56.25,  name: 'NE'  },
    { min: 56.25,  max: 78.75,  name: 'ENE' },
    { min: 78.75,  max: 101.25, name: 'E'   },
    { min: 101.25, max: 123.75, name: 'ESE' },
    { min: 123.75, max: 146.25, name: 'SE'  },
    { min: 146.25, max: 168.75, name: 'SSE' },
    { min: 168.75, max: 191.25, name: 'S'   },
    { min: 191.25, max: 213.75, name: 'SSW' },
    { min: 213.75, max: 236.25, name: 'SW'  },
    { min: 236.25, max: 258.75, name: 'WSW' },
    { min: 258.75, max: 281.25, name: 'W'   },
    { min: 281.25, max: 303.75, name: 'WNW' },
    { min: 303.75, max: 326.25, name: 'NW'  },
    { min: 326.25, max: 348.75, name: 'NNW' }
  ];

  // ============================================
  // Initialization
  // ============================================

  function init() {
    generateTicks();
    wrapDirectionLabels();
    detectOrientation();
    bindDpad();
    startRenderLoop();
    console.log('[Compass] Initialized');
  }

  // ============================================
  // Tick mark generation
  // ============================================

  function generateTicks() {
    // Generate tick marks every 2 degrees for a precision feel,
    // but only render major (30) and minor (10) visibly.
    for (var deg = 0; deg < 360; deg += 2) {
      var isMajor = (deg % 30 === 0);
      var isMinor = (deg % 10 === 0) && !isMajor;

      // Only draw major and minor ticks (skip the 2-degree ones for cleanliness)
      if (!isMajor && !isMinor) continue;

      var tick = document.createElement('div');
      tick.className = 'tick';
      tick.style.setProperty('--angle', deg + 'deg');

      if (deg === 0) {
        tick.classList.add('tick-major', 'tick-north');
      } else if (isMajor) {
        tick.classList.add('tick-major');
      } else {
        tick.classList.add('tick-minor');
      }

      compassRing.appendChild(tick);

      // Degree number labels at every 30 degrees (skip cardinal positions: 0,90,180,270)
      if (isMajor && deg % 90 !== 0) {
        var label = document.createElement('div');
        label.className = 'degree-label';
        label.style.setProperty('--angle', deg + 'deg');
        var span = document.createElement('span');
        span.textContent = deg + '';
        label.appendChild(span);
        compassRing.appendChild(label);
      }
    }
  }

  // ============================================
  // Wrap direction label text in counter-rotating spans
  // ============================================

  function wrapDirectionLabels() {
    var labels = compassRing.querySelectorAll('.cardinal-label, .intercardinal-label');
    for (var i = 0; i < labels.length; i++) {
      var el = labels[i];
      var angle = el.style.getPropertyValue('--angle');
      var text = el.textContent.trim();
      el.textContent = '';
      var span = document.createElement('span');
      span.textContent = text;
      span.style.display = 'block';
      span.style.transform = 'rotate(calc(-1 * ' + angle + '))';
      el.appendChild(span);
    }
  }

  // ============================================
  // Device orientation detection & permission
  // ============================================

  function detectOrientation() {
    if (typeof DeviceOrientationEvent === 'undefined') {
      setStatus('No orientation sensor available', false);
      return;
    }

    orientationSupported = true;

    // Check if we need to request permission (iOS 13+)
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      // iOS: show permission overlay and wait for Enter key
      showPermissionPrompt();
    } else {
      // Android / desktop / already granted
      startListening();
    }
  }

  function showPermissionPrompt() {
    permissionOverlay.style.display = 'flex';
    setStatus('Press Enter to enable compass', false);
  }

  function hidePermissionPrompt() {
    permissionOverlay.style.display = 'none';
  }

  function requestPermission() {
    if (typeof DeviceOrientationEvent.requestPermission !== 'function') {
      startListening();
      return;
    }

    DeviceOrientationEvent.requestPermission()
      .then(function (state) {
        if (state === 'granted') {
          permissionGranted = true;
          hidePermissionPrompt();
          startListening();
          setStatus('Calibrating...', true);
        } else {
          setStatus('Permission denied', false);
          hidePermissionPrompt();
        }
      })
      .catch(function (err) {
        console.error('[Compass] Permission error:', err);
        setStatus('Permission error', false);
        hidePermissionPrompt();
      });
  }

  function startListening() {
    window.addEventListener('deviceorientation', onOrientation, true);
    setStatus('Calibrating...', true);

    // Timeout: if no reading within 3 seconds, show fallback
    setTimeout(function () {
      if (!hasReading) {
        setStatus('Tilt your device or grant motion permission', false);
      }
    }, 3000);
  }

  // ============================================
  // Orientation event handler
  // ============================================

  function onOrientation(e) {
    var heading;

    // iOS provides webkitCompassHeading (degrees from magnetic north, 0-360)
    if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassHeading !== null) {
      heading = e.webkitCompassHeading;
    }
    // Android / others: use alpha (rotation around z-axis)
    else if (typeof e.alpha === 'number' && e.alpha !== null) {
      // alpha is 0-360, but 0 can be arbitrary on Android unless absolute
      // For a compass, we treat alpha as heading from north.
      // On Chrome Android with absolute orientation, alpha 0 = north.
      // On relative orientation, this is the best we can do.
      heading = (360 - e.alpha) % 360;
      if (e.absolute === false) {
        // Relative orientation — heading may drift, but it's all we have
      }
    }

    if (typeof heading !== 'number' || isNaN(heading)) return;

    rawHeading = heading;

    if (!hasReading) {
      hasReading = true;
      displayHeading = rawHeading; // snap to first reading
      setStatus('', false);
    }
  }

  // ============================================
  // Render loop with smooth interpolation
  // ============================================

  function startRenderLoop() {
    function frame() {
      if (hasReading) {
        displayHeading = lerpAngle(displayHeading, rawHeading, SMOOTHING);
        render(displayHeading);
      }
      animFrameId = requestAnimationFrame(frame);
    }
    animFrameId = requestAnimationFrame(frame);
  }

  /**
   * Linearly interpolate between two angles (in degrees),
   * taking the shortest path around the 360-degree circle.
   */
  function lerpAngle(from, to, t) {
    var diff = ((to - from + 540) % 360) - 180;
    var result = from + diff * t;
    return ((result % 360) + 360) % 360;
  }

  // ============================================
  // Rendering
  // ============================================

  function render(heading) {
    // Rotate compass ring opposite to heading so North moves to correct position
    compassRing.style.transform = 'rotate(' + (-heading) + 'deg)';

    // Update heading readout
    var rounded = Math.round(heading);
    if (rounded === 360) rounded = 0;
    var padded = String(rounded);
    // Pad to 3 digits for consistent width
    while (padded.length < 3) padded = '0' + padded;
    headingDegrees.textContent = padded + '°';

    // Update cardinal name
    headingCardinal.textContent = getCardinalName(heading);
  }

  function getCardinalName(deg) {
    deg = ((deg % 360) + 360) % 360;
    for (var i = 0; i < CARDINALS.length; i++) {
      var c = CARDINALS[i];
      if (c.min > c.max) {
        // Wraps around 360 (the North entry that spans 348.75 - 360)
        if (deg >= c.min || deg < c.max) return c.name;
      } else {
        if (deg >= c.min && deg < c.max) return c.name;
      }
    }
    return 'N';
  }

  // ============================================
  // Status updates
  // ============================================

  function setStatus(msg, calibrating) {
    if (!msg) {
      statusText.textContent = '';
      statusText.classList.remove('calibrating');
      return;
    }
    statusText.textContent = msg;
    if (calibrating) {
      statusText.classList.add('calibrating');
    } else {
      statusText.classList.remove('calibrating');
    }
  }

  // ============================================
  // D-pad input
  // ============================================

  function bindDpad() {
    document.addEventListener('keydown', function (e) {
      switch (e.key) {
        case 'Enter':
          e.preventDefault();
          onEnter();
          break;

        case 'Escape':
          e.preventDefault();
          onEscape();
          break;

        // Arrow keys are not used in this app, but prevent default to avoid
        // any accidental scrolling.
        case 'ArrowUp':
        case 'ArrowDown':
        case 'ArrowLeft':
        case 'ArrowRight':
          e.preventDefault();
          break;
      }
    });
  }

  function onEnter() {
    // If permission overlay is showing, request permission
    if (permissionOverlay.style.display !== 'none') {
      requestPermission();
      return;
    }

    // If orientation not supported but overlay is hidden, try re-detecting
    if (!hasReading && orientationSupported) {
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        requestPermission();
      } else {
        startListening();
      }
    }
  }

  function onEscape() {
    // Reset: re-center status, re-show calibrating if no reading
    if (!hasReading) {
      setStatus('Calibrating...', true);
    }
  }

  // ============================================
  // Boot
  // ============================================
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
