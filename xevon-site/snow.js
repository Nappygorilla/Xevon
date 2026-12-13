(() => {
  const canvas = document.querySelector("[data-snow]");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const MIN_PARTICLES = 18;
  const MAX_PARTICLES = 70;
  const AREA_PER_PARTICLE = 22000;
  const MAX_PIXELS = 4_000_000;
  const FRAME_MS = 32;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
  const hex = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(accent);
  const warm = hex
    ? `${parseInt(hex[1], 16)}, ${parseInt(hex[2], 16)}, ${parseInt(hex[3], 16)}`
    : "234, 179, 8";

  const particles = [];
  let width = 0;
  let height = 0;
  let frame = 0;
  let last = 0;
  let refill = 0;

  const makeParticle = () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: 0.5 + Math.random() * 1.5,
    vy: 0.1 + Math.random() * 0.35,
    drift: (Math.random() - 0.5) * 0.12,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.12 + Math.random() * 0.38,
    warm: Math.random() < 0.18
  });

  const fill = () => {
    const count = Math.max(
      MIN_PARTICLES,
      Math.min(MAX_PARTICLES, Math.round((width * height) / AREA_PER_PARTICLE))
    );
    particles.length = 0;
    for (let i = 0; i < count; i += 1) particles.push(makeParticle());
  };

  const draw = (delta = 0) => {
    ctx.clearRect(0, 0, width, height);

    for (const p of particles) {
      if (delta) {
        p.y += p.vy * delta * 0.06;
        p.x += Math.sin(p.phase + p.y * 0.01) * p.drift * delta * 0.06;

        if (p.y > height + 4) {
          p.y = -4;
          p.x = Math.random() * width;
        }
        if (p.x < -4) p.x = width + 4;
        if (p.x > width + 4) p.x = -4;
      }

      const twinkle = 0.75 + Math.sin(p.phase + p.y * 0.02) * 0.25;
      const alpha = p.alpha * twinkle;
      ctx.beginPath();
      ctx.fillStyle = p.warm
        ? `rgba(${warm}, ${alpha * 0.7})`
        : `rgba(255, 255, 255, ${alpha})`;
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const loop = (time) => {
    frame = requestAnimationFrame(loop);
    if (!last) last = time;
    const delta = time - last;
    if (delta < FRAME_MS) return;
    last = time;
    draw(Math.min(delta, 64));
  };

  const start = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    if (reduce.matches) {
      draw(0);
      return;
    }
    frame = requestAnimationFrame(loop);
  };

  const resize = () => {
    const nextWidth = window.innerWidth;
    const nextHeight = window.innerHeight;
    const widthChanged = nextWidth !== width;
    const first = particles.length === 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = Math.min(dpr, Math.sqrt(MAX_PIXELS / Math.max(1, nextWidth * nextHeight)));

    width = nextWidth;
    height = nextHeight;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    if (widthChanged) {
      for (const p of particles) p.x = Math.min(p.x, width - 4);
      clearTimeout(refill);
      if (first) {
        fill();
        draw(0);
      } else {
        refill = setTimeout(() => {
          fill();
          draw(0);
        }, 140);
      }
    } else {
      for (const p of particles) {
        if (p.y > height + 4) p.y = Math.random() * height;
      }
      draw(0);
    }
  };

  resize();
  start();

  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else {
      start();
    }
  });
  reduce.addEventListener?.("change", start);
})();
