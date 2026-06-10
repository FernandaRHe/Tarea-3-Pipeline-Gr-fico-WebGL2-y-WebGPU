// robotArm.js — Parte B (WebGPU)
// Jerarquía idéntica a la Parte A; la API gráfica se abstrae en drawObject().

const COLOR_BASE   = [0.55, 0.55, 0.60];
const COLOR_HOMBRO = [0.20, 0.55, 0.95];
const COLOR_CODO   = [0.95, 0.50, 0.15];
const COLOR_PINZA  = [0.20, 0.90, 0.55];

/**
 * @param {number}       t          - tiempo en segundos
 * @param {MatrixStack}  stack      - matriz stack (Parte A)
 * @param {Function}     drawObject - drawObject(modelMatrix, color)
 */
export function updateRobotArm(t, stack, drawObject) {

    const offsetX = -4.5;

    // ── BASE ──────────────────────────────────────────────────────────────────
    stack.loadIdentity();
    stack.translate([offsetX, -2.0, 0]);
    stack.scale([1.5, 0.25, 1.5]);
    drawObject(stack.getMatrix(), COLOR_BASE);

    // ── HOMBRO ────────────────────────────────────────────────────────────────
    stack.loadIdentity();
    stack.translate([offsetX, -1.875, 0]);

    stack.push();                                   // ← raíz del brazo

        stack.rotateZ(Math.sin(t) * 0.7);
        stack.translate([0, 0.7, 0]);
        stack.push();
            stack.scale([0.4, 1.4, 0.4]);
            drawObject(stack.getMatrix(), COLOR_HOMBRO);
        stack.pop();

        // ── CODO ──────────────────────────────────────────────────────────────
        stack.translate([0, 0.7, 0]);
        stack.rotateZ(Math.sin(t * 1.6 + 0.5) * 1.1);
        stack.translate([0, 0.55, 0]);
        stack.push();
            stack.scale([0.3, 1.1, 0.3]);
            drawObject(stack.getMatrix(), COLOR_CODO);
        stack.pop();

        // ── PINZA ─────────────────────────────────────────────────────────────
        stack.translate([0, 0.55, 0]);
        stack.rotateZ(Math.sin(t * 2.2 + 1.0) * 0.5);
        stack.translate([0, 0.22, 0]);
        stack.push();
            stack.scale([0.22, 0.44, 0.22]);
            drawObject(stack.getMatrix(), COLOR_PINZA);
        stack.pop();

    stack.pop();                                    // ← vuelve a raíz
}
