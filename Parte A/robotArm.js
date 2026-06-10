import { mat3 } from "https://cdn.jsdelivr.net/npm/gl-matrix@3.4.3/+esm";

// Colores por segmento del brazo
const COLOR_BASE     = [0.55, 0.55, 0.60];   // gris metalizado
const COLOR_HOMBRO   = [0.20, 0.55, 0.95];   // azul
const COLOR_CODO     = [0.95, 0.50, 0.15];   // naranja
const COLOR_PINZA    = [0.20, 0.90, 0.55];   // verde menta

/** Sube uNormalMatrix = transpose(inverse(modelMatrix)) */
function uploadNormalMatrix(gl, uniforms, modelMatrix) {
    const nm = mat3.create();
    mat3.normalFromMat4(nm, modelMatrix);
    gl.uniformMatrix3fv(uniforms.uNormalMatrix, false, nm);
}

export function updateRobotArm(time, gl, program, vao, uniforms, mat4, stack) {

    const t = time * 0.001;

    /** Dibuja el cubo usando la matriz actual del stack. */
    function draw(color) {
        const model = stack.getMatrix();
        gl.uniformMatrix4fv(uniforms.uModel, false, model);
        uploadNormalMatrix(gl, uniforms, model);
        gl.uniform3fv(uniforms.uColor, color);
        gl.bindVertexArray(vao);
        gl.drawArrays(gl.TRIANGLES, 0, 36);
    }

    // Desplazamos todo el brazo a la izquierda para no solapar el sistema solar
    const offsetX = -4.5;

    // ──────────────────────────────────────────────────────────────
    // BASE (plataforma fija)
    // ──────────────────────────────────────────────────────────────
    stack.loadIdentity();
    stack.translate([offsetX, -2.0, 0]);
    stack.scale([1.5, 0.25, 1.5]);
    draw(COLOR_BASE);

    // ──────────────────────────────────────────────────────────────
    // HOMBRO — rota alrededor de su base
    //   El pivote está en la parte inferior del segmento (y = -0.6
    //   en espacio local del segmento).
    // ──────────────────────────────────────────────────────────────
    stack.loadIdentity();
    stack.translate([offsetX, -1.875, 0]);    // encima de la base

    stack.push();                              // ← guarda raíz del brazo

    stack.rotateZ(Math.sin(t) * 0.7);     // oscilación del hombro
    stack.translate([0, 0.7, 0]);          // sube al centro del segmento
    stack.push();
    stack.scale([0.4, 1.4, 0.4]);
    draw(COLOR_HOMBRO);
    stack.pop();

    // ──────────────────────────────────────────────────────────
    // CODO — pivote en el extremo superior del hombro
    // ──────────────────────────────────────────────────────────
    stack.translate([0, 0.7, 0]);          // sube al extremo del hombro
    stack.rotateZ(Math.sin(t * 1.6 + 0.5) * 1.1);
    stack.translate([0, 0.55, 0]);         // sube al centro del antebrazo
    stack.push();
    stack.scale([0.3, 1.1, 0.3]);
    draw(COLOR_CODO);
    stack.pop();

    // ──────────────────────────────────────────────────────────
    // PINZA — extremo del antebrazo
    // ──────────────────────────────────────────────────────────
    stack.translate([0, 0.55, 0]);
    stack.rotateZ(Math.sin(t * 2.2 + 1.0) * 0.5);
    stack.translate([0, 0.22, 0]);
    stack.push();
    stack.scale([0.22, 0.44, 0.22]);
    draw(COLOR_PINZA);
    stack.pop();

    stack.pop();                               // ← vuelve a raíz del brazo
}