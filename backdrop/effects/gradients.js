/* Gradient effects: aurora, mesh. */
import { fullscreenEffect } from "./_shared.js";

export const aurora = {
  label: "Aurora",
  group: "gradient",
  tone: "dark",
  defaults: {
    colors: ["#4FD1B5", "#2E5BFF", "#B36BFF"],
    background: "#050A14",
    speed: 1,
    intensity: 1
  },
  create(ctx) {
    return fullscreenEffect(ctx, /* glsl */`
      vec2 uv = vUv;
      float aspect = uRes.x / uRes.y;
      vec2 p = vec2(uv.x * aspect, uv.y);
      float t = uTime * 0.06;
      vec3 col = uBg;

      for (int i = 0; i < 3; i++) {
        float fi = float(i);
        // each curtain is a wavy band that drifts sideways
        float wave = snoise(vec2(p.x * 0.55 + fi * 3.1 + t, t * 0.7 + fi)) * 0.16
                   + snoise(vec2(p.x * 1.6 - t * 1.3, fi * 7.0)) * 0.05;
        float center = 0.62 - fi * 0.11 + wave + uPointer.y * 0.04;
        float d = uv.y - center;
        // sharp lower edge, long soft glow upward, like real aurora
        float band = d > 0.0 ? exp(-d * (4.0 + fi * 1.5)) : exp(-d * d * 260.0);
        // vertical rays
        float rays = 0.55 + 0.45 * snoise(vec2(p.x * 9.0 + fi * 13.0 + uPointer.x * 0.4, t * 2.5));
        float fade = smoothstep(0.0, 0.35, uv.y) * (1.0 - smoothstep(0.85, 1.0, uv.y));
        col += uColors[i] * band * rays * fade * 0.55 * uIntensity;
      }
      // faint stars in the upper sky
      float star = step(0.9965, hash12(floor(gl_FragCoord.xy / 2.0)));
      col += star * 0.5 * smoothstep(0.5, 1.0, uv.y) * (0.6 + 0.4 * sin(uTime * 2.0 + hash12(floor(gl_FragCoord.xy)) * 40.0));
      gl_FragColor = vec4(col, 1.0);
    `);
  }
};

export const mesh = {
  label: "Mesh gradient",
  group: "gradient",
  tone: "light",
  defaults: {
    colors: ["#FF6B9A", "#FFC94D", "#5B8CFF", "#7AE7C7"],
    background: "#FFF4E8",
    speed: 1,
    intensity: 1
  },
  create(ctx) {
    return fullscreenEffect(ctx, /* glsl */`
      vec2 uv = vUv;
      float aspect = uRes.x / uRes.y;
      vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
      float t = uTime * 0.12;

      // warp the space so the color blobs melt into each other
      vec2 w = vec2(snoise(vec3(p * 1.1, t)), snoise(vec3(p * 1.1 + 4.0, t)));
      p += w * 0.22 * uIntensity;
      p += uPointer * 0.06;

      vec2 c0 = vec2(-0.45 * aspect, 0.30) + 0.18 * vec2(sin(t * 1.3), cos(t * 1.1));
      vec2 c1 = vec2( 0.40 * aspect, 0.35) + 0.18 * vec2(cos(t * 0.9), sin(t * 1.4));
      vec2 c2 = vec2(-0.30 * aspect,-0.35) + 0.18 * vec2(cos(t * 1.2), sin(t * 0.8));
      vec2 c3 = vec2( 0.35 * aspect,-0.30) + 0.18 * vec2(sin(t * 0.7), cos(t * 1.3));

      float w0 = 1.0 / pow(length(p - c0) + 0.05, 2.2);
      float w1 = 1.0 / pow(length(p - c1) + 0.05, 2.2);
      float w2 = 1.0 / pow(length(p - c2) + 0.05, 2.2);
      float w3 = 1.0 / pow(length(p - c3) + 0.05, 2.2);
      float wb = 1.2;   // the background color holds the gaps
      vec3 col = (uColors[0]*w0 + uColors[1]*w1 + uColors[2]*w2 + uColors[3]*w3 + uBg*wb) / (w0+w1+w2+w3+wb);

      // soft paper grain
      col += (hash12(gl_FragCoord.xy * 0.7 + fract(uTime)) - 0.5) * 0.025;
      gl_FragColor = vec4(col, 1.0);
    `);
  }
};
