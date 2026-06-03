/**
 * Weather HUD - Meta Ray-Ban Display
 * Geolocation + Open-Meteo API + D-pad navigation
 */

(function () {
  'use strict';

  // ---- Configuration ----
  var DEFAULT_LAT = 52.37;
  var DEFAULT_LON = 4.90;
  var DEFAULT_CITY = 'Amsterdam';
  var API_BASE = 'https://api.open-meteo.com/v1/forecast';
  var GEO_API = 'https://nominatim.openstreetmap.org/reverse';

  // ---- State ----
  var currentView = 'loading'; // loading | error | main | forecast
  var weatherData = null;
  var locationName = DEFAULT_CITY;
  var latitude = DEFAULT_LAT;
  var longitude = DEFAULT_LON;

  // ---- Weather Code Mapping ----
  // WMO weather codes -> icon + label
  var weatherCodes = {
    0:  { icon: '☀', label: 'Clear' },        // sun
    1:  { icon: '☀', label: 'Mostly Clear' },
    2:  { icon: '⛅', label: 'Partly Cloudy' },
    3:  { icon: '☁', label: 'Overcast' },
    45: { icon: '🌫', label: 'Fog' },
    48: { icon: '🌫', label: 'Rime Fog' },
    51: { icon: '🌧', label: 'Light Drizzle' },
    53: { icon: '🌧', label: 'Drizzle' },
    55: { icon: '🌧', label: 'Heavy Drizzle' },
    56: { icon: '🌧', label: 'Freezing Drizzle' },
    57: { icon: '🌧', label: 'Freezing Drizzle' },
    61: { icon: '🌧', label: 'Light Rain' },
    63: { icon: '🌧', label: 'Rain' },
    65: { icon: '🌧', label: 'Heavy Rain' },
    66: { icon: '🌧', label: 'Freezing Rain' },
    67: { icon: '🌧', label: 'Freezing Rain' },
    71: { icon: '❄', label: 'Light Snow' },
    73: { icon: '❄', label: 'Snow' },
    75: { icon: '❄', label: 'Heavy Snow' },
    77: { icon: '❄', label: 'Snow Grains' },
    80: { icon: '⛈', label: 'Rain Showers' },
    81: { icon: '⛈', label: 'Rain Showers' },
    82: { icon: '⛈', label: 'Heavy Showers' },
    85: { icon: '⛈', label: 'Snow Showers' },
    86: { icon: '⛈', label: 'Snow Showers' },
    95: { icon: '⛈', label: 'Thunderstorm' },
    96: { icon: '⛈', label: 'Thunderstorm + Hail' },
    99: { icon: '⛈', label: 'Thunderstorm + Hail' }
  };

  // Wind direction -> arrow character
  function windArrow(degrees) {
    // Arrows point in the direction the wind is blowing FROM
    // 0=N, 90=E, 180=S, 270=W
    var arrows = ['↓', '↙', '←', '↖', '↑', '↗', '→', '↘'];
    var index = Math.round(degrees / 45) % 8;
    return arrows[index];
  }

  // Day name from date string
  function dayName(dateStr, index) {
    if (index === 0) return 'Today';
    var days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var d = new Date(dateStr + 'T00:00:00');
    return days[d.getDay()];
  }

  // Decode weather code to icon+label
  function decodeWeather(code) {
    if (weatherCodes[code]) return weatherCodes[code];
    // Find closest known code
    var keys = Object.keys(weatherCodes).map(Number).sort(function (a, b) { return a - b; });
    for (var i = keys.length - 1; i >= 0; i--) {
      if (keys[i] <= code) return weatherCodes[keys[i]];
    }
    return { icon: '☁', label: 'Unknown' };
  }

  // Format time as HH:MM
  function formatTime(date) {
    var h = date.getHours().toString();
    var m = date.getMinutes().toString();
    if (h.length < 2) h = '0' + h;
    if (m.length < 2) m = '0' + m;
    return h + ':' + m;
  }

  // ---- View Management ----

  function showView(name, direction) {
    var views = document.querySelectorAll('.view');
    var target = document.getElementById('view-' + name);
    if (!target) return;

    // Determine animation classes
    var exitClass = '';
    var enterClass = '';
    if (direction === 'up') {
      exitClass = 'slide-out-up';
      enterClass = 'slide-up';
    } else if (direction === 'down') {
      exitClass = 'slide-out-down';
      enterClass = 'slide-down';
    }

    // Hide old views
    for (var i = 0; i < views.length; i++) {
      if (views[i].classList.contains('active')) {
        if (exitClass) {
          views[i].classList.add(exitClass);
          views[i].classList.remove('active');
          (function (el) {
            setTimeout(function () {
              el.style.display = 'none';
              el.classList.remove(exitClass);
            }, 250);
          })(views[i]);
        } else {
          views[i].classList.remove('active');
          views[i].style.display = 'none';
        }
      }
    }

    // Show new view
    var delay = exitClass ? 80 : 0;
    setTimeout(function () {
      target.style.display = 'flex';
      target.classList.add('active');
      if (enterClass) {
        target.classList.add(enterClass);
        setTimeout(function () {
          target.classList.remove(enterClass);
        }, 250);
      }
    }, delay);

    currentView = name;
  }

  // ---- Render Functions ----

  function renderMain() {
    if (!weatherData) return;
    var c = weatherData.current;
    var w = decodeWeather(c.weather_code);

    document.getElementById('location-name').textContent = locationName.toUpperCase();
    document.getElementById('last-updated').textContent = formatTime(new Date());
    document.getElementById('temp-current').textContent = Math.round(c.temperature_2m);
    document.getElementById('condition-icon').textContent = w.icon;
    document.getElementById('condition-label').textContent = w.label;
    document.getElementById('feels-like').innerHTML = Math.round(c.apparent_temperature) + '&deg;';
    document.getElementById('wind-speed').textContent = Math.round(c.wind_speed_10m);
    document.getElementById('wind-dir').textContent = windArrow(c.wind_direction_10m);
    document.getElementById('wind-dir').style.transform = 'rotate(' + c.wind_direction_10m + 'deg)';
    document.getElementById('humidity').textContent = Math.round(c.relative_humidity_2m);
  }

  function renderForecast() {
    if (!weatherData) return;
    var d = weatherData.daily;
    var container = document.getElementById('forecast-cards');
    container.innerHTML = '';

    document.getElementById('forecast-location').textContent = locationName.toUpperCase();

    var count = Math.min(d.time.length, 5);
    for (var i = 0; i < count; i++) {
      var w = decodeWeather(d.weather_code[i]);
      var card = document.createElement('div');
      card.className = 'forecast-card' + (i === 0 ? ' today' : '');
      card.innerHTML =
        '<div class="forecast-day">' + dayName(d.time[i], i) + '</div>' +
        '<div class="forecast-icon">' + w.icon + '</div>' +
        '<div class="forecast-temps">' +
          '<div class="forecast-high">' + Math.round(d.temperature_2m_max[i]) + '°</div>' +
          '<div class="forecast-low">' + Math.round(d.temperature_2m_min[i]) + '°</div>' +
        '</div>';
      container.appendChild(card);
    }
  }

  // ---- Data Fetching ----

  function fetchWeather() {
    showView('loading');

    var url = API_BASE +
      '?latitude=' + latitude +
      '&longitude=' + longitude +
      '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min' +
      '&timezone=auto' +
      '&forecast_days=5';

    fetch(url)
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        weatherData = data;
        renderMain();
        renderForecast();
        showView('main');
      })
      .catch(function (err) {
        console.error('[WeatherHUD] Fetch error:', err);
        document.getElementById('error-message').textContent = err.message || 'Connection failed';
        showView('error');
      });
  }

  // ---- Reverse Geocode ----

  function reverseGeocode(lat, lon, callback) {
    var url = GEO_API + '?format=json&lat=' + lat + '&lon=' + lon + '&zoom=10&addressdetails=1';
    fetch(url, {
      headers: { 'Accept-Language': 'en' }
    })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        var addr = data.address;
        var name = addr.city || addr.town || addr.village || addr.county || addr.state || 'Unknown';
        callback(name);
      })
      .catch(function () {
        callback(null);
      });
  }

  // ---- Geolocation ----

  function getLocation() {
    if (!navigator.geolocation) {
      console.log('[WeatherHUD] Geolocation not available, using default');
      fetchWeather();
      return;
    }

    navigator.geolocation.getCurrentPosition(
      function (pos) {
        latitude = pos.coords.latitude;
        longitude = pos.coords.longitude;
        reverseGeocode(latitude, longitude, function (name) {
          if (name) locationName = name;
          fetchWeather();
        });
      },
      function (err) {
        console.log('[WeatherHUD] Geolocation error:', err.message, '- using default');
        locationName = DEFAULT_CITY;
        fetchWeather();
      },
      { timeout: 8000, maximumAge: 300000 }
    );
  }

  // ---- D-pad Navigation ----

  function bindDpad() {
    document.addEventListener('keydown', function (e) {
      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          if (currentView === 'main') {
            showView('forecast', 'up');
          }
          break;

        case 'ArrowUp':
          e.preventDefault();
          if (currentView === 'forecast') {
            showView('main', 'down');
          }
          break;

        case 'Enter':
          e.preventDefault();
          if (currentView === 'error') {
            getLocation();
          } else if (currentView === 'main' || currentView === 'forecast') {
            // Refresh data
            var frame = document.querySelector('#view-' + currentView + ' .hud-frame');
            if (frame) {
              frame.classList.add('refreshing');
              setTimeout(function () { frame.classList.remove('refreshing'); }, 800);
            }
            getLocation();
          }
          break;

        case 'Escape':
          e.preventDefault();
          if (currentView === 'forecast') {
            showView('main', 'down');
          }
          break;
      }
    });
  }

  // ---- Boot ----

  function init() {
    bindDpad();
    getLocation();
    console.log('[WeatherHUD] Initialized');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
