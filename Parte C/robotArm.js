// robotArm.js — WebGPU/Three.js  (same hierarchy as WebGL2 Part A)
import * as THREE from "three";

const OFFSET_X = -4.5;
const C_BASE   = new THREE.Color(0.55, 0.55, 0.60);
const C_HOMBRO = new THREE.Color(0.20, 0.55, 0.95);
const C_CODO   = new THREE.Color(0.95, 0.50, 0.15);
const C_PINZA  = new THREE.Color(0.20, 0.90, 0.55);

export function createRobotArm(geo, makeMat) {
    function mesh(color) {
        const m = new THREE.Mesh(geo, makeMat(color));
        m.matrixAutoUpdate = false;
        return m;
    }
    return { base: mesh(C_BASE), hombro: mesh(C_HOMBRO), codo: mesh(C_CODO), pinza: mesh(C_PINZA) };
}

export function updateRobotArm(t, arm, stack) {
    // BASE
    stack.loadIdentity();
    stack.translate(OFFSET_X, -2.0, 0);
    stack.scale(1.5, 0.25, 1.5);
    arm.base.matrix.copy(stack.getMatrix());

    // HOMBRO
    stack.loadIdentity();
    stack.translate(OFFSET_X, -1.875, 0);
    stack.push();

    stack.rotateZ(Math.sin(t) * 0.7);
    stack.translate(0, 0.7, 0);
    stack.push();
    stack.scale(0.4, 1.4, 0.4);
    arm.hombro.matrix.copy(stack.getMatrix());
    stack.pop();

    // CODO
    stack.translate(0, 0.7, 0);
    stack.rotateZ(Math.sin(t * 1.6 + 0.5) * 1.1);
    stack.translate(0, 0.55, 0);
    stack.push();
    stack.scale(0.3, 1.1, 0.3);
    arm.codo.matrix.copy(stack.getMatrix());
    stack.pop();

    // PINZA
    stack.translate(0, 0.55, 0);
    stack.rotateZ(Math.sin(t * 2.2 + 1.0) * 0.5);
    stack.translate(0, 0.22, 0);
    stack.push();
    stack.scale(0.22, 0.44, 0.22);
    arm.pinza.matrix.copy(stack.getMatrix());
    stack.pop();

    stack.pop();
}
