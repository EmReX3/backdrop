/* Grid effects: grid (perspective floor), terrain (wireframe landscape). */
import { fullscreenEffect, NOISE, colorUniforms, setColors } from "./_shared.js";

export const grid = {
  label: "Horizon grid",
  group: "grid",
  tone: "dark",
  defaults: {
    colors: ["#E6283C", "#2E5BFF"],
    background: "#07060F",
    speed: 1,
    intensity: 1
  },
  create(ctx) {
    return fullscreenEffect(ctx, /* glsl */`
      vec2 uv = vUv;
      float aspect = uRes.x / uRes.y;
      float horizon = 0.46 + uPointer.y * 0.03;
      vec3 col = uBg;

      // glow above the horizon
      float above = uv.y - horizon;
      col += uColors[1] * (above > 0.0 ? exp(-above * 9.0) : exp(above * 40.0)) * 0.55 * uIntensity;
      col += uColors[0] * exp(-abs(above) * 60.0) * 0.35 * uIntensity;

      if (uv.y < horizon) {
        float depth = horizon - uv.y;
        float z = 0.35 / depth;                       // distance into the floor
        float x = (uv.x - 0.5 + uPointer.x * 0.04) * aspect * z;
        vec2 g = vec2(x * 1.4, z + uTime * 0.9);
        vec2 f = abs(fract(g) - 0.5);
        vec2 fw = fwidth(g);
        vec2 lines = 1.0 - smoothstep(vec2(0.0), fw * 1.5, f);
        float line = max(lines.x, lines.y);
        float fade = smoothstep(0.0, 0.25, depth) ;   // lines melt into the horizon
        float near = exp(-z * 0.08);
        vec3 lineCol = mix(uColors[1], uColors[0], smoothstep(0.0, 0.35, depth));
        col += lineCol * line * fade * (0.4 + 0.8 * near) * uIntensity;
        // floor reflection of the glow
        col += uColors[1] * exp(-depth * 14.0) * 0.08 * uIntensity;
      }
      gl_FragColor = vec4(col, 1.0);
    `);
  }
};

export const terrain = {
  label: "Wire terrain",
  group: "grid",
  tone: "dark",
  defaults: {
    colors: ["#2E5BFF", "#9CC2FF"],
    background: "#04060C",
    speed: 1,
    intensity: 1
  },
  create({ THREE, options }) {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 60);
    camera.position.set(0, 2.1, 6);
    camera.lookAt(0, 0.6, -6);

    const uniforms = {
      uTime: { value: 0 },
      uOffset: { value: 0 },
      uColors: { value: colorUniforms(THREE, options) },
      uBg: { value: new THREE.Color(options.background) },
      uIntensity: { value: options.intensity }
    };
    const geometry = new THREE.PlaneGeometry(40, 40, 110, 110);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.ShaderMaterial({
      uniforms,
      wireframe: true,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */`
        uniform float uTime;
        uniform float uOffset;
        uniform float uIntensity;
        varying float vH;
        varying float vDepth;
        ${NOISE}
        void main(){
          vec3 p = position;
          float travel = uTime * 0.8;
          vec2 q = vec2(p.x * 0.16, (p.z + uOffset - travel) * 0.16);   // sample in world space
          float h = snoise(q) * 1.1 + snoise(q * 2.3) * 0.35;
          // a valley down the middle so the camera "flies" through
          h *= smoothstep(0.5, 6.0, abs(p.x)) * 0.9 + 0.1;
          p.y = h * uIntensity;
          vH = h;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vDepth = -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */`
        uniform vec3 uColors[4];
        uniform vec3 uBg;
        varying float vH;
        varying float vDepth;
        void main(){
          vec3 c = mix(uColors[0], uColors[1], smoothstep(-0.2, 1.2, vH));
          float fog = 1.0 - smoothstep(6.0, 30.0, vDepth);
          gl_FragColor = vec4(c, fog * 0.9);
          #include <colorspace_fragment>
        }
      `
    });
    const mesh = new THREE.Mesh(geometry, material);
    // the mesh wraps around so the landscape never runs out
    scene.add(mesh);

    return {
      scene,
      camera,
      resize(w, h) { camera.aspect = w / h; camera.updateProjectionMatrix(); },
      update(t, pointer) {
        uniforms.uTime.value = t;
        // move the grid by whole cells so the wireframe looks continuous
        const cell = 40 / 110;
        mesh.position.z = ((t * 0.8) % cell);
        uniforms.uOffset.value = mesh.position.z;
        camera.position.x = pointer.x * 0.6;
        camera.position.y = 2.1 + pointer.y * 0.3;
        camera.lookAt(pointer.x * 0.3, 0.6, -6);
      },
      setOptions(o) {
        setColors(THREE, uniforms.uColors, o);
        uniforms.uBg.value.set(o.background);
        uniforms.uIntensity.value = o.intensity;
      },
      dispose() { geometry.dispose(); material.dispose(); }
    };
  }
};
