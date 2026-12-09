/*!
 * Backdrop — living WebGL backgrounds, one line of code.
 * MIT License · https://github.com/EmReX3/backdrop
 *
 *   import { aurora } from "./backdrop/backdrop.js";
 *   const bg = aurora(document.querySelector("#hero"), { colors: ["#4FD1B5", "#2E5BFF"] });
 *   bg.set({ speed: 2 });   // change options live
 *   bg.destroy();           // remove it again
 */
import * as THREE from "./vendor/three.module.min.js";
import { effects } from "./effects/index.js";

const reduceMotionQuery = typeof matchMedia === "function"
  ? matchMedia("(prefers-reduced-motion: reduce)")
  : { matches: false, addEventListener() {} };

/** Names of every effect that ships with Backdrop. */
export const effectNames = Object.keys(effects);

/** Default options and metadata of one effect (a copy, safe to change). */
export function getEffectInfo(name) {
  const e = effects[name];
  if (!e) throw new Error(`[backdrop] Unknown effect "${name}". Available: ${effectNames.join(", ")}`);
  return {
    name,
    label: e.label,
    group: e.group,
    tone: e.tone,
    colorCount: e.defaults.colors.length,
    defaults: { ...e.defaults, colors: [...e.defaults.colors] }
  };
}

function normalize(name, options = {}) {
  const d = effects[name].defaults;
  const colors = Array.isArray(options.colors) && options.colors.length
    ? d.colors.map((c, i) => options.colors[i] || options.colors[options.colors.length - 1] || c)
    : [...d.colors];
  return {
    colors,
    background: options.background || d.background,
    speed: num(options.speed, d.speed),
    intensity: num(options.intensity, d.intensity),
    interactive: options.interactive !== false,
    maxPixelRatio: num(options.maxPixelRatio, 1.75)
  };
}
function num(v, fallback) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : fallback;
}

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch (e) {
    return false;
  }
}

/* A CSS gradient in the effect's colors — shown when WebGL is missing. */
function cssFallback(el, opts) {
  const [a, b = a, c = b] = opts.colors;
  el.style.backgroundColor = opts.background;
  el.style.backgroundImage =
    `radial-gradient(60% 70% at 25% 30%, ${a}aa, transparent 70%),` +
    `radial-gradient(55% 60% at 80% 70%, ${b}99, transparent 70%),` +
    `radial-gradient(40% 50% at 60% 10%, ${c}66, transparent 70%)`;
  el.classList.add("backdrop-fallback");
}

/**
 * Mount a background effect inside an element.
 * @param {HTMLElement} el      the element that gets the background (it keeps its content)
 * @param {string} name         effect name, see `effectNames`
 * @param {object} [options]    { colors, background, speed, intensity, interactive, maxPixelRatio }
 */
export function createBackdrop(el, name, options = {}) {
  if (!el) throw new Error("[backdrop] No element given.");
  if (!effects[name]) getEffectInfo(name); // throws a helpful error
  if (el.__backdrop) el.__backdrop.destroy();

  let opts = normalize(name, options);

  // Content of the element stays on top of the canvas.
  if (getComputedStyle(el).position === "static") el.style.position = "relative";
  el.style.isolation = "isolate";

  if (!webglAvailable()) {
    cssFallback(el, opts);
    const api = { name, el, fallback: true, set(o) { opts = normalize(name, { ...opts, ...o }); cssFallback(el, opts); }, destroy() { el.classList.remove("backdrop-fallback"); delete el.__backdrop; }, options: () => ({ ...opts }) };
    el.__backdrop = api;
    return api;
  }

  const canvas = document.createElement("canvas");
  canvas.className = "backdrop-canvas";
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, {
    position: "absolute", inset: "0", width: "100%", height: "100%",
    zIndex: "-1", pointerEvents: "none", display: "block"
  });
  el.prepend(canvas);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "low-power" });
  } catch (e) {
    canvas.remove();
    cssFallback(el, opts);
    return { name, el, fallback: true, set() {}, destroy() {}, options: () => ({ ...opts }) };
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const effect = effects[name].create({ THREE, renderer, options: opts });
  renderer.setClearColor(new THREE.Color(opts.background), 1);

  /* --- pointer, eased toward the target --- */
  const pointer = new THREE.Vector2(0, 0);
  const target = new THREE.Vector2(0, 0);
  function onPointer(e) {
    if (!opts.interactive) return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    target.set(
      THREE.MathUtils.clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1.5, 1.5),
      THREE.MathUtils.clamp(-(((e.clientY - r.top) / r.height) * 2 - 1), -1.5, 1.5)
    );
  }
  window.addEventListener("pointermove", onPointer, { passive: true });

  /* --- size --- */
  let width = 0, height = 0;
  function resize() {
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    width = w; height = h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.maxPixelRatio));
    renderer.setSize(w, h, false);
    const px = renderer.getPixelRatio();
    effect.resize(w, h, px);
    if (!running) draw(time);
  }

  /* --- loop that sleeps when nobody can see it --- */
  let time = 3.0;            // a pleasant still frame for reduced motion
  let last = 0;
  let raf = 0;
  let running = false;
  let visible = true;
  let destroyed = false;

  function draw(t) {
    pointer.lerp(target, 0.06);
    effect.update(t, pointer);
    renderer.render(effect.scene, effect.camera);
  }
  function frame(now) {
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    time += dt * opts.speed;
    draw(time);
    raf = requestAnimationFrame(frame);
  }
  function play() {
    if (running || destroyed || reduceMotionQuery.matches || !visible || document.hidden) return;
    running = true; last = 0;
    raf = requestAnimationFrame(frame);
  }
  function pause() { running = false; cancelAnimationFrame(raf); }

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    visible ? play() : pause();
  }, { rootMargin: "64px" });
  io.observe(el);
  const ro = new ResizeObserver(resize);
  ro.observe(el);
  const onVisibility = () => (document.hidden ? pause() : play());
  document.addEventListener("visibilitychange", onVisibility);
  const onMotion = () => { if (reduceMotionQuery.matches) { pause(); draw(time); } else play(); };
  reduceMotionQuery.addEventListener("change", onMotion);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); pause(); });
  canvas.addEventListener("webglcontextrestored", () => { resize(); play(); });

  const api = {
    name,
    el,
    fallback: false,
    /** Change options live: { colors, background, speed, intensity, interactive }. */
    set(next = {}) {
      opts = normalize(name, { ...opts, ...next, colors: next.colors || opts.colors });
      renderer.setClearColor(new THREE.Color(opts.background), 1);
      effect.setOptions(opts);
      if (!running) draw(time);
    },
    /** Current options. */
    options: () => ({ ...opts, colors: [...opts.colors] }),
    /** Remove the canvas, listeners and GPU memory. */
    destroy() {
      if (destroyed) return;
      destroyed = true;
      pause();
      io.disconnect(); ro.disconnect();
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
      effect.dispose();
      renderer.dispose();
      canvas.remove();
      delete el.__backdrop;
    }
  };
  el.__backdrop = api;

  resize();
  draw(time);
  play();
  return api;
}

/* One named helper per effect: ink(el, options), aurora(el, options), … */
export const ink = (el, o) => createBackdrop(el, "ink", o);
export const metal = (el, o) => createBackdrop(el, "metal", o);
export const waves = (el, o) => createBackdrop(el, "waves", o);
export const drift = (el, o) => createBackdrop(el, "drift", o);
export const aurora = (el, o) => createBackdrop(el, "aurora", o);
export const mesh = (el, o) => createBackdrop(el, "mesh", o);
export const grid = (el, o) => createBackdrop(el, "grid", o);
export const terrain = (el, o) => createBackdrop(el, "terrain", o);
