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
  const gameState = {
    mode: "menu",
    running: true,
    elapsedTime: 0,
    frameCount: 0,
    lastTimestamp: 0,
    dt: 0,
    score: 0,
    altitude: 0,
    camera: { x: 0, y: 0 },
    dustMotes: [],
    monoliths: [],
  };

  // ---------------------------------------------------------------------------
  // Menu & UI Wiring
  // ---------------------------------------------------------------------------
  const ui = {
    mainMenu: document.getElementById("mainMenu"),
    howToPlayOverlay: document.getElementById("howToPlayOverlay"),
    exitOverlay: document.getElementById("exitOverlay"),
    inGameHud: document.getElementById("inGameHud"),
    phaseBadge: document.getElementById("phaseBadge"),
    statusText: document.getElementById("statusText"),
    startBtn: document.getElementById("startBtn"),
    howToPlayBtn: document.getElementById("howToPlayBtn"),
    exitBtn: document.getElementById("exitBtn"),
    backFromHowToBtn: document.getElementById("backFromHowToBtn"),
    playFromHowToBtn: document.getElementById("playFromHowToBtn"),
    returnFromExitBtn: document.getElementById("returnFromExitBtn"),
    menuReturnBtn: document.getElementById("menuReturnBtn"),
  };

  function setScreen(mode) {
    gameState.mode = mode;

    ui.mainMenu.classList.toggle("hidden", mode !== "menu");
    ui.howToPlayOverlay.classList.toggle("hidden", mode !== "howToPlay");
    ui.exitOverlay.classList.toggle("hidden", mode !== "exit");
    ui.inGameHud.classList.toggle("hidden", mode !== "playing");

    if (mode === "menu") {
      ui.phaseBadge.textContent = "Phase 2 · Main Menu";
      ui.statusText.textContent = "Main menu active • Select an option to continue";
    } else if (mode === "howToPlay") {
      ui.phaseBadge.textContent = "Phase 3 · How to Play";
      ui.statusText.textContent = "Viewing instructions • Back to Menu or Play";
    } else if (mode === "playing") {
      ui.phaseBadge.textContent = "Monolith Court · Active";
      ui.statusText.textContent = "Game active • 960 × 600";
    } else if (mode === "exit") {
      ui.phaseBadge.textContent = "Session Ended";
      ui.statusText.textContent = "Exited Monolith Court";
    }
  }

  function bindMenuEvents() {
    ui.startBtn.addEventListener("click", () => {
      setScreen("playing");
    });

    ui.howToPlayBtn.addEventListener("click", () => {
      setScreen("howToPlay");
    });

    ui.backFromHowToBtn.addEventListener("click", () => {
      setScreen("menu");
    });

    ui.playFromHowToBtn.addEventListener("click", () => {
      setScreen("playing");
    });

    ui.exitBtn.addEventListener("click", () => {
      setScreen("exit");
    });

    ui.returnFromExitBtn.addEventListener("click", () => {
      setScreen("menu");
    });

    ui.menuReturnBtn.addEventListener("click", () => {
      setScreen("menu");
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
    setScreen("menu");
    gameState.elapsedTime = 0;
    gameState.frameCount = 0;
    gameState.lastTimestamp = performance.now();
  }

  // ---------------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------------
  function update(dt) {
    gameState.dt = dt;
    gameState.elapsedTime += dt;
    gameState.frameCount += 1;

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
