/* Liquid effects: ink (soft drop), metal (chrome blob). */
import { NOISE, colorUniforms, setColors } from "./_shared.js";

const VERTEX = /* glsl */`
  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uIntensity;
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vBump;
  ${NOISE}

  float field(vec3 p){
    float t = uTime * 0.18;
    float n = snoise(p * 0.62 + vec3(t, t * 0.6, -t)) * 0.26;
    n += snoise(p * 1.25 - vec3(t * 0.7)) * 0.05;
    float toward = max(dot(normalize(p), normalize(vec3(uPointer, 0.9))), 0.0);
    return (n + toward * toward * 0.12 * length(uPointer)) * uIntensity;
  }

  void main(){
    vec3 p = position;
    float d = field(p);
    vec3 displaced = p + normal * d;
    // rebuild the normal from two neighbours on the surface
    float e = 0.01;
    vec3 tangent = normalize(cross(normal, vec3(0.0, 1.0, 0.001)));
    vec3 bitangent = normalize(cross(normal, tangent));
    vec3 pa = p + tangent * e;   pa += normalize(pa) * field(pa);
    vec3 pb = p + bitangent * e; pb += normalize(pb) * field(pb);
    vec3 n = normalize(cross(pa - displaced, pb - displaced));
    if (dot(n, normal) < 0.0) n = -n;

    vNormal = normalize(normalMatrix * n);
    vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
    vView = normalize(-mv.xyz);
    vBump = d;
    gl_Position = projectionMatrix * mv;
  }
`;

const INK_FRAGMENT = /* glsl */`
  uniform vec3 uColors[4];
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vBump;
  void main(){
    vec3 n = normalize(vNormal);
    vec3 light = normalize(vec3(-0.5, 0.8, 0.6));
    float diff = clamp(dot(n, light), 0.0, 1.0);
    float rim = pow(1.0 - clamp(dot(n, vView), 0.0, 1.0), 2.6);
    vec3 col = mix(uColors[0], uColors[1], smoothstep(0.0, 0.75, diff));
    col += vBump * 0.35 * uColors[1];
    col = mix(col, uColors[2], smoothstep(0.45, 1.0, rim) * 0.6);
    vec3 h = normalize(light + vView);
    col += pow(max(dot(n, h), 0.0), 28.0) * 0.45;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const METAL_FRAGMENT = /* glsl */`
  uniform vec3 uColors[4];
  varying vec3 vNormal;
  varying vec3 vView;
  void main(){
    vec3 n = normalize(vNormal);
    vec3 r = reflect(-vView, n);
    // a made-up photo studio: dark floor, bright softbox, a tinted horizon
    float y = r.y;
    vec3 env = mix(mix(uColors[0], uColors[1], 0.18), uColors[1], smoothstep(-0.35, 0.55, y));
    env += uColors[2] * exp(-abs(y - 0.05) * 18.0) * 0.9;              // horizon line
    env += vec3(1.0) * smoothstep(0.82, 0.97, dot(r, normalize(vec3(-0.4, 0.8, 0.45)))) * 1.2; // softbox
    float fres = pow(1.0 - clamp(dot(n, vView), 0.0, 1.0), 3.0);
    vec3 col = mix(env * 0.92, uColors[1], fres * 0.35);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

function blob({ THREE, options }, fragmentShader) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
  camera.position.set(0, 0, 6.4);
  const uniforms = {
    uTime: { value: 0 },
    uPointer: { value: new THREE.Vector2() },
    uIntensity: { value: options.intensity },
    uColors: { value: colorUniforms(THREE, options) }
  };
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const geometry = new THREE.IcosahedronGeometry(1.3, small ? 48 : 96);
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader });
  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);

  return {
    scene,
    camera,
    resize(w, h) {
      camera.aspect = w / h;
      // keep the blob a similar size on tall phones and wide screens
      camera.position.z = w / h < 1 ? 7.2 / Math.max(w / h, 0.55) : 7.2;
      camera.updateProjectionMatrix();
    },
    update(t, pointer) {
      uniforms.uTime.value = t;
      uniforms.uPointer.value.copy(pointer);
      mesh.rotation.y = t * 0.05 + pointer.x * 0.25;
      mesh.rotation.x = -pointer.y * 0.18;
    },
    setOptions(o) {
      setColors(THREE, uniforms.uColors, o);
      uniforms.uIntensity.value = o.intensity;
    },
    dispose() { geometry.dispose(); material.dispose(); }
  };
}

export const ink = {
  label: "Ink drop",
  group: "liquid",
  tone: "light",
  defaults: {
    colors: ["#13234A", "#2C4C8C", "#C9A15E"],
    background: "#F1ECE2",
    speed: 1,
    intensity: 1
  },
  create(ctx) { return blob(ctx, INK_FRAGMENT); }
};

export const metal = {
  label: "Liquid metal",
  group: "liquid",
  tone: "dark",
  defaults: {
    colors: ["#121317", "#E9ECF2", "#7F9CFF"],
    background: "#0B0C10",
    speed: 1,
    intensity: 1
  },
  create(ctx) { return blob(ctx, METAL_FRAGMENT); }
};
