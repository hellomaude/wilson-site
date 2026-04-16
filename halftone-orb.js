// Wilson halftone orb — canvas port of HalftoneDotOrb (WilsonOrbView.swift).
// Concentric rings of dots, traveling sine wave displaces outward so energy
// ripples from center. Dots breathe with a second wave. Counter-rotation per
// ring. Solid filled core. Color morphs smoothly when --orb CSS var changes.
(() => {
  const canvas = document.querySelector(".orb-canvas");
  if (!canvas) return;

  const ctx = canvas.getContext("2d", { alpha: true });
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // --- State ---
  const RING_COUNT = 26;
  const IDLE_LEVEL = 0.35;          // pretend audio: gentle idle pulse
  let phase = 0;
  let target = hexToRgb(getOrbTargetHex());
  let current = { ...target };

  // Detect light mode — dots need to be deeper/darker to pop on cream bg
  function isLight() {
    const t = document.documentElement.getAttribute("data-theme");
    if (t === "light") return true;
    if (t === "dark") return false;
    return window.matchMedia("(prefers-color-scheme: light)").matches;
  }

  // --- Sizing (HiDPI) ---
  let W = 0, H = 0, maxR = 0;
  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    W = rect.width;
    H = rect.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    maxR = Math.min(W, H) / 2;
  };
  resize();
  window.addEventListener("resize", resize);

  // --- Color from CSS vars ---
  // Observer sets --orb-target; we lerp toward it and write --orb each frame.
  function getOrbTargetHex() {
    const v = getComputedStyle(document.documentElement)
      .getPropertyValue("--orb-target").trim();
    return v || "#F97066";
  }
  function hexToRgb(hex) {
    const h = hex.replace("#", "");
    const n = h.length === 3
      ? h.split("").map((c) => c + c).join("")
      : h;
    const i = parseInt(n, 16);
    return { r: (i >> 16) & 255, g: (i >> 8) & 255, b: i & 255 };
  }
  const toHex = (c) =>
    "#" + [c.r, c.g, c.b].map((v) => Math.max(0, Math.min(255, v | 0))
      .toString(16).padStart(2, "0")).join("");

  // Watch --orb-target for changes (scroll observer sets inline style on :root)
  const mo = new MutationObserver(() => { target = hexToRgb(getOrbTargetHex()); });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["style", "data-theme"] });
  let lastHex = getOrbTargetHex();
  setInterval(() => {
    const h = getOrbTargetHex();
    if (h !== lastHex) { lastHex = h; target = hexToRgb(h); }
  }, 200);

  // --- Draw loop ---
  let last = performance.now();
  const draw = (now) => {
    const dt = Math.min(64, now - last) / 1000;
    last = now;

    // Phase advances continuously — ~ 0.6 rad/s feels like a slow breath.
    phase += (reduced ? 0 : 0.9) * dt;

    // Slow color lerp — ~2.5s to reach target. Frame-rate independent.
    // p = 0.12 → (1 - 0.12^dt) per frame, reaches 99% in ~2.2s.
    const k = 1 - Math.pow(0.12, dt);
    current.r += (target.r - current.r) * k;
    current.g += (target.g - current.g) * k;
    current.b += (target.b - current.b) * k;

    // Publish the lerped color back to CSS so every element using var(--orb)
    // transitions in sync with the canvas.
    document.documentElement.style.setProperty("--orb", toHex(current));

    // Idle "audio level" — a slow swell so the orb breathes even in silence.
    const audio = IDLE_LEVEL * (0.55 + 0.45 * Math.sin(phase * 0.6));

    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2);

    // In light mode, darken the dots so they have real presence on the cream
    // background (unchanged brand hue, just pushed ~35% toward black).
    const light = isLight();
    const col = light
      ? { r: current.r * 0.7, g: current.g * 0.7, b: current.b * 0.7 }
      : current;
    const rgb = (a) => `rgba(${col.r|0},${col.g|0},${col.b|0},${a})`;

    // Ripple amplitude in px
    const ripple = (0.02 + audio * 0.10) * maxR;

    for (let ri = 0; ri < RING_COUNT; ri++) {
      const t = ri / (RING_COUNT - 1);            // 0 center → 1 edge
      const baseR = maxR * (0.08 + t * 0.92);

      // Traveling wave outward
      const wave = Math.sin(t * 8.0 - phase * 1.4);
      const radialOffset = wave * ripple * (0.35 + t * 0.9);
      const radius = baseR + radialOffset;

      // Dot count scales with circumference
      const dotCount = Math.max(6, Math.floor(6 + t * 72));

      // Second wave — individual dot breathing
      const dotPulse = 0.5 + 0.5 * Math.sin(t * 6.0 - phase * 2.2);
      const dotSize = (1.2 + t * 1.6) * (0.85 + 0.35 * dotPulse);

      // Edge fade — outermost rings fade to halo
      const edgeFade = t < 0.75 ? 1 : 1 - Math.pow((t - 0.75) / 0.25, 2);
      const ringAlpha = (0.55 + 0.45 * dotPulse) * edgeFade;

      // Counter-rotation per ring
      const rotOffset = phase * 0.02 * (t - 0.5);

      ctx.fillStyle = rgb(ringAlpha);
      for (let i = 0; i < dotCount; i++) {
        const angle = (i / dotCount) * Math.PI * 2 + rotOffset;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        ctx.beginPath();
        ctx.arc(x, y, dotSize, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Soft molten core — use a gradient instead of a solid disk so text
    // on top stays readable. No hard edge in the center.
    const coreR = maxR * (0.09 + audio * 0.05);
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, coreR);
    core.addColorStop(0, rgb(0.55));
    core.addColorStop(0.6, rgb(0.35));
    core.addColorStop(1, rgb(0));
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, coreR, 0, Math.PI * 2);
    ctx.fill();

    // Outer halo falls off gently
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, coreR * 3.5);
    halo.addColorStop(0, rgb(0.22));
    halo.addColorStop(1, rgb(0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, coreR * 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    raf = requestAnimationFrame(draw);
  };

  let raf = requestAnimationFrame(draw);

  // Pause when tab hidden (saves battery)
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(draw);
    }
  });
})();
