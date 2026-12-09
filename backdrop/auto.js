/*!
 * Backdrop — automatic setup from HTML attributes.
 * MIT License · https://github.com/EmReX3/backdrop
 *
 *   <section data-backdrop="aurora"
 *            data-colors="#4FD1B5, #2E5BFF, #B36BFF"
 *            data-background="#050A14"
 *            data-speed="1" data-intensity="1">
 *     …your content…
 *   </section>
 *   <script type="module" src="backdrop/auto.js"></script>
 *
 * Elements added later are picked up too.
 */
import { createBackdrop } from "./backdrop.js";

function optionsFrom(el) {
  const d = el.dataset;
  const o = {};
  if (d.colors) o.colors = d.colors.split(",").map((c) => c.trim()).filter(Boolean);
  if (d.background) o.background = d.background.trim();
  if (d.speed) o.speed = d.speed;
  if (d.intensity) o.intensity = d.intensity;
  if (d.interactive === "false") o.interactive = false;
  return o;
}

function mount(el) {
  if (el.__backdrop) return;
  try {
    createBackdrop(el, el.dataset.backdrop.trim(), optionsFrom(el));
  } catch (e) {
    console.warn(e.message || e);
  }
}

function scan(root = document) {
  root.querySelectorAll("[data-backdrop]").forEach(mount);
}

scan();
new MutationObserver((records) => {
  for (const r of records) {
    r.addedNodes.forEach((n) => {
      if (n.nodeType !== 1) return;
      if (n.matches("[data-backdrop]")) mount(n);
      scan(n);
    });
  }
}).observe(document.documentElement, { childList: true, subtree: true });
