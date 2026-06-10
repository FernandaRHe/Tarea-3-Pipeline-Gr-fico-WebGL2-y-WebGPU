import { mat3, mat4 as glMat4 } from "https://cdn.jsdelivr.net/npm/gl-matrix@3.4.3/+esm";

// Colores temáticos
const COLOR_SOL    = [1.00, 0.85, 0.20];   // amarillo dorado
const COLOR_TIERRA = [0.20, 0.55, 0.95];   // azul océano
const COLOR_LUNA   = [0.75, 0.75, 0.78];   // gris plateado

/** Sube uNormalMatrix = transpose(inverse(model)) */
function uploadNormalMatrix(gl, uniforms, model) {
    const nm = mat3.create();
    mat3.normalFromMat4(nm, model);
    gl.uniformMatrix3fv(uniforms.uNormalMatrix, false, nm);
}

export function updateSolarSystem(time, gl, program, vao, uniforms, mat4) {

    const t = time * 0.001;

    function draw(model, color) {
        gl.uniformMatrix4fv(uniforms.uModel, false, model);
        uploadNormalMatrix(gl, uniforms, model);
        gl.uniform3fv(uniforms.uColor, color);
        gl.bindVertexArray(vao);
        gl.drawArrays(gl.TRIANGLES, 0, 36);
    }

    // Desplazamos todo el sistema a la derecha
    const offsetX = 3.0;

    // ──────────────────────────────────────────────────────────────
    // SOL (centro fijo)
    // ──────────────────────────────────────────────────────────────
    const sol = mat4.create();
    mat4.translate(sol, sol, [offsetX, 0, 0]);
    mat4.rotateY(sol, sol, t * 0.3);          // rotación propia lenta
    mat4.scale(sol, sol, [1.1, 1.1, 1.1]);
    draw(sol, COLOR_SOL);

    // ──────────────────────────────────────────────────────────────
    // TIERRA — órbita alrededor del sol
    //
    //   Construimos primero la transformación "de órbita" de la Tierra
    //   para poder reutilizarla como base de la órbita de la Luna.
    // ──────────────────────────────────────────────────────────────
    const tierraOrbit = mat4.create();
    mat4.translate(tierraOrbit, tierraOrbit, [offsetX, 0, 0]);   // ancla al sol
    mat4.rotateY(tierraOrbit, tierraOrbit, t * 0.8);             // traslación orbital
    mat4.translate(tierraOrbit, tierraOrbit, [3.2, 0, 0]);       // radio orbital

    // Modelo de la Tierra = órbita × rotación propia × escala
    const tierra = mat4.clone(tierraOrbit);
    mat4.rotateY(tierra, tierra, t * 2.5);
    mat4.scale(tierra, tierra, [0.5, 0.5, 0.5]);
    draw(tierra, COLOR_TIERRA);

    // ──────────────────────────────────────────────────────────────
    // LUNA — órbita alrededor de la TIERRA
    //
    //   Partimos de tierraOrbit (posición actual de la Tierra en
    //   world space, sin escala) y añadimos la órbita lunar encima.
    //   ¡Crítico! No usamos la matriz "tierra" escalada, sino
    //   tierraOrbit (sin escala) para no distorsionar la órbita.
    // ──────────────────────────────────────────────────────────────
    const luna = mat4.clone(tierraOrbit);
    mat4.rotateY(luna, luna, t * 3.5);        // traslación orbital lunar
    mat4.translate(luna, luna, [0.95, 0, 0]); // radio de la órbita lunar
    mat4.scale(luna, luna, [0.22, 0.22, 0.22]);
    draw(luna, COLOR_LUNA);
}