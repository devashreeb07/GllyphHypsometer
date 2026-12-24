(() => {
  "use strict";

  // ---------------------------------------------------------------------------
  // Screen & Configuration
  // ---------------------------------------------------------------------------
  const CONFIG = {
    WIDTH: 960,
    HEIGHT: 600,
    HORIZON_Y: 315,
    MAX_DT: 0.05,
    DUST_COUNT: 42,
    PLAYER_BOUNDS: {
      minX: 132,
      maxX: 828,
      minY: 334,
      maxY: 558,
    },
  };

  const LEVEL_START_POSITIONS = {
    1: { x: 480, y: 505 },
    2: { x: 250, y: 515 },
    3: { x: 710, y: 515 },
  };

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // Crisp rendering with devicePixelRatio while keeping logical 960x600 space.
  function configureCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = CONFIG.WIDTH * dpr;
    canvas.height = CONFIG.HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ---------------------------------------------------------------------------
  // Game Variables & State
  // ---------------------------------------------------------------------------
  // ---------------------------------------------------------------------------
  // Game States & Variables
  // ---------------------------------------------------------------------------
  const GAME_STATES = Object.freeze({
    MAIN_MENU: "MAIN_MENU",
    INSTRUCTIONS: "INSTRUCTIONS",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    LEVEL_COMPLETED: "LEVEL_COMPLETED",
    GAME_OVER: "GAME_OVER",
    VICTORY: "VICTORY",
    EXIT: "EXIT",
  });

  const gameState = {
    mode: GAME_STATES.MAIN_MENU,
    running: true,
    elapsedTime: 0,
    frameCount: 0,
    lastTimestamp: 0,
    dt: 0,
    level: 1,
    maxLevel: 3,
    score: 0,
    altitude: 0,
    camera: { x: 0, y: 0 },
    player: {
      x: 480,
      y: 505,
      radius: 16,
      speed: 215,
      facing: 1,
      isMoving: false,
      animTime: 0,
      stride: 0,
    },
    keys: new Set(),
    dustMotes: [],
    monoliths: [],
  };

  function resetPlayerToStart() {
    const start = LEVEL_START_POSITIONS[gameState.level] || LEVEL_START_POSITIONS[1];
    gameState.player.x = start.x;
    gameState.player.y = start.y;
    gameState.player.facing = 1;
    gameState.player.isMoving = false;
    gameState.player.animTime = 0;
    gameState.player.stride = 0;
    gameState.keys.clear();
  }

  // ---------------------------------------------------------------------------
  // Screen & State Management
  // ---------------------------------------------------------------------------
  const ui = {
    mainMenu: document.getElementById("mainMenu"),
    howToPlayOverlay: document.getElementById("howToPlayOverlay"),
    exitOverlay: document.getElementById("exitOverlay"),
    pausedOverlay: document.getElementById("pausedOverlay"),
    levelCompletedOverlay: document.getElementById("levelCompletedOverlay"),
    gameOverOverlay: document.getElementById("gameOverOverlay"),
    victoryOverlay: document.getElementById("victoryOverlay"),
    inGameHud: document.getElementById("inGameHud"),
    hudLevel: document.getElementById("hudLevel"),
    phaseBadge: document.getElementById("phaseBadge"),
    statusText: document.getElementById("statusText"),
    levelCompleteSummary: document.getElementById("levelCompleteSummary"),
    gameOverSummary: document.getElementById("gameOverSummary"),
    victorySummary: document.getElementById("victorySummary"),
    startBtn: document.getElementById("startBtn"),
    howToPlayBtn: document.getElementById("howToPlayBtn"),
    exitBtn: document.getElementById("exitBtn"),
    backFromHowToBtn: document.getElementById("backFromHowToBtn"),
    playFromHowToBtn: document.getElementById("playFromHowToBtn"),
    returnFromExitBtn: document.getElementById("returnFromExitBtn"),
    pauseBtn: document.getElementById("pauseBtn"),
    menuReturnBtn: document.getElementById("menuReturnBtn"),
    resumeBtn: document.getElementById("resumeBtn"),
    restartFromPauseBtn: document.getElementById("restartFromPauseBtn"),
    menuFromPauseBtn: document.getElementById("menuFromPauseBtn"),
    nextLevelBtn: document.getElementById("nextLevelBtn"),
    menuFromCompleteBtn: document.getElementById("menuFromCompleteBtn"),
    retryBtn: document.getElementById("retryBtn"),
    menuFromGameOverBtn: document.getElementById("menuFromGameOverBtn"),
    playAgainBtn: document.getElementById("playAgainBtn"),
    menuFromVictoryBtn: document.getElementById("menuFromVictoryBtn"),
  };

  function hideAllScreens() {
    ui.mainMenu.classList.add("hidden");
    ui.howToPlayOverlay.classList.add("hidden");
    ui.exitOverlay.classList.add("hidden");
    ui.pausedOverlay.classList.add("hidden");
    ui.levelCompletedOverlay.classList.add("hidden");
    ui.gameOverOverlay.classList.add("hidden");
    ui.victoryOverlay.classList.add("hidden");
    ui.inGameHud.classList.add("hidden");
  }

  function transitionTo(nextState) {
    gameState.mode = nextState;
    hideAllScreens();

    switch (nextState) {
      case GAME_STATES.MAIN_MENU:
        ui.mainMenu.classList.remove("hidden");
        ui.phaseBadge.textContent = "Phase 4 · Main Menu";
        ui.statusText.textContent = "Main menu active • Select an option to continue";
        break;
      case GAME_STATES.INSTRUCTIONS:
        ui.howToPlayOverlay.classList.remove("hidden");
        ui.phaseBadge.textContent = "Phase 4 · Instructions";
        ui.statusText.textContent = "Viewing instructions • Back to Menu or Play";
        break;
      case GAME_STATES.PLAYING:
        ui.inGameHud.classList.remove("hidden");
        ui.hudLevel.textContent = `Level ${gameState.level}`;
        ui.phaseBadge.textContent = `Playing · Level ${gameState.level}`;
        ui.statusText.textContent = "Game active • Press Esc or P to pause";
        break;
      case GAME_STATES.PAUSED:
        ui.pausedOverlay.classList.remove("hidden");
        ui.phaseBadge.textContent = "Paused";
        ui.statusText.textContent = "Simulation paused • Resume or return to menu";
        break;
      case GAME_STATES.LEVEL_COMPLETED:
        ui.levelCompletedOverlay.classList.remove("hidden");
        ui.levelCompleteSummary.textContent = `Level ${gameState.level} surveyed successfully. Proceed to Level ${gameState.level + 1}.`;
        ui.phaseBadge.textContent = "Level Completed";
        ui.statusText.textContent = `Level ${gameState.level} complete`;
        break;
      case GAME_STATES.GAME_OVER:
        ui.gameOverOverlay.classList.remove("hidden");
        ui.gameOverSummary.textContent = `Survey failed on Level ${gameState.level}. Score: ${gameState.score}.`;
        ui.phaseBadge.textContent = "Game Over";
        ui.statusText.textContent = "Game Over • Try Again or return to menu";
        break;
      case GAME_STATES.VICTORY:
        ui.victoryOverlay.classList.remove("hidden");
        ui.victorySummary.textContent = `All ${gameState.maxLevel} monolith tiers aligned! Final Score: ${gameState.score}.`;
        ui.phaseBadge.textContent = "Victory";
        ui.statusText.textContent = "Victory • All levels completed";
        break;
      case GAME_STATES.EXIT:
        ui.exitOverlay.classList.remove("hidden");
        ui.phaseBadge.textContent = "Session Ended";
        ui.statusText.textContent = "Exited Monolith Court";
        break;
      default:
        ui.mainMenu.classList.remove("hidden");
        gameState.mode = GAME_STATES.MAIN_MENU;
        break;
    }
  }

  function startNewGame() {
    gameState.level = 1;
    gameState.score = 0;
    gameState.altitude = 0;
    resetPlayerToStart();
    transitionTo(GAME_STATES.PLAYING);
  }

  function bindInputEvents() {
    const movementKeys = new Set([
      "w", "a", "s", "d",
      "W", "A", "S", "D",
      "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
    ]);

    window.addEventListener("keydown", (event) => {
      if (movementKeys.has(event.key)) {
        if (event.key.startsWith("Arrow")) event.preventDefault();
        gameState.keys.add(event.key.toLowerCase());
      }
    });

    window.addEventListener("keyup", (event) => {
      if (movementKeys.has(event.key)) {
        gameState.keys.delete(event.key.toLowerCase());
      }
    });

    window.addEventListener("blur", () => {
      gameState.keys.clear();
    });
  }

  function bindMenuEvents() {
    ui.startBtn.addEventListener("click", startNewGame);
    ui.howToPlayBtn.addEventListener("click", () => transitionTo(GAME_STATES.INSTRUCTIONS));
    ui.exitBtn.addEventListener("click", () => transitionTo(GAME_STATES.EXIT));

    ui.backFromHowToBtn.addEventListener("click", () => transitionTo(GAME_STATES.MAIN_MENU));
    ui.playFromHowToBtn.addEventListener("click", startNewGame);
    ui.returnFromExitBtn.addEventListener("click", () => transitionTo(GAME_STATES.MAIN_MENU));

    ui.pauseBtn.addEventListener("click", () => transitionTo(GAME_STATES.PAUSED));
    ui.menuReturnBtn.addEventListener("click", () => transitionTo(GAME_STATES.MAIN_MENU));

    ui.resumeBtn.addEventListener("click", () => transitionTo(GAME_STATES.PLAYING));
    ui.restartFromPauseBtn.addEventListener("click", () => {
      resetPlayerToStart();
      transitionTo(GAME_STATES.PLAYING);
    });
    ui.menuFromPauseBtn.addEventListener("click", () => transitionTo(GAME_STATES.MAIN_MENU));

    ui.nextLevelBtn.addEventListener("click", () => {
      if (gameState.level < gameState.maxLevel) {
        gameState.level += 1;
        resetPlayerToStart();
        transitionTo(GAME_STATES.PLAYING);
      } else {
        transitionTo(GAME_STATES.VICTORY);
      }
    });
    ui.menuFromCompleteBtn.addEventListener("click", () => transitionTo(GAME_STATES.MAIN_MENU));

    ui.retryBtn.addEventListener("click", () => {
      resetPlayerToStart();
      transitionTo(GAME_STATES.PLAYING);
    });
    ui.menuFromGameOverBtn.addEventListener("click", () => transitionTo(GAME_STATES.MAIN_MENU));

    ui.playAgainBtn.addEventListener("click", startNewGame);
    ui.menuFromVictoryBtn.addEventListener("click", () => transitionTo(GAME_STATES.MAIN_MENU));

    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape" || event.key === "p" || event.key === "P") {
        if (gameState.mode === GAME_STATES.PLAYING) {
          transitionTo(GAME_STATES.PAUSED);
        } else if (gameState.mode === GAME_STATES.PAUSED) {
          transitionTo(GAME_STATES.PLAYING);
        } else if (event.key === "Escape" && gameState.mode === GAME_STATES.INSTRUCTIONS) {
          transitionTo(GAME_STATES.MAIN_MENU);
        }
      }
    });
  }

  function initDustMotes() {
    gameState.dustMotes = Array.from({ length: CONFIG.DUST_COUNT }, (_, i) => {
      const seed = (i * 9301 + 49297) % 233280;
      const r1 = seed / 233280;
      const r2 = ((seed * 7 + 131) % 233280) / 233280;
      const r3 = ((seed * 13 + 733) % 233280) / 233280;
      return {
        x: r1 * CONFIG.WIDTH,
        y: 80 + r2 * (CONFIG.HEIGHT - 120),
        radius: 0.9 + r3 * 2.1,
        speedX: 8 + r3 * 18,
        speedY: -2 + r1 * 5,
        alpha: 0.14 + r2 * 0.34,
        phase: r1 * Math.PI * 2,
      };
    });
  }

  function initMonoliths() {
    // Symmetric flanking sandstone monolith pillars defining the court.
    gameState.monoliths = [
      // Back outer pair
      { x: 165, y: 155, w: 68, h: 175, shade: 0.72, glyphCount: 3, glowOffset: 0.2 },
      { x: 727, y: 155, w: 68, h: 175, shade: 0.72, glyphCount: 3, glowOffset: 1.4 },
      // Mid pair
      { x: 88, y: 120, w: 86, h: 255, shade: 0.85, glyphCount: 4, glowOffset: 2.1 },
      { x: 786, y: 120, w: 86, h: 255, shade: 0.85, glyphCount: 4, glowOffset: 3.3 },
      // Front monumental pair
      { x: 18, y: 80, w: 102, h: 355, shade: 1.0, glyphCount: 5, glowOffset: 4.5 },
      { x: 840, y: 80, w: 102, h: 355, shade: 1.0, glyphCount: 5, glowOffset: 5.2 },
    ];
  }

  function initGame() {
    configureCanvas();
    initDustMotes();
    initMonoliths();
    bindMenuEvents();
    bindInputEvents();
    resetPlayerToStart();
    transitionTo(GAME_STATES.MAIN_MENU);
    gameState.elapsedTime = 0;
    gameState.frameCount = 0;
    gameState.lastTimestamp = performance.now();
  }

  // ---------------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------------
  function updatePlayer(dt) {
    const p = gameState.player;
    p.animTime += dt;

    if (gameState.mode !== GAME_STATES.PLAYING) {
      p.isMoving = false;
      return;
    }

    let dx = 0;
    let dy = 0;

    if (gameState.keys.has("a") || gameState.keys.has("arrowleft")) dx -= 1;
    if (gameState.keys.has("d") || gameState.keys.has("arrowright")) dx += 1;
    if (gameState.keys.has("w") || gameState.keys.has("arrowup")) dy -= 1;
    if (gameState.keys.has("s") || gameState.keys.has("arrowdown")) dy += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;

      p.x += dx * p.speed * dt;
      p.y += dy * p.speed * dt;
      p.isMoving = true;
      p.stride += dt * 11;

      if (dx > 0.05) p.facing = 1;
      else if (dx < -0.05) p.facing = -1;
    } else {
      p.isMoving = false;
      p.stride = 0;
    }

    // Keep player inside the walkable sandstone court boundaries.
    const b = CONFIG.PLAYER_BOUNDS;
    p.x = Math.max(b.minX, Math.min(b.maxX, p.x));
    p.y = Math.max(b.minY, Math.min(b.maxY, p.y));
  }

  function update(dt) {
    gameState.dt = dt;
    gameState.frameCount += 1;
    if (gameState.mode === GAME_STATES.PAUSED) return;
    gameState.elapsedTime += dt;

    updatePlayer(dt);

    for (const mote of gameState.dustMotes) {
      mote.x += mote.speedX * dt;
      mote.y += (mote.speedY + Math.sin(gameState.elapsedTime * 0.9 + mote.phase) * 4) * dt;

      if (mote.x > CONFIG.WIDTH + 10) mote.x = -10;
      if (mote.y < 60) mote.y = CONFIG.HEIGHT - 40;
      if (mote.y > CONFIG.HEIGHT - 20) mote.y = 70;
    }
  }

  // ---------------------------------------------------------------------------
  // Sandstone Monolith Court Rendering
  // ---------------------------------------------------------------------------
  function drawSkyAndSun() {
    const sky = ctx.createLinearGradient(0, 0, 0, CONFIG.HORIZON_Y);
    sky.addColorStop(0, "#2f3542");
    sky.addColorStop(0.38, "#6f5348");
    sky.addColorStop(0.75, "#c58450");
    sky.addColorStop(1, "#e8be80");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HORIZON_Y + 4);

    // Subtle low desert sun centered behind the court axis.
    const sunX = CONFIG.WIDTH * 0.5;
    const sunY = CONFIG.HORIZON_Y - 58;
    const halo = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 180);
    halo.addColorStop(0, "rgba(255, 240, 200, 0.85)");
    halo.addColorStop(0.22, "rgba(248, 198, 120, 0.42)");
    halo.addColorStop(1, "rgba(248, 198, 120, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 180, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255, 244, 214, 0.9)";
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawDistantMesas() {
    // Far dune/mesa silhouette
    ctx.fillStyle = "#8a5a3d";
    ctx.beginPath();
    ctx.moveTo(0, CONFIG.HORIZON_Y);
    ctx.lineTo(0, 272);
    ctx.lineTo(130, 250);
    ctx.lineTo(240, 266);
    ctx.lineTo(350, 240);
    ctx.lineTo(425, 262);
    ctx.lineTo(540, 262);
    ctx.lineTo(625, 238);
    ctx.lineTo(750, 264);
    ctx.lineTo(860, 246);
    ctx.lineTo(CONFIG.WIDTH, 268);
    ctx.lineTo(CONFIG.WIDTH, CONFIG.HORIZON_Y);
    ctx.closePath();
    ctx.fill();

    // Central distant altar monolith on the horizon
    const ax = CONFIG.WIDTH * 0.5 - 32;
    const ay = 196;
    const grad = ctx.createLinearGradient(ax, ay, ax, CONFIG.HORIZON_Y);
    grad.addColorStop(0, "#754c35");
    grad.addColorStop(1, "#a66d46");
    ctx.fillStyle = grad;
    ctx.fillRect(ax, ay, 64, CONFIG.HORIZON_Y - ay);

    // Subtle crown bevel
    ctx.fillStyle = "#c9905c";
    ctx.beginPath();
    ctx.moveTo(ax - 4, ay);
    ctx.lineTo(ax + 32, ay - 16);
    ctx.lineTo(ax + 68, ay);
    ctx.closePath();
    ctx.fill();
  }

  function drawCourtFloor() {
    const floorGrad = ctx.createLinearGradient(0, CONFIG.HORIZON_Y, 0, CONFIG.HEIGHT);
    floorGrad.addColorStop(0, "#c99762");
    floorGrad.addColorStop(0.35, "#b37f4e");
    floorGrad.addColorStop(1, "#6c482c");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, CONFIG.HORIZON_Y, CONFIG.WIDTH, CONFIG.HEIGHT - CONFIG.HORIZON_Y);

    // Perspective stone tile grid
    ctx.save();
    ctx.strokeStyle = "rgba(62, 37, 19, 0.36)";
    ctx.lineWidth = 1.25;

    const vanishX = CONFIG.WIDTH * 0.5;
    const vanishY = CONFIG.HORIZON_Y - 12;

    for (let i = -8; i <= 8; i += 1) {
      ctx.beginPath();
      ctx.moveTo(vanishX + i * 28, CONFIG.HORIZON_Y);
      ctx.lineTo(vanishX + i * 115, CONFIG.HEIGHT);
      ctx.stroke();
    }

    const rowSteps = [12, 28, 50, 78, 114, 158, 210, 268];
    for (const dy of rowSteps) {
      const y = CONFIG.HORIZON_Y + dy;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CONFIG.WIDTH, y);
      ctx.stroke();
    }
    ctx.restore();

    // Central carved sandstone hypsometer medallion
    const cx = CONFIG.WIDTH * 0.5;
    const cy = 442;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 0.36);

    ctx.strokeStyle = "rgba(248, 214, 156, 0.5)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 170, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(74, 44, 22, 0.55)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 148, 0, Math.PI * 2);
    ctx.stroke();

    const pulse = 0.25 + 0.18 * Math.sin(gameState.elapsedTime * 1.4);
    ctx.strokeStyle = `rgba(242, 180, 90, ${pulse.toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 112, 0, Math.PI * 2);
    ctx.stroke();

    // Cardinal ticks on the court medallion
    ctx.strokeStyle = "rgba(248, 214, 156, 0.45)";
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 112, Math.sin(a) * 112);
      ctx.lineTo(Math.cos(a) * 170, Math.sin(a) * 170);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGlyph(cx, cy, size, variant, alpha) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = `rgba(248, 198, 110, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";

    ctx.beginPath();
    if (variant === 0) {
      // Diamond + vertical bar
      ctx.moveTo(0, -size);
      ctx.lineTo(size * 0.65, 0);
      ctx.lineTo(0, size);
      ctx.lineTo(-size * 0.65, 0);
      ctx.closePath();
      ctx.moveTo(0, -size * 0.55);
      ctx.lineTo(0, size * 0.55);
    } else if (variant === 1) {
      // Stepped chevron
      ctx.moveTo(-size * 0.7, size * 0.45);
      ctx.lineTo(0, -size * 0.65);
      ctx.lineTo(size * 0.7, size * 0.45);
      ctx.moveTo(-size * 0.4, size * 0.75);
      ctx.lineTo(size * 0.4, size * 0.75);
    } else {
      // Horizon arc + marker
      ctx.arc(0, size * 0.2, size * 0.6, Math.PI, 0);
      ctx.moveTo(-size * 0.75, size * 0.2);
      ctx.lineTo(size * 0.75, size * 0.2);
      ctx.moveTo(0, -size * 0.75);
      ctx.lineTo(0, size * 0.2);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawMonoliths() {
    const t = gameState.elapsedTime;

    for (const m of gameState.monoliths) {
      const isLeft = m.x < CONFIG.WIDTH * 0.5;
      const baseY = m.y + m.h;

      // Cast shadow onto the sandstone floor
      ctx.save();
      ctx.fillStyle = "rgba(42, 24, 12, 0.34)";
      ctx.beginPath();
      ctx.moveTo(m.x, baseY);
      ctx.lineTo(m.x + m.w, baseY);
      ctx.lineTo(m.x + m.w + (isLeft ? 95 : -95), baseY + 34);
      ctx.lineTo(m.x + (isLeft ? 95 : -95), baseY + 34);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Main monolith body gradient
      const bodyGrad = ctx.createLinearGradient(m.x, m.y, m.x + m.w, m.y);
      const rBase = Math.round(176 * m.shade);
      const gBase = Math.round(126 * m.shade);
      const bBase = Math.round(78 * m.shade);
      const rDark = Math.round(112 * m.shade);
      const gDark = Math.round(74 * m.shade);
      const bDark = Math.round(44 * m.shade);

      if (isLeft) {
        bodyGrad.addColorStop(0, `rgb(${rDark}, ${gDark}, ${bDark})`);
        bodyGrad.addColorStop(0.76, `rgb(${rBase}, ${gBase}, ${bBase})`);
        bodyGrad.addColorStop(1, "#e2b278");
      } else {
        bodyGrad.addColorStop(0, "#e2b278");
        bodyGrad.addColorStop(0.24, `rgb(${rBase}, ${gBase}, ${bBase})`);
        bodyGrad.addColorStop(1, `rgb(${rDark}, ${gDark}, ${bDark})`);
      }

      ctx.fillStyle = bodyGrad;
      ctx.fillRect(m.x, m.y, m.w, m.h);

      // Slanted capstone
      ctx.fillStyle = `rgb(${Math.round(198 * m.shade)}, ${Math.round(148 * m.shade)}, ${Math.round(96 * m.shade)})`;
      ctx.beginPath();
      ctx.moveTo(m.x - 4, m.y);
      ctx.lineTo(m.x + m.w + 4, m.y);
      ctx.lineTo(m.x + m.w - 8, m.y - 16);
      ctx.lineTo(m.x + 8, m.y - 16);
      ctx.closePath();
      ctx.fill();

      // Horizontal sandstone strata lines
      ctx.strokeStyle = "rgba(62, 36, 18, 0.28)";
      ctx.lineWidth = 1.5;
      for (let s = 34; s < m.h; s += 42) {
        ctx.beginPath();
        ctx.moveTo(m.x + 4, m.y + s);
        ctx.lineTo(m.x + m.w - 4, m.y + s);
        ctx.stroke();
      }

      // Carved glowing glyphs running down the monolith face
      const spacing = (m.h - 60) / m.glyphCount;
      for (let g = 0; g < m.glyphCount; g += 1) {
        const pulse = 0.35 + 0.35 * Math.sin(t * 1.8 + m.glowOffset + g * 0.7);
        drawGlyph(
          m.x + m.w * 0.5,
          m.y + 42 + g * spacing,
          Math.min(14, m.w * 0.16),
          (g + Math.floor(m.glowOffset)) % 3,
          pulse
        );
      }
    }
  }

  function drawPlayer() {
    if (
      gameState.mode === GAME_STATES.MAIN_MENU ||
      gameState.mode === GAME_STATES.INSTRUCTIONS ||
      gameState.mode === GAME_STATES.EXIT
    ) {
      return;
    }

    const p = gameState.player;
    const bob = p.isMoving
      ? Math.abs(Math.sin(p.stride)) * 3.8
      : Math.sin(p.animTime * 2.6) * 1.6;
    const legSwing = p.isMoving ? Math.sin(p.stride) * 7 : 0;
    const cloakSway = p.isMoving
      ? Math.sin(p.stride * 0.9) * 3.5
      : Math.sin(p.animTime * 2.2) * 1.5;

    ctx.save();
    ctx.translate(p.x, p.y);

    // Contact shadow on the sandstone floor
    ctx.fillStyle = "rgba(32, 18, 8, 0.42)";
    ctx.beginPath();
    ctx.ellipse(0, 2, 17, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Flip horizontally based on facing direction
    ctx.scale(p.facing, 1);

    // Legs / boots
    ctx.strokeStyle = "#3a2516";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-4, -10 - bob * 0.3);
    ctx.lineTo(-4 - legSwing, -1);
    ctx.moveTo(4, -10 - bob * 0.3);
    ctx.lineTo(4 + legSwing, -1);
    ctx.stroke();

    // Flowing sandstone-teal traveler cloak
    const cloakGrad = ctx.createLinearGradient(-14, -36 - bob, 14, -8 - bob);
    cloakGrad.addColorStop(0, "#2f5d62");
    cloakGrad.addColorStop(1, "#1e3a3e");
    ctx.fillStyle = cloakGrad;
    ctx.beginPath();
    ctx.moveTo(-10, -34 - bob);
    ctx.lineTo(10, -34 - bob);
    ctx.lineTo(14 + cloakSway * 0.4, -8 - bob * 0.4);
    ctx.lineTo(-15 - cloakSway * 0.4, -8 - bob * 0.4);
    ctx.closePath();
    ctx.fill();

    // Warm golden sash trim
    ctx.fillStyle = "#e8b366";
    ctx.fillRect(-10, -24 - bob, 20, 3);

    // Head & wrapped hood
    ctx.fillStyle = "#f0cda0";
    ctx.beginPath();
    ctx.arc(0, -40 - bob, 8.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#c98b52";
    ctx.beginPath();
    ctx.arc(0, -41 - bob, 9.2, Math.PI * 0.92, Math.PI * 2.08);
    ctx.closePath();
    ctx.fill();

    // Conical surveyor sun hat
    ctx.fillStyle = "#d9a96d";
    ctx.beginPath();
    ctx.moveTo(-15, -45 - bob);
    ctx.lineTo(0, -56 - bob);
    ctx.lineTo(15, -45 - bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#6e4625";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Hypsometer staff held forward with glowing amber beacon
    ctx.strokeStyle = "#5c3b20";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(13, -3 - bob * 0.2);
    ctx.lineTo(15, -48 - bob);
    ctx.stroke();

    const glow = 0.6 + 0.35 * Math.sin(p.animTime * 4);
    ctx.fillStyle = `rgba(255, 208, 112, ${glow.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(15, -49 - bob, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fff4d2";
    ctx.beginPath();
    ctx.arc(15, -49 - bob, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawDustMotes() {
    for (const mote of gameState.dustMotes) {
      const twinkle = 0.65 + 0.35 * Math.sin(gameState.elapsedTime * 2 + mote.phase);
      ctx.fillStyle = `rgba(255, 228, 174, ${(mote.alpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, mote.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawVignette() {
    const vig = ctx.createRadialGradient(
      CONFIG.WIDTH * 0.5,
      CONFIG.HEIGHT * 0.48,
      CONFIG.HEIGHT * 0.32,
      CONFIG.WIDTH * 0.5,
      CONFIG.HEIGHT * 0.5,
      CONFIG.WIDTH * 0.68
    );
    vig.addColorStop(0, "rgba(0, 0, 0, 0)");
    vig.addColorStop(1, "rgba(22, 12, 6, 0.48)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  }

  function render() {
    ctx.clearRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    drawSkyAndSun();
    drawDistantMesas();
    drawCourtFloor();
    drawMonoliths();
    drawPlayer();
    drawDustMotes();
    drawVignette();
  }

  // ---------------------------------------------------------------------------
  // Main Loop
  // ---------------------------------------------------------------------------
  function loop(timestamp) {
    if (!gameState.running) return;
    const rawDt = (timestamp - gameState.lastTimestamp) / 1000;
    const dt = Math.min(Math.max(rawDt, 0), CONFIG.MAX_DT);
    gameState.lastTimestamp = timestamp;

    update(dt);
    render();

    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", configureCanvas);

  initGame();
  requestAnimationFrame(loop);
})();
