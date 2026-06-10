/**
 * main.js — Parte B: WebGPU + WGSL
 *
 * Equivalente a la Parte A (WebGL2) pero usando la API moderna:
 *   • GPURenderPipeline          ↔  gl.createProgram()
 *   • GPUBuffer (UNIFORM)        ↔  gl.uniform*()
 *   • BindGroup / BindGroupLayout ↔  gl.getUniformLocation()
 *   • GPUBuffer (VERTEX)         ↔  VAO + VBO
 *   • WGSL                       ↔  GLSL #version 300 es
 */

import { mat4 } from "https://cdn.jsdelivr.net/npm/gl-matrix@3.4.3/+esm";

import { shaderCode }                                  from "./shaders.js";
import { MatrixStack }                                 from "./matrixStack.js";
import { updateRobotArm }                              from "./robotArm.js";
import { updateSolarSystem }                           from "./solarSystem.js";
import {
    SCENE_BUFFER_SIZE,
    OBJECT_BUFFER_SIZE,
    writeSceneUniforms,
    writeObjectUniforms,
} from "./gpuHelpers.js";

// ─── 1. Canvas ────────────────────────────────────────────────────────────────
const canvas  = document.getElementById("gpuCanvas");
canvas.width  = window.innerWidth;
canvas.height = window.innerHeight;

// ─── 2. Inicializar WebGPU ────────────────────────────────────────────────────
if (!navigator.gpu) {
    document.getElementById("error").textContent =
        "❌ Tu navegador no soporta WebGPU. Usa Chrome 113+ o Edge 113+.";
    throw new Error("WebGPU no disponible");
}

const adapter = await navigator.gpu.requestAdapter();
if (!adapter) throw new Error("No se encontró adaptador GPU");

const device  = await adapter.requestDevice();
const context = canvas.getContext("webgpu");

const format  = navigator.gpu.getPreferredCanvasFormat();
context.configure({ device, format, alphaMode: "opaque" });

// ─── 3. Cubo con normales (idéntico al VBO de Parte A) ───────────────────────
//
//  Interleaved: [px,py,pz, nx,ny,nz, ...]
//  36 vértices × 6 floats × 4 bytes = 864 bytes

function face(p0, p1, p2, p3, n) {
    return [
        ...p0, ...n,  ...p1, ...n,  ...p2, ...n,
        ...p0, ...n,  ...p2, ...n,  ...p3, ...n,
    ];
}

const cubeData = new Float32Array([
    ...face([-0.5,-0.5, 0.5],[ 0.5,-0.5, 0.5],[ 0.5, 0.5, 0.5],[-0.5, 0.5, 0.5], [ 0, 0, 1]),
    ...face([ 0.5,-0.5,-0.5],[-0.5,-0.5,-0.5],[-0.5, 0.5,-0.5],[ 0.5, 0.5,-0.5], [ 0, 0,-1]),
    ...face([-0.5,-0.5,-0.5],[-0.5,-0.5, 0.5],[-0.5, 0.5, 0.5],[-0.5, 0.5,-0.5], [-1, 0, 0]),
    ...face([ 0.5,-0.5, 0.5],[ 0.5,-0.5,-0.5],[ 0.5, 0.5,-0.5],[ 0.5, 0.5, 0.5], [ 1, 0, 0]),
    ...face([-0.5, 0.5, 0.5],[ 0.5, 0.5, 0.5],[ 0.5, 0.5,-0.5],[-0.5, 0.5,-0.5], [ 0, 1, 0]),
    ...face([-0.5,-0.5,-0.5],[ 0.5,-0.5,-0.5],[ 0.5,-0.5, 0.5],[-0.5,-0.5, 0.5], [ 0,-1, 0]),
]);

const vertexBuffer = device.createBuffer({
    label: "cubo-vertices",
    size:  cubeData.byteLength,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
});
device.queue.writeBuffer(vertexBuffer, 0, cubeData);

// ─── 4. Shader module ─────────────────────────────────────────────────────────
const shaderModule = device.createShaderModule({
    label: "phong-blinnphong",
    code:  shaderCode,
});

// ─── 5. Bind Group Layouts ───────────────────────────────────────────────────
//
//  group(0) — SceneUniforms:  view, projection, luz, cámara
//  group(1) — ObjectUniforms: model, normalMatrix, color

const sceneBGL = device.createBindGroupLayout({
    label:   "scene-bgl",
    entries: [{
        binding:    0,
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
        buffer:     { type: "uniform" },
    }],
});

const objectBGL = device.createBindGroupLayout({
    label:   "object-bgl",
    entries: [{
        binding:    0,
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
        buffer:     { type: "uniform" },
    }],
});

// ─── 6. Render Pipeline ───────────────────────────────────────────────────────
const pipeline = device.createRenderPipeline({
    label:  "phong-pipeline",
    layout: device.createPipelineLayout({
        bindGroupLayouts: [sceneBGL, objectBGL],
    }),
    vertex: {
        module:     shaderModule,
        entryPoint: "vs_main",
        buffers: [{
            arrayStride: 6 * 4,              // 6 floats × 4 bytes
            attributes: [
                { shaderLocation: 0, offset: 0,      format: "float32x3" }, // position
                { shaderLocation: 1, offset: 3 * 4,  format: "float32x3" }, // normal
            ],
        }],
    },
    fragment: {
        module:     shaderModule,
        entryPoint: "fs_main",
        targets:    [{ format }],
    },
    primitive: {
        topology:  "triangle-list",
        cullMode:  "back",
    },
    depthStencil: {
        format:            "depth24plus",
        depthWriteEnabled: true,
        depthCompare:      "less",
    },
});

// ─── 7. Depth texture ────────────────────────────────────────────────────────
const depthTexture = device.createTexture({
    size:   [canvas.width, canvas.height],
    format: "depth24plus",
    usage:  GPUTextureUsage.RENDER_ATTACHMENT,
});

// ─── 8. Uniform buffers ──────────────────────────────────────────────────────

// SceneUniforms — uno por frame
const sceneBuffer = device.createBuffer({
    label: "scene-uniforms",
    size:  SCENE_BUFFER_SIZE,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
});

const sceneBindGroup = device.createBindGroup({
    label:  "scene-bg",
    layout: sceneBGL,
    entries: [{ binding: 0, resource: { buffer: sceneBuffer } }],
});

// ObjectUniforms — uno por objeto dibujado por frame.
// Pre-creamos un pool de 16 buffers para reutilizarlos sin re-alocar.
const MAX_OBJECTS   = 16;
const objectBuffers = Array.from({ length: MAX_OBJECTS }, (_, i) =>
    device.createBuffer({
        label: `object-uniforms-${i}`,
        size:  OBJECT_BUFFER_SIZE,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    })
);
const objectBindGroups = objectBuffers.map(buf =>
    device.createBindGroup({
        layout:  objectBGL,
        entries: [{ binding: 0, resource: { buffer: buf } }],
    })
);

// ─── 9. Matrices de escena ────────────────────────────────────────────────────
const CAM_POS = [0, 2, 10];

const viewMatrix = mat4.create();
mat4.lookAt(viewMatrix, CAM_POS, [0, 0, 0], [0, 1, 0]);

const projMatrix = mat4.create();
mat4.perspective(projMatrix, Math.PI / 4, canvas.width / canvas.height, 0.1, 100);

const LIGHT_POS   = [4, 6, 5];
const LIGHT_COLOR = [1, 1, 1];
const SHININESS   = 64;

// ─── 10. Matrix Stack ─────────────────────────────────────────────────────────
const stack = new MatrixStack();

// ─── 11. Render loop ─────────────────────────────────────────────────────────

// objectIndex se reinicia cada frame para reutilizar el pool de buffers
let objectIndex = 0;

/**
 * drawObject(modelMatrix, color)
 *
 * Escribe ObjectUniforms en el siguiente buffer del pool,
 * setea el bind group y emite el draw call.
 */
function makeDrawObject(passEncoder) {
    objectIndex = 0;
    return function drawObject(modelMatrix, color) {
        if (objectIndex >= MAX_OBJECTS) {
            console.warn("Pool de object buffers agotado");
            return;
        }
        const buf = objectBuffers[objectIndex];
        const bg  = objectBindGroups[objectIndex];
        objectIndex++;

        // Escribir uniforms del objeto
        const objData = new ArrayBuffer(OBJECT_BUFFER_SIZE);
        writeObjectUniforms(objData, modelMatrix, color);
        device.queue.writeBuffer(buf, 0, objData);

        // Bind group 1 = object uniforms
        passEncoder.setBindGroup(1, bg);
        passEncoder.draw(36);   // 36 vértices = 12 triángulos = cubo
    };
}

function render(timeMs) {

    const t = timeMs * 0.001;   // segundos

    // ── Actualizar SceneUniforms ──────────────────────────────────────────────
    const sceneData = new ArrayBuffer(SCENE_BUFFER_SIZE);
    writeSceneUniforms(
        sceneData,
        viewMatrix, projMatrix,
        LIGHT_POS, LIGHT_COLOR, CAM_POS,
        SHININESS
    );
    device.queue.writeBuffer(sceneBuffer, 0, sceneData);

    // ── Command encoder + render pass ─────────────────────────────────────────
    const encoder = device.createCommandEncoder({ label: "frame" });

    const pass = encoder.beginRenderPass({
        colorAttachments: [{
            view:       context.getCurrentTexture().createView(),
            clearValue: { r: 0.06, g: 0.06, b: 0.10, a: 1 },
            loadOp:     "clear",
            storeOp:    "store",
        }],
        depthStencilAttachment: {
            view:              depthTexture.createView(),
            depthClearValue:   1.0,
            depthLoadOp:       "clear",
            depthStoreOp:      "store",
        },
    });

    pass.setPipeline(pipeline);
    pass.setVertexBuffer(0, vertexBuffer);
    pass.setBindGroup(0, sceneBindGroup);   // group(0) = scene

    const drawObject = makeDrawObject(pass);

    // ── Brazo de robot ────────────────────────────────────────────────────────
    updateRobotArm(t, stack, drawObject);

    // ── Sistema solar ─────────────────────────────────────────────────────────
    updateSolarSystem(t, drawObject);

    pass.end();
    device.queue.submit([encoder.finish()]);

    requestAnimationFrame(render);
}

requestAnimationFrame(render);
