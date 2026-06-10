// matrixStack.js — Three.js Matrix4 based stack (no gl-matrix dependency)
import * as THREE from "three";

export class MatrixStack {
    constructor() {
        this.stack   = [];
        this.current = new THREE.Matrix4();
    }
    loadIdentity() { this.current.identity(); }
    push()         { this.stack.push(this.current.clone()); }
    pop() {
        if (!this.stack.length) { console.warn("MatrixStack: pop() on empty stack"); return; }
        this.current = this.stack.pop();
    }
    translate(x, y, z) { this.current.multiply(new THREE.Matrix4().makeTranslation(x, y, z)); }
    rotateX(rad)       { this.current.multiply(new THREE.Matrix4().makeRotationX(rad)); }
    rotateY(rad)       { this.current.multiply(new THREE.Matrix4().makeRotationY(rad)); }
    rotateZ(rad)       { this.current.multiply(new THREE.Matrix4().makeRotationZ(rad)); }
    scale(x, y, z)     { this.current.multiply(new THREE.Matrix4().makeScale(x, y, z)); }
    getMatrix()        { return this.current.clone(); }
}
