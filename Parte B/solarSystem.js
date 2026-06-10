// solarSystem.js — Parte B (WebGPU)
import { mat4 } from "https://cdn.jsdelivr.net/npm/gl-matrix@3.4.3/+esm";

const COLOR_SOL    = [1.00, 0.85, 0.20];
const COLOR_TIERRA = [0.20, 0.55, 0.95];
const COLOR_LUNA   = [0.75, 0.75, 0.78];

/**
 * @param {number}   t          - tiempo en segundos
 * @param {Function} drawObject - drawObject(modelMatrix, color)
 */
export function updateSolarSystem(t, drawObject) {

    const offsetX = 3.0;

    // ── SOL ───────────────────────────────────────────────────────────────────
    const sol = mat4.create();
    mat4.translate(sol, sol, [offsetX, 0, 0]);
    mat4.rotateY(sol, sol, t * 0.3);
    mat4.scale(sol, sol, [1.1, 1.1, 1.1]);
    drawObject(sol, COLOR_SOL);

    // ── TIERRA ────────────────────────────────────────────────────────────────
    // tierraOrbit = transform de posición orbital (sin escala),
    // usado como base para la órbita de la luna.
    const tierraOrbit = mat4.create();
    mat4.translate(tierraOrbit, tierraOrbit, [offsetX, 0, 0]);
    mat4.rotateY(tierraOrbit, tierraOrbit, t * 0.8);
    mat4.translate(tierraOrbit, tierraOrbit, [3.2, 0, 0]);

    const tierra = mat4.clone(tierraOrbit);
    mat4.rotateY(tierra, tierra, t * 2.5);
    mat4.scale(tierra, tierra, [0.5, 0.5, 0.5]);
    drawObject(tierra, COLOR_TIERRA);

    // ── LUNA (orbita la Tierra, no el origen) ─────────────────────────────────
    const luna = mat4.clone(tierraOrbit);   // parte de la posición orbital de la Tierra
    mat4.rotateY(luna, luna, t * 3.5);
    mat4.translate(luna, luna, [0.95, 0, 0]);
    mat4.scale(luna, luna, [0.22, 0.22, 0.22]);
    drawObject(luna, COLOR_LUNA);
}
