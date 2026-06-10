import { mat4 } from "https://cdn.jsdelivr.net/npm/gl-matrix@3.4.3/+esm";

/**
 * MatrixStack — idéntico a la Parte A.
 * No depende de ninguna API gráfica; opera solo con gl-matrix.
 */
export class MatrixStack {

    constructor() {
        this.stack   = [];
        this.current = mat4.create();
    }

    loadIdentity() { mat4.identity(this.current); }

    push() { this.stack.push(mat4.clone(this.current)); }

    pop() {
        if (this.stack.length === 0) { console.warn("MatrixStack: stack vacío"); return; }
        this.current = this.stack.pop();
    }

    mult(m)      { mat4.multiply(this.current, this.current, m); }
    translate(v) { mat4.translate(this.current, this.current, v); }
    rotateZ(r)   { mat4.rotateZ(this.current, this.current, r); }
    rotateY(r)   { mat4.rotateY(this.current, this.current, r); }
    scale(v)     { mat4.scale(this.current, this.current, v); }
    getMatrix()  { return mat4.clone(this.current); }
}
