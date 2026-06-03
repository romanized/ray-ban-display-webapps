/**
 * Snake HUD — Meta Ray-Ban Display Web App
 * Classic snake game, D-pad controls, 600x600 canvas
 */

(function () {
  'use strict';

  // ---- Constants ----
  var CANVAS_SIZE = 600;
  var CELL_SIZE = 20;
  var GRID_COUNT = CANVAS_SIZE / CELL_SIZE; // 30x30
  var BASE_INTERVAL = 120; // ms per tick at start
  var MIN_INTERVAL = 55;   // fastest speed
  var SPEED_STEP = 1.5;    // ms faster per food eaten

  // Colors
  var COLOR_BG = '#000000';
  var COLOR_SNAKE_HEAD = '#00ff88';
  var COLOR_SNAKE_BODY = '#00cc6a';
  var COLOR_SNAKE_TAIL = '#009950';
  var COLOR_FOOD = '#e8ff5a';
  var COLOR_FOOD_GLOW = 'rgba(232, 255, 90, 0.25)';
  var COLOR_GRID = 'rgba(255, 255, 255, 0.02)';

  // Game states
  var STATE_START = 0;
  var STATE_PLAY = 1;
  var STATE_PAUSE = 2;
  var STATE_DEAD = 3;

  // Directions
  var DIR_UP = { x: 0, y: -1 };
  var DIR_DOWN = { x: 0, y: 1 };
  var DIR_LEFT = { x: -1, y: 0 };
  var DIR_RIGHT = { x: 1, y: 0 };

  // ---- DOM refs ----
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var scoreEl = document.getElementById('score');
  var overlay = document.getElementById('overlay');
  var overlayTitle = document.getElementById('overlay-title');
  var overlaySub = document.getElementById('overlay-sub');
  var pauseIndicator = document.getElementById('pause-indicator');

  // ---- Game state ----
  var state = STATE_START;
  var snake = [];
  var direction = DIR_RIGHT;
  var nextDirection = DIR_RIGHT;
  var food = { x: 0, y: 0 };
  var score = 0;
  var highScore = 0;
  var tickInterval = BASE_INTERVAL;
  var lastTick = 0;
  var animFrame = 0;
  var foodPulse = 0;       // animation counter for food glow
  var deathParticles = [];  // particles on game over
  var flashTimer = 0;       // screen flash on eat

  // Load high score from localStorage
  try {
    var saved = localStorage.getItem('snake_hud_highscore');
    if (saved) highScore = parseInt(saved, 10) || 0;
  } catch (e) { /* ignore */ }

  // ---- Initialization ----

  function resetGame() {
    // Start snake in center-left, 3 segments long
    var startX = Math.floor(GRID_COUNT / 4);
    var startY = Math.floor(GRID_COUNT / 2);
    snake = [
      { x: startX, y: startY },
      { x: startX - 1, y: startY },
      { x: startX - 2, y: startY }
    ];
    direction = DIR_RIGHT;
    nextDirection = DIR_RIGHT;
    score = 0;
    tickInterval = BASE_INTERVAL;
    scoreEl.textContent = '0';
    deathParticles = [];
    flashTimer = 0;
    spawnFood();
  }

  function spawnFood() {
    var attempts = 0;
    do {
      food.x = Math.floor(Math.random() * GRID_COUNT);
      food.y = Math.floor(Math.random() * GRID_COUNT);
      attempts++;
    } while (isSnakeAt(food.x, food.y) && attempts < 500);
  }

  function isSnakeAt(x, y) {
    for (var i = 0; i < snake.length; i++) {
      if (snake[i].x === x && snake[i].y === y) return true;
    }
    return false;
  }

  // ---- Game logic ----

  function tick() {
    // Apply queued direction
    direction = nextDirection;

    // Calculate new head position
    var head = snake[0];
    var newHead = {
      x: head.x + direction.x,
      y: head.y + direction.y
    };

    // Wall collision
    if (newHead.x < 0 || newHead.x >= GRID_COUNT ||
        newHead.y < 0 || newHead.y >= GRID_COUNT) {
      die();
      return;
    }

    // Self collision (skip tail since it will move)
    for (var i = 0; i < snake.length - 1; i++) {
      if (snake[i].x === newHead.x && snake[i].y === newHead.y) {
        die();
        return;
      }
    }

    // Move: add new head
    snake.unshift(newHead);

    // Check food
    if (newHead.x === food.x && newHead.y === food.y) {
      // Eat: don't remove tail (snake grows)
      score++;
      scoreEl.textContent = score.toString();
      flashTimer = 6; // frames of screen flash

      // Speed up
      tickInterval = Math.max(MIN_INTERVAL, BASE_INTERVAL - score * SPEED_STEP);

      spawnFood();
    } else {
      // No food: remove tail
      snake.pop();
    }
  }

  function die() {
    state = STATE_DEAD;

    // Spawn death particles from snake segments
    for (var i = 0; i < snake.length && i < 40; i++) {
      var seg = snake[i];
      for (var p = 0; p < 3; p++) {
        deathParticles.push({
          x: seg.x * CELL_SIZE + CELL_SIZE / 2,
          y: seg.y * CELL_SIZE + CELL_SIZE / 2,
          vx: (Math.random() - 0.5) * 6,
          vy: (Math.random() - 0.5) * 6,
          life: 1.0,
          decay: 0.015 + Math.random() * 0.02,
          size: 2 + Math.random() * 4
        });
      }
    }

    // Update high score
    if (score > highScore) {
      highScore = score;
      try {
        localStorage.setItem('snake_hud_highscore', highScore.toString());
      } catch (e) { /* ignore */ }
    }

    // Show game over overlay after a short delay so particles play
    setTimeout(function () {
      overlayTitle.textContent = 'GAME OVER';
      overlayTitle.style.color = '#ff4444';
      overlayTitle.style.textShadow = '0 0 30px rgba(255, 68, 68, 0.5), 0 0 60px rgba(255, 68, 68, 0.2)';

      var subText = 'Score: ' + score;
      if (highScore > 0) subText += '  |  Best: ' + highScore;
      subText += '\nPress Enter to restart';
      overlaySub.textContent = subText;
      overlaySub.style.whiteSpace = 'pre-line';

      overlay.classList.remove('hidden');
    }, 600);
  }

  // ---- Rendering ----

  function render(timestamp) {
    animFrame++;
    foodPulse += 0.06;

    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Background
    ctx.fillStyle = COLOR_BG;
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Subtle grid (only during play)
    if (state === STATE_PLAY || state === STATE_PAUSE) {
      ctx.strokeStyle = COLOR_GRID;
      ctx.lineWidth = 0.5;
      for (var i = 0; i <= GRID_COUNT; i++) {
        var pos = i * CELL_SIZE;
        ctx.beginPath();
        ctx.moveTo(pos, 0);
        ctx.lineTo(pos, CANVAS_SIZE);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, pos);
        ctx.lineTo(CANVAS_SIZE, pos);
        ctx.stroke();
      }
    }

    // Food
    if (state === STATE_PLAY || state === STATE_PAUSE) {
      drawFood();
    }

    // Snake
    if (state === STATE_PLAY || state === STATE_PAUSE || state === STATE_DEAD) {
      drawSnake();
    }

    // Death particles
    if (deathParticles.length > 0) {
      drawParticles();
    }

    // Eat flash
    if (flashTimer > 0) {
      var flashAlpha = flashTimer / 6 * 0.08;
      ctx.fillStyle = 'rgba(0, 255, 136, ' + flashAlpha + ')';
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      flashTimer--;
    }

    // Border glow during play (subtle)
    if (state === STATE_PLAY) {
      drawBorderGlow();
    }
  }

  function drawFood() {
    var fx = food.x * CELL_SIZE;
    var fy = food.y * CELL_SIZE;
    var pulseScale = 1 + Math.sin(foodPulse) * 0.15;
    var glowSize = CELL_SIZE * 2 * pulseScale;

    // Glow
    var grd = ctx.createRadialGradient(
      fx + CELL_SIZE / 2, fy + CELL_SIZE / 2, 0,
      fx + CELL_SIZE / 2, fy + CELL_SIZE / 2, glowSize
    );
    grd.addColorStop(0, COLOR_FOOD_GLOW);
    grd.addColorStop(1, 'rgba(232, 255, 90, 0)');
    ctx.fillStyle = grd;
    ctx.fillRect(fx - glowSize, fy - glowSize, glowSize * 2 + CELL_SIZE, glowSize * 2 + CELL_SIZE);

    // Food body (rounded square)
    var inset = 3;
    var radius = 4;
    ctx.fillStyle = COLOR_FOOD;
    ctx.shadowColor = COLOR_FOOD;
    ctx.shadowBlur = 8;
    roundRect(ctx, fx + inset, fy + inset, CELL_SIZE - inset * 2, CELL_SIZE - inset * 2, radius);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  function drawSnake() {
    var len = snake.length;
    for (var i = len - 1; i >= 0; i--) {
      var seg = snake[i];
      var sx = seg.x * CELL_SIZE;
      var sy = seg.y * CELL_SIZE;

      // Color gradient along body
      var t = len > 1 ? i / (len - 1) : 0;
      var color;
      if (i === 0) {
        color = COLOR_SNAKE_HEAD;
      } else if (t < 0.5) {
        color = lerpColor(COLOR_SNAKE_HEAD, COLOR_SNAKE_BODY, t * 2);
      } else {
        color = lerpColor(COLOR_SNAKE_BODY, COLOR_SNAKE_TAIL, (t - 0.5) * 2);
      }

      // Inset for gap between segments
      var inset = 1.5;
      var radius = i === 0 ? 5 : 3;

      // Head gets a subtle glow
      if (i === 0) {
        ctx.shadowColor = COLOR_SNAKE_HEAD;
        ctx.shadowBlur = 10;
      }

      ctx.fillStyle = color;
      roundRect(ctx, sx + inset, sy + inset, CELL_SIZE - inset * 2, CELL_SIZE - inset * 2, radius);
      ctx.fill();

      if (i === 0) {
        ctx.shadowBlur = 0;

        // Draw eyes on head
        drawEyes(sx, sy);
      }
    }
  }

  function drawEyes(sx, sy) {
    var eyeSize = 3;
    var eyeOffset = 5;
    var cx = sx + CELL_SIZE / 2;
    var cy = sy + CELL_SIZE / 2;

    // Eye positions based on direction
    var e1x, e1y, e2x, e2y;
    if (direction === DIR_RIGHT) {
      e1x = cx + eyeOffset; e1y = cy - eyeOffset;
      e2x = cx + eyeOffset; e2y = cy + eyeOffset;
    } else if (direction === DIR_LEFT) {
      e1x = cx - eyeOffset; e1y = cy - eyeOffset;
      e2x = cx - eyeOffset; e2y = cy + eyeOffset;
    } else if (direction === DIR_UP) {
      e1x = cx - eyeOffset; e1y = cy - eyeOffset;
      e2x = cx + eyeOffset; e2y = cy - eyeOffset;
    } else {
      e1x = cx - eyeOffset; e1y = cy + eyeOffset;
      e2x = cx + eyeOffset; e2y = cy + eyeOffset;
    }

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(e1x, e1y, eyeSize, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(e2x, e2y, eyeSize, 0, Math.PI * 2);
    ctx.fill();

    // Pupils
    ctx.fillStyle = '#001a0d';
    ctx.beginPath();
    ctx.arc(e1x + direction.x * 1.2, e1y + direction.y * 1.2, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(e2x + direction.x * 1.2, e2y + direction.y * 1.2, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawParticles() {
    for (var i = deathParticles.length - 1; i >= 0; i--) {
      var p = deathParticles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.97;
      p.vy *= 0.97;
      p.life -= p.decay;

      if (p.life <= 0) {
        deathParticles.splice(i, 1);
        continue;
      }

      ctx.globalAlpha = p.life;
      ctx.fillStyle = COLOR_SNAKE_HEAD;
      ctx.shadowColor = COLOR_SNAKE_HEAD;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }

  function drawBorderGlow() {
    // Faint edge vignette to show boundaries
    var grd;

    // Top
    grd = ctx.createLinearGradient(0, 0, 0, 30);
    grd.addColorStop(0, 'rgba(0, 255, 136, 0.04)');
    grd.addColorStop(1, 'rgba(0, 255, 136, 0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, CANVAS_SIZE, 30);

    // Bottom
    grd = ctx.createLinearGradient(0, CANVAS_SIZE, 0, CANVAS_SIZE - 30);
    grd.addColorStop(0, 'rgba(0, 255, 136, 0.04)');
    grd.addColorStop(1, 'rgba(0, 255, 136, 0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, CANVAS_SIZE - 30, CANVAS_SIZE, 30);

    // Left
    grd = ctx.createLinearGradient(0, 0, 30, 0);
    grd.addColorStop(0, 'rgba(0, 255, 136, 0.04)');
    grd.addColorStop(1, 'rgba(0, 255, 136, 0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 30, CANVAS_SIZE);

    // Right
    grd = ctx.createLinearGradient(CANVAS_SIZE, 0, CANVAS_SIZE - 30, 0);
    grd.addColorStop(0, 'rgba(0, 255, 136, 0.04)');
    grd.addColorStop(1, 'rgba(0, 255, 136, 0)');
    ctx.fillStyle = grd;
    ctx.fillRect(CANVAS_SIZE - 30, 0, 30, CANVAS_SIZE);
  }

  // ---- Helpers ----

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  function lerpColor(a, b, t) {
    var ar = parseInt(a.slice(1, 3), 16);
    var ag = parseInt(a.slice(3, 5), 16);
    var ab = parseInt(a.slice(5, 7), 16);
    var br = parseInt(b.slice(1, 3), 16);
    var bg = parseInt(b.slice(3, 5), 16);
    var bb = parseInt(b.slice(5, 7), 16);

    var rr = Math.round(ar + (br - ar) * t);
    var rg = Math.round(ag + (bg - ag) * t);
    var rb = Math.round(ab + (bb - ab) * t);

    return '#' + ((1 << 24) + (rr << 16) + (rg << 8) + rb).toString(16).slice(1);
  }

  // ---- Input ----

  function bindInput() {
    document.addEventListener('keydown', function (e) {
      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          handleDirection(DIR_UP);
          break;
        case 'ArrowDown':
          e.preventDefault();
          handleDirection(DIR_DOWN);
          break;
        case 'ArrowLeft':
          e.preventDefault();
          handleDirection(DIR_LEFT);
          break;
        case 'ArrowRight':
          e.preventDefault();
          handleDirection(DIR_RIGHT);
          break;
        case 'Enter':
          e.preventDefault();
          handleEnter();
          break;
        case 'Escape':
          e.preventDefault();
          handleEscape();
          break;
      }
    });
  }

  function handleDirection(dir) {
    if (state !== STATE_PLAY) return;

    // Prevent reversing into self
    if (dir.x + direction.x === 0 && dir.y + direction.y === 0) return;

    nextDirection = dir;
  }

  function handleEnter() {
    if (state === STATE_START || state === STATE_DEAD) {
      // Start or restart
      resetGame();
      state = STATE_PLAY;
      overlay.classList.add('hidden');
      pauseIndicator.classList.add('hidden');

      // Reset overlay styles for next use
      overlayTitle.style.color = '';
      overlayTitle.style.textShadow = '';
    } else if (state === STATE_PAUSE) {
      // Unpause
      state = STATE_PLAY;
      pauseIndicator.classList.add('hidden');
      lastTick = performance.now(); // reset tick timer so no big jump
    }
  }

  function handleEscape() {
    if (state === STATE_PLAY) {
      state = STATE_PAUSE;
      pauseIndicator.classList.remove('hidden');
    } else if (state === STATE_PAUSE) {
      state = STATE_PLAY;
      pauseIndicator.classList.add('hidden');
      lastTick = performance.now();
    }
  }

  // ---- Game Loop ----

  function gameLoop(timestamp) {
    requestAnimationFrame(gameLoop);

    // Tick game logic at fixed interval
    if (state === STATE_PLAY) {
      if (timestamp - lastTick >= tickInterval) {
        tick();
        lastTick = timestamp;
      }
    }

    // Always render (for animations, particles, etc.)
    render(timestamp);
  }

  // ---- Boot ----

  function init() {
    bindInput();

    // Show start screen
    overlayTitle.textContent = 'SNAKE HUD';
    overlayTitle.style.color = '#00ff88';
    overlayTitle.style.textShadow = '0 0 30px rgba(0, 255, 136, 0.5), 0 0 60px rgba(0, 255, 136, 0.2)';

    var startSub = 'Press Enter to start';
    if (highScore > 0) startSub = 'Best: ' + highScore + '\n' + startSub;
    overlaySub.textContent = startSub;
    overlaySub.style.whiteSpace = 'pre-line';

    overlay.classList.remove('hidden');

    // Start render loop
    lastTick = performance.now();
    requestAnimationFrame(gameLoop);

    console.log('[Snake HUD] Initialized. Grid: ' + GRID_COUNT + 'x' + GRID_COUNT);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
