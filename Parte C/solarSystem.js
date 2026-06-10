// solarSystem.js — WebGPU/Three.js  (same hierarchy as WebGL2 Part A)
import * as THREE from "three";

const OFFSET_X = 3.0;
const C_SOL    = new THREE.Color(1.00, 0.85, 0.20);
const C_TIERRA = new THREE.Color(0.20, 0.55, 0.95);
const C_LUNA   = new THREE.Color(0.75, 0.75, 0.78);

export function createSolarSystem(geo, makeMat) {
    function mesh(color) {
        const m = new THREE.Mesh(geo, makeMat(color));
        m.matrixAutoUpdate = false;
        return m;
    }
    return { sol: mesh(C_SOL), tierra: mesh(C_TIERRA), luna: mesh(C_LUNA) };
}

const _m = new THREE.Matrix4();
function T(mat, x, y, z) { mat.multiply(_m.makeTranslation(x, y, z)); }
function RY(mat, r)       { mat.multiply(_m.makeRotationY(r)); }
function S(mat, s)        { mat.multiply(_m.makeScale(s, s, s)); }

export function updateSolarSystem(t, sys) {
    // SOL
    const sol = new THREE.Matrix4();
    T(sol, OFFSET_X, 0, 0); RY(sol, t * 0.3); S(sol, 1.1);
    sys.sol.matrix.copy(sol);

    // TIERRA orbit base (no scale — reused for moon)
    const tierraOrbit = new THREE.Matrix4();
    T(tierraOrbit, OFFSET_X, 0, 0);
    RY(tierraOrbit, t * 0.8);
    T(tierraOrbit, 3.2, 0, 0);

    const tierra = tierraOrbit.clone();
    RY(tierra, t * 2.5); S(tierra, 0.5);
    sys.tierra.matrix.copy(tierra);

    // LUNA — orbits from unscaled earth position
    const luna = tierraOrbit.clone();
    RY(luna, t * 3.5); T(luna, 0.95, 0, 0); S(luna, 0.22);
    sys.luna.matrix.copy(luna);
}
