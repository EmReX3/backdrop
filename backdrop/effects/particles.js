/* Particle effects: waves (dot field), drift (floating dust). */
import { NOISE, colorUniforms, setColors } from "./_shared.js";

function pointsEffect({ THREE, options }, { geometry, vertexShader, fragmentShader, camera, additive, onUpdate }) {
  const scene = new THREE.Scene();
  const uniforms = {
    uTime: { value: 0 },
    uPointer: { value: new THREE.Vector2() },
    uColors: { value: colorUniforms(THREE, options) },
    uIntensity: { value: options.intensity },
    uScale: { value: 1 }
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader,
    fragmentShader
  });
  const points = new THREE.Points(geometry, material);
  scene.add(points);
  return {
    scene,
    camera,
    resize(w, h, px) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      uniforms.uScale.value = h * px / 900;
    },
    update(t, pointer) {
      uniforms.uTime.value = t;
      uniforms.uPointer.value.copy(pointer);
      if (onUpdate) onUpdate(t, pointer, points, camera);
    },
    setOptions(o) {
      setColors(THREE, uniforms.uColors, o);
      uniforms.uIntensity.value = o.intensity;
    },
    dispose() { geometry.dispose(); material.dispose(); }
  };
}

const ROUND_DOT = /* glsl */`
  vec2 pc = gl_PointCoord - 0.5;
  float r = length(pc);
  if (r > 0.5) discard;
  float a = smoothstep(0.5, 0.15, r);
`;

export const waves = {
  label: "Dot waves",
  group: "particles",
  tone: "dark",
  defaults: {
    colors: ["#2E5BFF", "#E6283C"],
    background: "#06070C",
    speed: 1,
    intensity: 1
  },
  create(ctx) {
    const { THREE } = ctx;
    const COLS = 180, ROWS = 90, W = 26, D = 15;
    const pos = new Float32Array(COLS * ROWS * 3);
    let k = 0;
    for (let z = 0; z < ROWS; z++) {
      for (let x = 0; x < COLS; x++) {
        pos[k++] = (x / (COLS - 1) - 0.5) * W;
        pos[k++] = 0;
        pos[k++] = -(z / (ROWS - 1)) * D + 2;
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));

    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 60);
    camera.position.set(0, 1.9, 6.0);
    camera.lookAt(0, 0.1, -4);

    return pointsEffect(ctx, {
      geometry,
      camera,
      additive: true,
      vertexShader: /* glsl */`
        uniform float uTime;
        uniform vec2 uPointer;
        uniform float uIntensity;
        uniform float uScale;
        varying float vH;
        varying float vFade;
        ${NOISE}
        void main(){
          vec3 p = position;
          float t = uTime * 0.5;
          float h = sin(p.x * 0.45 + t * 1.6) * 0.35
                  + sin(p.z * 0.6 - t * 1.2) * 0.3
                  + snoise(vec3(p.x * 0.12, p.z * 0.12, t * 0.25)) * 0.8;
          // a ripple under the pointer
          vec2 hit = vec2(uPointer.x * 7.0, mix(1.0, -9.0, uPointer.y * 0.5 + 0.5));
          float d = distance(p.xz, hit);
          h += sin(d * 2.2 - uTime * 3.0) * exp(-d * 0.45) * 0.45;
          p.y = h * uIntensity;
          vH = h;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vFade = 1.0 - smoothstep(6.0, 17.0, -mv.z);
          gl_PointSize = (3.6 + h * 1.2) * uScale * (9.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */`
        uniform vec3 uColors[4];
        varying float vH;
        varying float vFade;
        void main(){
          ${ROUND_DOT}
          vec3 c = mix(uColors[0], uColors[1], smoothstep(-0.2, 0.9, vH));
          gl_FragColor = vec4(c * a * vFade * 1.7, 1.0);
          #include <colorspace_fragment>
        }
      `
    });
  }
};

export const drift = {
  label: "Drift",
  group: "particles",
  tone: "dark",
  defaults: {
    colors: ["#FFFFFF", "#8E7CFF"],
    background: "#0A0A12",
    speed: 1,
    intensity: 1
  },
  create(ctx) {
    const { THREE } = ctx;
    const N = 1800, BOX = 14;
    const pos = new Float32Array(N * 3);
    const seed = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * BOX * 1.6;
      pos[i * 3 + 1] = (Math.random() - 0.5) * BOX;
      pos[i * 3 + 2] = (Math.random() - 0.5) * BOX;
      seed[i * 4] = Math.random();              // size
      seed[i * 4 + 1] = Math.random();          // rise speed
      seed[i * 4 + 2] = Math.random() * 6.283;  // phase
      seed[i * 4 + 3] = Math.random();          // which color
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));

    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 50);
    camera.position.set(0, 0, 9);

    return pointsEffect(ctx, {
      geometry,
      camera,
      additive: true,
      vertexShader: /* glsl */`
        attribute vec4 aSeed;
        uniform float uTime;
        uniform float uIntensity;
        uniform float uScale;
        varying float vMix;
        varying float vAlpha;
        ${NOISE}
        void main(){
          vec3 p = position;
          float t = uTime;
          float H = ${BOX.toFixed(1)};
          p.y = mod(p.y + H * 0.5 + t * (0.12 + aSeed.y * 0.25), H) - H * 0.5;
          p.x += sin(t * 0.3 + aSeed.z) * 0.4 + snoise(vec3(p.xy * 0.15, t * 0.05)) * 0.6;
          p.z += cos(t * 0.25 + aSeed.z) * 0.4;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float edge = 1.0 - smoothstep(H * 0.38, H * 0.5, abs(p.y));
          vAlpha = edge * (0.55 + 0.45 * sin(t * 1.5 + aSeed.z * 3.0)) * uIntensity;
          vMix = aSeed.w;
          gl_PointSize = (2.0 + aSeed.x * aSeed.x * 9.0) * uScale * (10.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */`
        uniform vec3 uColors[4];
        varying float vMix;
        varying float vAlpha;
        void main(){
          ${ROUND_DOT}
          vec3 c = mix(uColors[0], uColors[1], step(0.6, vMix));
          gl_FragColor = vec4(c * a * a * vAlpha, 1.0);
          #include <colorspace_fragment>
        }
      `,
      onUpdate(t, pointer, points) {
        points.rotation.y = pointer.x * 0.25 + t * 0.01;
        points.rotation.x = -pointer.y * 0.12;
      }
    });
  }
};
