import { mat4 } from "https://cdn.jsdelivr.net/npm/gl-matrix@3.4.3/+esm";

export class MatrixStack {

    constructor() {
        this.stack = [];
        this.current = mat4.create();
    }

    loadIdentity() {
        mat4.identity(this.current);
    }

    push() {
        this.stack.push(mat4.clone(this.current));
    }

    pop() {
        if (this.stack.length === 0) {
            console.warn("Stack vacío");
            return;
        }
        this.current = this.stack.pop();
    }

    mult(matrix) {
        mat4.multiply(this.current, this.current, matrix);
    }

    translate(v) {
        mat4.translate(this.current, this.current, v);
    }

    rotateZ(rad) {
        mat4.rotateZ(this.current, this.current, rad);
    }

    scale(v) {
        mat4.scale(this.current, this.current, v);
    }

    getMatrix() {
        return mat4.clone(this.current);
    }
}