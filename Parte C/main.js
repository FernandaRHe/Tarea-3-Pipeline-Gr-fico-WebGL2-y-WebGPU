// main.js — WebGPU + TSL  (Three.js r170)
// Imports via importmap defined in index.html

// The three/webgpu bundle re-exports THREE + WebGPURenderer + all TSL nodes
import * as THREE from "three/webgpu";

import { MatrixStack }                        from "./matrixStack.js";
import { createRobotArm, updateRobotArm }     from "./robotArm.js";
import { createSolarSystem, updateSolarSystem } from "./solarSystem.js";

// ─── Error display ────────────────────────────────────────────────────────────
window.onerror = (msg) => showError(String(msg));
window.onunhandledrejection = (e) => showError(String(e.reason));

function showError(msg) {
    console.error("[T3]", msg);
    const el = document.getElementById("error");
    if (el) { document.getElementById("errMsg").textContent = msg; el.classList.add("show"); }
}

// ─── Detect TSL node availability ─────────────────────────────────────────────
// In r170, TSL functions are exported directly from three/webgpu
const {
    uniform, vec3, float,
    normalWorld, positionWorld, cameraPosition,
    dot, normalize, max: nodeMax, pow: nodePow,
    add, mul, sub,
    NodeMaterial,
} = THREE;

if (!uniform || !NodeMaterial) {
    showError("TSL nodes no disponibles en este bundle. Revisa la consola.");
    throw new Error("TSL not available");
}

// ─── Renderer ─────────────────────────────────────────────────────────────────
const renderer = new THREE.WebGPURenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// ─── Scene & Camera ───────────────────────────────────────────────────────────
const scene  = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 10);
camera.lookAt(0, 0, 0);

// ─── TSL Blinn-Phong material ─────────────────────────────────────────────────
//
// Replicates shaders.js verbatim in node form:
//   ambient  = 0.18 * lightColor * color
//   diffuse  = 0.72 * max(dot(N,L),0) * lightColor * color
//   specular = 0.55 * pow(max(dot(N,H),0), 64) * lightColor

const uLightPos   = uniform(vec3(4, 6, 5));
const uLightColor = uniform(vec3(1, 1, 1));
const uShininess  = uniform(float(64.0));

function makeBlinnPhong(r, g, b) {
    const uColor = uniform(vec3(r, g, b));

    const N = normalize(normalWorld);
    const L = normalize(sub(uLightPos, positionWorld));
    const V = normalize(sub(cameraPosition, positionWorld));
    const H = normalize(add(L, V));

    const ambient  = mul(0.18, mul(uLightColor, uColor));
    const diffuse  = mul(0.72, mul(nodeMax(dot(N, L), 0.0), mul(uLightColor, uColor)));
    const specular = mul(0.55, mul(nodePow(nodeMax(dot(N, H), 0.0), uShininess), uLightColor));

    const mat     = new NodeMaterial();
    mat.colorNode = add(ambient, add(diffuse, specular));
    mat.side      = THREE.FrontSide;
    return mat;
}

// ─── Geometry + objects ───────────────────────────────────────────────────────
const cubeGeo = new THREE.BoxGeometry(1, 1, 1);

const arm   = createRobotArm(cubeGeo, c => makeBlinnPhong(c.r, c.g, c.b));
Object.values(arm).forEach(m => scene.add(m));

const solar = createSolarSystem(cubeGeo, c => makeBlinnPhong(c.r, c.g, c.b));
Object.values(solar).forEach(m => scene.add(m));

const stack = new MatrixStack();

// ─── Resize ───────────────────────────────────────────────────────────────────
window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// ─── Init & render loop ───────────────────────────────────────────────────────
const clock = new THREE.Clock();

renderer.init().then(() => {
    console.log("✓ Backend activo:", renderer.backend?.constructor?.name ?? "desconocido");

    renderer.setAnimationLoop(() => {
        const t = clock.getElapsedTime();
        updateRobotArm(t, arm, stack);
        updateSolarSystem(t, solar);
        renderer.render(scene, camera);
    });

}).catch(err => {
    showError("renderer.init() falló → " + err.message);
    console.error(err);
});
