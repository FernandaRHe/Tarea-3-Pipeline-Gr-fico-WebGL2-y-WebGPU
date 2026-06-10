import { mat3, mat4 } from "https://cdn.jsdelivr.net/npm/gl-matrix@3.4.3/+esm";

// ─── Tamaños de los uniform buffers (deben coincidir con WGSL) ────────────────

// SceneUniforms: view(64) + proj(64) + lightPos(12+4) + lightColor(12+4) + viewPos(12) + shininess(4) = 176
export const SCENE_BUFFER_SIZE  = 176;

// ObjectUniforms: model(64) + normalMatrix(3×16=48) + padNM(12) + color(12) + pad(4) = 128
//   WGSL mat3x3<f32> ocupa 3 columnas de vec4 = 48 bytes
//   _padNM añade 12 bytes para que 'color' caiga en offset 128 — ver abajo
//   model(64) + normalMatrix(48) + _padNM(12) + color(12) + _pad2(4) = 140 → redondeamos a 144
export const OBJECT_BUFFER_SIZE = 144;

/**
 * Escribe SceneUniforms en un Float32Array de 176 bytes.
 *   offset 0   → view        (mat4, 16 f32)
 *   offset 64  → projection  (mat4, 16 f32)
 *   offset 128 → lightPos    (vec3 + pad, 4 f32)
 *   offset 144 → lightColor  (vec3 + pad, 4 f32)
 *   offset 160 → viewPos     (vec3, 3 f32)
 *   offset 172 → shininess   (f32)
 */
export function writeSceneUniforms(buffer, view, projection, lightPos, lightColor, viewPos, shininess) {
    const f = new Float32Array(buffer);
    f.set(view,       0);          // offset  0 bytes / float index 0
    f.set(projection, 16);         // offset 64 bytes / float index 16
    f.set(lightPos,   32); f[35] = 0;   // offset 128 / index 32  (+pad)
    f.set(lightColor, 36); f[39] = 0;   // offset 144 / index 36  (+pad)
    f.set(viewPos,    40);              // offset 160 / index 40
    f[43] = shininess;                  // offset 172 / index 43
}

/**
 * Escribe ObjectUniforms en un Float32Array de 144 bytes.
 *
 *   offset   0 → model        (mat4, 64 bytes)
 *   offset  64 → normalMatrix (mat3 en 3×vec4 = 48 bytes)
 *   offset 112 → _padNM       (12 bytes — relleno)
 *   offset 124 → color        (vec3, 12 bytes)
 *   offset 136 → _pad2        (4 bytes)
 *
 * WGSL representa mat3x3<f32> como 3 columnas de vec4<f32> (stride 16 bytes/columna).
 * gl-matrix.mat3 es column-major con stride 3 floats/columna.
 * → Debemos copiar columna a columna con padding.
 */
export function writeObjectUniforms(buffer, modelMatrix, color) {
    const f = new Float32Array(buffer);

    // model — 16 floats a partir del índice 0
    f.set(modelMatrix, 0);

    // normalMatrix = transpose(inverse(model))
    const nm = mat3.create();
    mat3.normalFromMat4(nm, modelMatrix);

    // Copiar col0 en [16..18], col1 en [20..22], col2 en [24..26]
    // (índice 16 = byte 64, stride 4 floats por columna)
    f[16] = nm[0]; f[17] = nm[1]; f[18] = nm[2]; f[19] = 0;   // col 0 + pad
    f[20] = nm[3]; f[21] = nm[4]; f[22] = nm[5]; f[23] = 0;   // col 1 + pad
    f[24] = nm[6]; f[25] = nm[7]; f[26] = nm[8]; f[27] = 0;   // col 2 + pad

    // _padNM: índices 28-30 (offset 112-123)
    f[28] = 0; f[29] = 0; f[30] = 0;

    // padding implícito WGSL: índice 31 (offset 124-127)
    // → color necesita alineación 16 → offset 128
    f[31] = 0;

    // color: índices 32-34 (offset 128-139)
    f[32] = color[0]; f[33] = color[1]; f[34] = color[2];

    // _pad2: índice 35 (offset 140-143)
    f[35] = 0;
}
