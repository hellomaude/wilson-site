// Wilson landing — orb color morph + theme toggle + scroll reveal
(() => {
  const root = document.documentElement;

  // --- Theme toggle (system default, user can override, persists) ---
  const stored = localStorage.getItem("wilson-theme");
  if (stored === "light" || stored === "dark") root.setAttribute("data-theme", stored);

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-theme-toggle]");
    if (!btn) return;
    const prefLight = window.matchMedia("(prefers-color-scheme: light)").matches;
    const current = root.getAttribute("data-theme") || (prefLight ? "light" : "dark");
    const next = current === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    localStorage.setItem("wilson-theme", next);
  });

  // --- Orb color per section ---
  // Sections declare their color via data-orb="coral|green|teal|orange".
  const COLORS = {
    coral:  "#F97066",
    green:  "#86EFAC",
    teal:   "#67E8F9",
    orange: "#FDBA74",
  };

  const setOrb = (name) => {
    const hex = COLORS[name] || COLORS.coral;
    // Set target only — the canvas lerps --orb smoothly toward this.
    root.style.setProperty("--orb-target", hex);
  };

  const sections = Array.from(document.querySelectorAll("[data-orb]"));
  if (sections.length) {
    const obs = new IntersectionObserver((entries) => {
      // pick the entry whose center is closest to the viewport center
      const vh = window.innerHeight;
      let best = null;
      let bestDist = Infinity;
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        const r = en.target.getBoundingClientRect();
        const centerDist = Math.abs((r.top + r.bottom) / 2 - vh / 2);
        if (centerDist < bestDist) { bestDist = centerDist; best = en.target; }
      }
      if (best) setOrb(best.dataset.orb);
    }, { threshold: [0.25, 0.5, 0.75], rootMargin: "-10% 0px -10% 0px" });

    sections.forEach((s) => obs.observe(s));

    // set initial
    setOrb(sections[0].dataset.orb);
  }

  // --- Reveal on scroll ---
  const revealables = document.querySelectorAll(".reveal");
  if (revealables.length) {
    const rObs = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (en.isIntersecting) {
          en.target.classList.add("in");
          rObs.unobserve(en.target);
        }
      }
    }, { threshold: 0.15 });
    revealables.forEach((el) => rObs.observe(el));
  }

  // --- Subtle orb parallax on pointer (desktop only) ---
  const orb = document.querySelector(".orb");
  if (orb && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    let rafId = 0, tx = 0, ty = 0, cx = 0, cy = 0;
    window.addEventListener("pointermove", (e) => {
      tx = (e.clientX / window.innerWidth  - 0.5) * 30;
      ty = (e.clientY / window.innerHeight - 0.5) * 30;
      if (!rafId) rafId = requestAnimationFrame(tick);
    }, { passive: true });
    const tick = () => {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      orb.style.setProperty("--px", cx.toFixed(2) + "px");
      orb.style.setProperty("--py", cy.toFixed(2) + "px");
      orb.style.translate = `${cx}px ${cy}px`;
      if (Math.abs(tx - cx) + Math.abs(ty - cy) > 0.2) rafId = requestAnimationFrame(tick);
      else rafId = 0;
    };
  }
})();
