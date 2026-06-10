import { mat4, mat3, vec3 } from "https://cdn.jsdelivr.net/npm/gl-matrix@3.4.3/+esm";

import { vertexShaderSource, fragmentShaderSource } from "./shaders.js";
import { MatrixStack } from "./matrixStack.js";
import { updateRobotArm } from "./robotArm.js";
import { updateSolarSystem } from "./solarSystem.js";

// ─── Canvas ───────────────────────────────────────────────────────────────────
const canvas = document.getElementById("glCanvas");
canvas.width  = window.innerWidth;
canvas.height = window.innerHeight;

const gl = canvas.getContext("webgl2");
if (!gl) { alert("Tu navegador no soporta WebGL2"); }

gl.enable(gl.DEPTH_TEST);
gl.viewport(0, 0, canvas.width, canvas.height);

// ─── Shaders ──────────────────────────────────────────────────────────────────
function createShader(type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        console.error("Shader error:", gl.getShaderInfoLog(s));
    return s;
}

const vs = createShader(gl.VERTEX_SHADER,   vertexShaderSource);
const fs = createShader(gl.FRAGMENT_SHADER, fragmentShaderSource);

const program = gl.createProgram();
gl.attachShader(program, vs);
gl.attachShader(program, fs);
gl.linkProgram(program);
if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    console.error("Program link error:", gl.getProgramInfoLog(program));
gl.useProgram(program);

// ─── Cubo con normales ────────────────────────────────────────────────────────
//
//  Cada cara tiene su propia normal. Alternamos posición (3 floats) y normal (3 floats)
//  en el mismo buffer: [px, py, pz, nx, ny, nz, ...]
//
//  6 caras × 2 triángulos × 3 vértices = 36 vértices
//
const STRIDE = 6 * Float32Array.BYTES_PER_ELEMENT;

function face(p0,p1,p2,p3, n) {
    // Dos triángulos: p0-p1-p2, p0-p2-p3
    return [
        ...p0, ...n,
        ...p1, ...n,
        ...p2, ...n,
        ...p0, ...n,
        ...p2, ...n,
        ...p3, ...n,
    ];
}

/* eslint-disable no-multi-spaces */
const cubeData = new Float32Array([
    // Frente   +Z
    ...face([-0.5,-0.5, 0.5],[0.5,-0.5, 0.5],[0.5, 0.5, 0.5],[-0.5, 0.5, 0.5], [0,0, 1]),
    // Atrás    -Z
    ...face([ 0.5,-0.5,-0.5],[-0.5,-0.5,-0.5],[-0.5, 0.5,-0.5],[0.5, 0.5,-0.5], [0,0,-1]),
    // Izquierda -X
    ...face([-0.5,-0.5,-0.5],[-0.5,-0.5, 0.5],[-0.5, 0.5, 0.5],[-0.5, 0.5,-0.5], [-1,0,0]),
    // Derecha   +X
    ...face([ 0.5,-0.5, 0.5],[ 0.5,-0.5,-0.5],[ 0.5, 0.5,-0.5],[ 0.5, 0.5, 0.5], [1,0,0]),
    // Arriba    +Y
    ...face([-0.5, 0.5, 0.5],[ 0.5, 0.5, 0.5],[ 0.5, 0.5,-0.5],[-0.5, 0.5,-0.5], [0,1,0]),
    // Abajo     -Y
    ...face([-0.5,-0.5,-0.5],[ 0.5,-0.5,-0.5],[ 0.5,-0.5, 0.5],[-0.5,-0.5, 0.5], [0,-1,0]),
]);

const vao = gl.createVertexArray();
gl.bindVertexArray(vao);

const vbo = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
gl.bufferData(gl.ARRAY_BUFFER, cubeData, gl.STATIC_DRAW);

// aPosition — offset 0
const posLoc = gl.getAttribLocation(program, "aPosition");
gl.enableVertexAttribArray(posLoc);
gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, STRIDE, 0);

// aNormal — offset de 3 floats
const normLoc = gl.getAttribLocation(program, "aNormal");
gl.enableVertexAttribArray(normLoc);
gl.vertexAttribPointer(normLoc, 3, gl.FLOAT, false, STRIDE, 3 * Float32Array.BYTES_PER_ELEMENT);

// ─── Uniforms ─────────────────────────────────────────────────────────────────
const uniforms = {
    uModel:        gl.getUniformLocation(program, "uModel"),
    uView:         gl.getUniformLocation(program, "uView"),
    uProjection:   gl.getUniformLocation(program, "uProjection"),
    uNormalMatrix: gl.getUniformLocation(program, "uNormalMatrix"),
    uColor:        gl.getUniformLocation(program, "uColor"),
    uShininess:    gl.getUniformLocation(program, "uShininess"),
    uLightPos:     gl.getUniformLocation(program, "uLightPos"),
    uLightColor:   gl.getUniformLocation(program, "uLightColor"),
    uViewPos:      gl.getUniformLocation(program, "uViewPos"),
};

// ─── Matrices de vista y proyección ──────────────────────────────────────────
const CAM_POS = [0, 2, 10];

const view = mat4.create();
mat4.lookAt(view, CAM_POS, [0, 0, 0], [0, 1, 0]);

const projection = mat4.create();
mat4.perspective(projection, Math.PI / 4, canvas.width / canvas.height, 0.1, 100);

// ─── Luz ──────────────────────────────────────────────────────────────────────
gl.uniform3fv(uniforms.uLightPos,   [4, 6, 5]);
gl.uniform3fv(uniforms.uLightColor, [1, 1, 1]);
gl.uniform3fv(uniforms.uViewPos,    CAM_POS);
gl.uniform1f (uniforms.uShininess,  64.0);

// ─── Matrix stack ─────────────────────────────────────────────────────────────
const stack = new MatrixStack();

// ─── Helper: calcula y sube uNormalMatrix para un uModel dado ─────────────────
//
//   uNormalMatrix = mat3( transpose( inverse( uModel ) ) )
//   Se hace en CPU para evitar costo en el shader.
//
export function uploadNormalMatrix(gl, uniforms, modelMatrix) {
    const nm  = mat3.create();
    mat3.normalFromMat4(nm, modelMatrix);   // gl-matrix hace transpose(inverse) internamente
    gl.uniformMatrix3fv(uniforms.uNormalMatrix, false, nm);
}

// ─── Render loop ──────────────────────────────────────────────────────────────
function render(time) {
    gl.clearColor(0.06, 0.06, 0.10, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.useProgram(program);
    gl.uniformMatrix4fv(uniforms.uView,       false, view);
    gl.uniformMatrix4fv(uniforms.uProjection, false, projection);

    // ── Brazo de robot (lado izquierdo) ──────────────────────────────────────
    //   Lo desplazamos a la izquierda para que no solape con el sistema solar
    updateRobotArm(time, gl, program, vao, uniforms, mat4, stack);

    // ── Sistema solar (lado derecho) ─────────────────────────────────────────
    updateSolarSystem(time, gl, program, vao, uniforms, mat4);

    requestAnimationFrame(render);
}

requestAnimationFrame(render);