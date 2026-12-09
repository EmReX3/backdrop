# Backdrop

**Eight living WebGL backgrounds for websites. One line of HTML or one function call.**

Animated Three.js backgrounds for heroes, sections and landing pages. Free, MIT licensed, no build step.

**[Live demo and playground →](https://emrex3.github.io/backdrop/)**

![Backdrop demo page with the Aurora effect and the control panel](docs/aurora.jpg)

## The effects

![All eight effects](docs/effects.jpg)

| # | Name | Group | Tone | Description |
|---|------|-------|------|-------------|
| 1 | `aurora` | Gradient | dark | Northern-light curtains over a quiet starfield |
| 2 | `ink` | Liquid | light | A slow drop of ink on paper |
| 3 | `waves` | Particles | dark | A field of dots rolling like the sea, ripples under the cursor |
| 4 | `grid` | Grid | dark | A retro perspective floor running toward a glowing horizon |
| 5 | `mesh` | Gradient | light | Soft color fields that blend and drift |
| 6 | `metal` | Liquid | dark | A blob of liquid chrome catching studio light |
| 7 | `drift` | Particles | dark | Dust and stars rising slowly through the dark |
| 8 | `terrain` | Grid | dark | Wireframe hills flying past, the camera follows the cursor |

Try each one, change its colors and copy the code in the [playground](https://emrex3.github.io/backdrop/).

## Install

Download the repository ([ZIP](https://github.com/EmReX3/backdrop/archive/refs/heads/main.zip)) and copy the **`backdrop/`** folder into your project. That folder is all you need. Three.js is bundled inside it, so nothing loads from a CDN.

Backdrop uses ES modules, so open your page through a web server (any static host, or `npx serve`, `python -m http.server` locally), not straight from `file://`.

## Usage

### 1 · HTML attributes

No JavaScript to write. Add `data-backdrop` to any element and load `auto.js` once.

```html
<section data-backdrop="aurora"
         data-colors="#4FD1B5, #2E5BFF, #B36BFF"
         data-background="#050A14"
         data-speed="1">
  <h1>Your content</h1>
</section>

<script type="module" src="backdrop/auto.js"></script>
```

Elements added to the page later are picked up automatically.

### 2 · JavaScript module

```js
import { aurora } from "./backdrop/backdrop.js";

const bg = aurora(document.querySelector("#hero"), {
  colors: ["#4FD1B5", "#2E5BFF", "#B36BFF"],
  background: "#050A14",
  speed: 1
});

bg.set({ speed: 2 });   // change options live
bg.destroy();           // remove canvas, listeners and GPU memory
```

Every effect has its own helper (`ink`, `metal`, `waves`, `drift`, `aurora`, `mesh`, `grid`, `terrain`). There is also a generic one:

```js
import { createBackdrop, effectNames, getEffectInfo } from "./backdrop/backdrop.js";

createBackdrop(el, "terrain", { intensity: 1.4 });
effectNames;              // ["aurora", "ink", "waves", …]
getEffectInfo("mesh");    // { label, group, tone, colorCount, defaults }
```

### Options

| Option | Attribute | Default | Description |
|--------|-----------|---------|-------------|
| `colors` | `data-colors` | per effect | List of colors. Each effect uses 2–4. |
| `background` | `data-background` | per effect | Color behind the effect. |
| `speed` | `data-speed` | `1` | Animation speed. `0` stands still. |
| `intensity` | `data-intensity` | `1` | How strong the effect is. |
| `interactive` | `data-interactive="false"` | `true` | Set to `false` to ignore the cursor. |
| `maxPixelRatio` | – | `1.75` | Caps resolution on high-DPI screens to save GPU time. |

The element keeps its own content. Backdrop puts a canvas behind it (`position: absolute; z-index: -1`) and sets `isolation: isolate` on the element, so your text stays on top.

## Built to stay out of the way

- **Sleeps when hidden.** Rendering stops when the element is scrolled out of view or the tab is in the background.
- **Respects reduced motion.** With `prefers-reduced-motion: reduce` visitors get a single still frame.
- **Falls back gracefully.** Without WebGL the element gets a CSS gradient in the same colors.
- **Resizes itself** with a `ResizeObserver` and caps the pixel ratio.
- **No build step.** Plain ES modules, no dependencies to install.

## Files

```
backdrop/
  backdrop.js        core API
  auto.js            HTML-attribute loader
  effects/           the eight effects (shaders)
  vendor/            three.js r170 + its license
examples/minimal.html
index.html, demo/    the demo page (not needed in your project)
```

## Browser support

Any browser with WebGL and ES modules: current Chrome, Edge, Firefox and Safari, desktop and mobile. Others get the CSS fallback.

<details>
<summary><strong>Bosanski</strong></summary>

**Backdrop** je osam živih WebGL pozadina za web stranice. Dovoljna je jedna linija HTML-a ili jedan poziv funkcije. Besplatno je, pod MIT licencom, i bez build koraka.

Preuzmi repozitorij i kopiraj folder `backdrop/` u svoj projekat. Zatim dodaj `data-backdrop="aurora"` na bilo koji element i učitaj `backdrop/auto.js`. Druga opcija je da uvezeš efekat kao JavaScript modul. Stranicu otvaraj preko web servera, ne direktno sa diska.

Pozadina spava kad se ne vidi i poštuje postavku za smanjeno kretanje. Bez WebGL-a prikazuje CSS gradijent u istim bojama. Sve efekte možeš isprobati i podesiti na [demo stranici](https://emrex3.github.io/backdrop/), koja je i na bosanskom.

</details>

<details>
<summary><strong>Deutsch</strong></summary>

**Backdrop** sind acht lebendige WebGL-Hintergründe für Websites, mit einer Zeile HTML oder einem Funktionsaufruf. Kostenlos, MIT-Lizenz, kein Build-Schritt.

Lade das Repository herunter und kopiere den Ordner `backdrop/` in dein Projekt. Dann füge `data-backdrop="aurora"` zu einem Element hinzu und lade `backdrop/auto.js`. Alternativ importierst du den Effekt als JavaScript-Modul. Öffne die Seite über einen Webserver, nicht direkt von der Festplatte.

Der Hintergrund schläft, wenn er nicht sichtbar ist, und achtet auf reduzierte Bewegung. Ohne WebGL erscheint ein CSS-Verlauf in denselben Farben. Alle Effekte kannst du auf der [Demo-Seite](https://emrex3.github.io/backdrop/) ausprobieren und anpassen, auch auf Deutsch.

</details>

## License

[MIT](LICENSE) © 2026 EmReX3. Three.js is MIT licensed. The fonts on the demo page are under the SIL Open Font License; they are not part of the `backdrop/` folder.
