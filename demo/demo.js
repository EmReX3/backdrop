/* Backdrop demo page: live stage, control panel, dock, gallery, languages. */
import { createBackdrop, effectNames, getEffectInfo } from "../backdrop/backdrop.js";
import { languages, texts } from "./i18n.js";

const $ = (s, root = document) => root.querySelector(s);
const stage = $("#stage");
const panel = $("#panel");
const panelToggle = $("#panel-toggle");
const speed = $("#speed");
const intensity = $("#intensity");
const interactive = $("#interactive");
const codeOut = $("#code-out code");
const copyLabel = $("#copy-label");
const announce = $("#announce");

/* ---------- language ---------- */
function detectLang() {
  const saved = localStorage.getItem("backdrop-lang");
  if (languages.includes(saved)) return saved;
  const nav = (navigator.language || "en").toLowerCase().slice(0, 2);
  if (["bs", "hr", "sr", "sh"].includes(nav)) return "bs";
  if (nav === "de") return "de";
  return "en";
}
let lang = detectLang();
const t = (key) => texts[lang][key] ?? texts.en[key] ?? key;

function applyLang() {
  document.documentElement.lang = lang;
  document.title = t("meta.title");
  $('meta[name="description"]').setAttribute("content", t("meta.description"));
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
  document.querySelectorAll("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
  buildGallery();
  renderPanel();
  renderDock();
}
document.querySelectorAll("[data-lang]").forEach((b) => b.addEventListener("click", () => {
  lang = b.dataset.lang;
  localStorage.setItem("backdrop-lang", lang);
  applyLang();
}));

/* ---------- state: every effect remembers its own tweaks ---------- */
const state = new Map();
function optionsOf(name) {
  if (!state.has(name)) {
    const d = getEffectInfo(name).defaults;
    state.set(name, { colors: d.colors, background: d.background, speed: d.speed, intensity: d.intensity, interactive: true });
  }
  return state.get(name);
}

const params = new URLSearchParams(location.search);
let current = effectNames.includes(params.get("effect")) ? params.get("effect") : effectNames[0];
let bg = null;

function mount(name) {
  current = name;
  const info = getEffectInfo(name);
  bg = createBackdrop(stage, name, optionsOf(name));
  document.body.dataset.tone = info.tone;
  $('meta[name="theme-color"]').setAttribute("content", optionsOf(name).background);
  $("#fallback-note").hidden = !bg.fallback;
  const url = new URL(location.href);
  url.searchParams.set("effect", name);
  history.replaceState(null, "", url);
  renderPanel();
  renderDock();
}

function update(patch) {
  Object.assign(optionsOf(current), patch);
  bg.set(patch);
  if (patch.background) $('meta[name="theme-color"]').setAttribute("content", patch.background);
  renderCode();
  renderDock();
}

/* ---------- panel ---------- */
function swatch(value, label, onInput) {
  const wrap = document.createElement("label");
  wrap.className = "swatch";
  wrap.innerHTML = `<input type="color"><span class="swatch-chip" aria-hidden="true"></span><span class="swatch-hex"></span>`;
  const input = wrap.querySelector("input");
  const chip = wrap.querySelector(".swatch-chip");
  const hex = wrap.querySelector(".swatch-hex");
  input.value = value.toLowerCase();
  input.setAttribute("aria-label", label);
  chip.style.background = value;
  hex.textContent = value.toUpperCase();
  input.addEventListener("input", () => {
    chip.style.background = input.value;
    hex.textContent = input.value.toUpperCase();
    onInput(input.value.toUpperCase());
  });
  return wrap;
}

function renderPanel() {
  const info = getEffectInfo(current);
  const o = optionsOf(current);
  $("#panel-name").textContent = info.label;
  $("#panel-group").textContent = t(`group.${info.group}`);
  $("#panel-desc").textContent = t(`desc.${current}`);

  const sw = $("#swatches");
  sw.replaceChildren(...o.colors.map((c, i) => swatch(c, `${t("panel.color")} ${i + 1}`, (v) => {
    const colors = [...optionsOf(current).colors];
    colors[i] = v;
    update({ colors });
  })));
  $("#bg-swatch").replaceChildren(swatch(o.background, t("panel.background"), (v) => update({ background: v })));

  speed.value = o.speed;
  intensity.value = o.intensity;
  interactive.checked = o.interactive;
  outputs();
  renderCode();
}

function outputs() {
  $("#speed-out").textContent = Number(speed.value).toFixed(2);
  $("#intensity-out").textContent = Number(intensity.value).toFixed(2);
}
speed.addEventListener("input", () => { outputs(); update({ speed: Number(speed.value) }); });
intensity.addEventListener("input", () => { outputs(); update({ intensity: Number(intensity.value) }); });
interactive.addEventListener("change", () => update({ interactive: interactive.checked }));

$("#reset").addEventListener("click", () => {
  state.delete(current);
  mount(current);
  announce.textContent = `${getEffectInfo(current).label}: ${t("panel.reset")}`;
});

/* ---------- code snippets ---------- */
let mode = "html";
const fmt = (n) => String(Number(n.toFixed(2)));

function snippet() {
  const o = optionsOf(current);
  const d = getEffectInfo(current).defaults;
  if (mode === "html") {
    const lines = [
      `<section data-backdrop="${current}"`,
      `         data-colors="${o.colors.join(", ")}"`,
      `         data-background="${o.background}"`
    ];
    if (o.speed !== d.speed) lines.push(`         data-speed="${fmt(o.speed)}"`);
    if (o.intensity !== d.intensity) lines.push(`         data-intensity="${fmt(o.intensity)}"`);
    if (!o.interactive) lines.push(`         data-interactive="false"`);
    lines[lines.length - 1] += ">";
    return [...lines, "  <!-- your content -->", "</section>", "", '<script type="module" src="backdrop/auto.js"></script>'].join("\n");
  }
  const opts = [
    `  colors: [${o.colors.map((c) => `"${c}"`).join(", ")}]`,
    `  background: "${o.background}"`
  ];
  if (o.speed !== d.speed) opts.push(`  speed: ${fmt(o.speed)}`);
  if (o.intensity !== d.intensity) opts.push(`  intensity: ${fmt(o.intensity)}`);
  if (!o.interactive) opts.push("  interactive: false");
  return [
    `import { ${current} } from "./backdrop/backdrop.js";`,
    "",
    `${current}(document.querySelector("#hero"), {`,
    opts.join(",\n"),
    "});"
  ].join("\n");
}

function renderCode() { codeOut.textContent = snippet(); }

document.querySelectorAll(".code-tabs [role=tab]").forEach((tab) => {
  tab.addEventListener("click", () => {
    mode = tab.dataset.mode;
    document.querySelectorAll(".code-tabs [role=tab]").forEach((x) => x.setAttribute("aria-selected", String(x === tab)));
    renderCode();
  });
});

let copyTimer = 0;
$("#copy").addEventListener("click", async () => {
  let ok = true;
  try {
    await navigator.clipboard.writeText(snippet());
  } catch (e) {
    ok = false;
    const range = document.createRange();
    range.selectNodeContents(codeOut);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
  }
  copyLabel.textContent = t(ok ? "panel.copied" : "panel.copyFailed");
  announce.textContent = copyLabel.textContent;
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { copyLabel.textContent = t("panel.copy"); }, 1800);
});

/* ---------- show / hide the panel ---------- */
const narrow = matchMedia("(max-width: 820px)");
function setPanel(open) {
  panel.dataset.open = String(open);
  panelToggle.setAttribute("aria-expanded", String(open));
  panelToggle.hidden = open && !narrow.matches;
}
panelToggle.addEventListener("click", () => {
  const open = panel.dataset.open !== "true";
  setPanel(open);
  if (open) $("#panel-close").focus();
});
$("#panel-close").addEventListener("click", () => { setPanel(false); panelToggle.focus(); });
narrow.addEventListener("change", () => setPanel(!narrow.matches));
setPanel(!narrow.matches);

/* ---------- dock ---------- */
function chipStyle(name) {
  const o = optionsOf(name);
  const [a, b = a, c = b] = o.colors;
  return `background: radial-gradient(circle at 30% 30%, ${a}, transparent 70%), radial-gradient(circle at 75% 70%, ${b}, transparent 65%), radial-gradient(circle at 70% 20%, ${c}, transparent 60%), ${o.background}`;
}

function renderDock() {
  const list = $("#dock");
  list.replaceChildren(...effectNames.map((name, i) => {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.className = "dock-item";
    if (name === current) b.setAttribute("aria-current", "true");
    b.innerHTML = `<span class="dock-chip" style="${chipStyle(name)}"></span><span class="dock-name"></span>`;
    b.querySelector(".dock-name").textContent = getEffectInfo(name).label;
    b.addEventListener("click", () => { if (name !== current) mount(name); });
    li.append(b);
    return li;
  }));
  const active = list.querySelector("[aria-current]");
  if (active && list.scrollWidth > list.clientWidth) {
    const l = active.offsetLeft - list.clientWidth / 2 + active.offsetWidth / 2;
    list.scrollTo({ left: l, behavior: "smooth" });
  }
}

function step(dir) {
  const i = effectNames.indexOf(current);
  mount(effectNames[(i + dir + effectNames.length) % effectNames.length]);
  $("#dock [aria-current]")?.focus({ preventScroll: true });
}
document.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  if (e.target.closest("input, textarea, select, [role=tab], pre")) return;
  if (stage.getBoundingClientRect().bottom < innerHeight * 0.4) return;
  e.preventDefault();
  step(e.key === "ArrowRight" ? 1 : -1);
});

/* ---------- gallery ---------- */
function buildGallery() {
  const gallery = $("#gallery");
  gallery.replaceChildren(...effectNames.map((name, i) => {
    const info = getEffectInfo(name);
    const li = document.createElement("li");
    li.className = "card";
    li.innerHTML = `
      <button type="button" class="card-btn">
        <span class="card-media"><img src="assets/thumbs/${name}.webp" alt="" width="640" height="400" loading="lazy" decoding="async"></span>
        <span class="card-meta"><span class="card-num">${String(i + 1).padStart(2, "0")}</span><span class="card-group"></span></span>
        <span class="card-name"></span>
        <span class="card-desc"></span>
        <span class="card-try"></span>
      </button>`;
    li.querySelector(".card-group").textContent = t(`group.${info.group}`);
    li.querySelector(".card-name").textContent = info.label;
    li.querySelector(".card-desc").textContent = t(`desc.${name}`);
    li.querySelector(".card-try").textContent = `${t("effects.try")} →`;
    li.querySelector("button").addEventListener("click", () => {
      mount(name);
      stage.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
    return li;
  }));
}

/* ---------- start ---------- */
applyLang();
mount(current);
