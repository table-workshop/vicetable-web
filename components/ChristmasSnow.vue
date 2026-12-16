<template>
  <canvas ref="canvas" class="xmas-snow" aria-hidden="true" />
</template>

<script setup lang="ts">
/**
 * 圣诞雪景：单 canvas、无图片依赖，底层缓慢飘落。
 * 雪花固定在页面内容之后，不拦截点击，不遮挡文字。
 */
type Flake = {
  x: number;
  y: number;
  depth: number;
  radius: number;
  speed: number;
  drift: number;
  phase: number;
  sway: number;
  alpha: number;
  big: boolean;
};

const canvas = ref<HTMLCanvasElement | null>(null);
let ctx: CanvasRenderingContext2D | null = null;
let flakes: Flake[] = [];
let width = 0;
let height = 0;
let color = '114 159 198';
let raf = 0;
let last = 0;
let resizeRaf = 0;
let reduceMotion = false;
let themeObserver: MutationObserver | null = null;
let mediaQuery: MediaQueryList | null = null;

function random(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function readPalette() {
  if (typeof document === 'undefined') return;
  const value = getComputedStyle(document.documentElement).getPropertyValue('--xmas-flake-rgb').trim();
  color = value || '114 159 198';
}

function buildFlakes() {
  const count = reduceMotion ? 18 : width < 600 ? 26 : width < 1000 ? 38 : 56;
  flakes = Array.from({ length: count }, (_, index) => {
    const depth = random(0.35, 1);
    const big = index % 9 === 0;
    return {
      x: random(0, Math.max(width, 1)),
      y: random(0, Math.max(height, 1)),
      depth,
      radius: big ? random(2.6, 4.2) : random(0.9, 2.5) * (0.75 + depth * 0.55),
      speed: big ? random(12, 24) : random(18, 46) * depth,
      drift: random(-10, 7),
      phase: random(0, Math.PI * 2),
      sway: random(8, 28) * depth,
      alpha: random(0.34, 0.86) * (0.65 + depth * 0.35),
      big
    };
  });
}

function paint() {
  if (!ctx) return;
  ctx.clearRect(0, 0, width, height);
  const rgb = color.split(/\s+/).join(', ');
  ctx.fillStyle = `rgb(${rgb})`;
  ctx.strokeStyle = `rgb(${rgb})`;

  for (const flake of flakes) {
    ctx.globalAlpha = Math.max(0, Math.min(1, flake.alpha));
    if (flake.big) {
      ctx.lineWidth = Math.max(0.8, flake.radius * 0.32);
      ctx.beginPath();
      for (let arm = 0; arm < 3; arm += 1) {
        const angle = (Math.PI / 3) * arm;
        const dx = Math.cos(angle) * flake.radius;
        const dy = Math.sin(angle) * flake.radius;
        ctx.moveTo(flake.x - dx, flake.y - dy);
        ctx.lineTo(flake.x + dx, flake.y + dy);
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(flake.x, flake.y, flake.radius * 0.34, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function tick(now: number) {
  if (!ctx) return;
  const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
  last = now;
  if (!reduceMotion) {
    for (const flake of flakes) {
      flake.y += flake.speed * dt;
      flake.x += (flake.drift + Math.sin(now * 0.00042 + flake.phase) * flake.sway) * dt;
      if (flake.y > height + 14) {
        flake.y = -14;
        flake.x = random(0, width);
      }
      if (flake.x < -16) flake.x = width + 16;
      else if (flake.x > width + 16) flake.x = -16;
    }
  }
  paint();
  if (!reduceMotion && !document.hidden) raf = requestAnimationFrame(tick);
}

function start() {
  cancelAnimationFrame(raf);
  last = 0;
  paint();
  if (!reduceMotion && !document.hidden) raf = requestAnimationFrame(tick);
}

function resize() {
  const el = canvas.value;
  if (!el) return;
  width = window.innerWidth;
  height = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  el.width = Math.max(1, Math.round(width * dpr));
  el.height = Math.max(1, Math.round(height * dpr));
  ctx = el.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  readPalette();
  buildFlakes();
  start();
}

function scheduleResize() {
  cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(resize);
}

function handleVisibility() {
  if (document.hidden) {
    cancelAnimationFrame(raf);
    return;
  }
  if (!reduceMotion) start();
}

function handleMotionPreference() {
  reduceMotion = Boolean(mediaQuery?.matches);
  buildFlakes();
  start();
}

onMounted(() => {
  if (!canvas.value) return;
  mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  reduceMotion = mediaQuery.matches;
  mediaQuery.addEventListener('change', handleMotionPreference);
  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('resize', scheduleResize, { passive: true });
  themeObserver = new MutationObserver(() => {
    readPalette();
    if (reduceMotion) paint();
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  resize();
});

onBeforeUnmount(() => {
  cancelAnimationFrame(raf);
  cancelAnimationFrame(resizeRaf);
  window.removeEventListener('resize', scheduleResize);
  document.removeEventListener('visibilitychange', handleVisibility);
  mediaQuery?.removeEventListener('change', handleMotionPreference);
  themeObserver?.disconnect();
  themeObserver = null;
  mediaQuery = null;
  ctx = null;
  flakes = [];
});
</script>
