// ============================================================
//  shaders.js — WGSL para Parte B (WebGPU)
//
//  Uniform layouts (coinciden con los structs WGSL):
//
//  SceneUniforms  (group 0, binding 0)  — actualizado 1×/frame
//    mat4  view          offset   0  (64 bytes)
//    mat4  projection    offset  64  (64 bytes)
//    vec3  lightPos      offset 128  (12 bytes) + f32 pad
//    vec3  lightColor    offset 144  (12 bytes) + f32 pad
//    vec3  viewPos       offset 160  (12 bytes)
//    f32   shininess     offset 172  ( 4 bytes)
//    Total: 176 bytes
//
//  ObjectUniforms (group 1, binding 0)  — actualizado por objeto
//    mat4  model         offset   0  (64 bytes)
//    mat3  normalMatrix  offset  64  (48 bytes — 3×vec4 WGSL)
//    vec3  _padNM        offset 112  (12 bytes relleno explícito)
//    [padding implícito] offset 124  ( 4 bytes — WGSL alinea color a 16)
//    vec3  color         offset 128  (12 bytes)
//    f32   _pad2         offset 140  ( 4 bytes)
//    Total: 144 bytes
// ============================================================

export const shaderCode = /* wgsl */`

// ── Structs de uniforms ───────────────────────────────────────────────────────

struct SceneUniforms {
    view       : mat4x4<f32>,
    projection : mat4x4<f32>,
    lightPos   : vec3<f32>,
    _pad0      : f32,
    lightColor : vec3<f32>,
    _pad1      : f32,
    viewPos    : vec3<f32>,
    shininess  : f32,
};

struct ObjectUniforms {
    model        : mat4x4<f32>,   // offset   0, 64 bytes
    normalMatrix : mat3x3<f32>,   // offset  64, 48 bytes (3 col × vec4)
    _padNM       : vec3<f32>,     // offset 112, 12 bytes (relleno explícito)
    // 4 bytes de padding implícito aquí (offset 124) → color alineado a 16
    color        : vec3<f32>,     // offset 128, 12 bytes
    _pad2        : f32,           // offset 140,  4 bytes
};                                // total: 144 bytes

// ── Bind groups ───────────────────────────────────────────────────────────────

@group(0) @binding(0) var<uniform> scene  : SceneUniforms;
@group(1) @binding(0) var<uniform> object : ObjectUniforms;

// ── Vertex shader ─────────────────────────────────────────────────────────────

struct VertexInput {
    @location(0) position : vec3<f32>,
    @location(1) normal   : vec3<f32>,
};

struct VertexOutput {
    @builtin(position) clipPos      : vec4<f32>,
    @location(0)       fragPosWorld : vec3<f32>,
    @location(1)       normalWorld  : vec3<f32>,
};

@vertex
fn vs_main(in: VertexInput) -> VertexOutput {
    var out: VertexOutput;

    let worldPos     = object.model * vec4<f32>(in.position, 1.0);
    out.fragPosWorld = worldPos.xyz;
    out.normalWorld  = normalize(object.normalMatrix * in.normal);
    out.clipPos      = scene.projection * scene.view * worldPos;

    return out;
}

// ── Fragment shader — Phong difusa + Blinn-Phong especular ────────────────────

@fragment
fn fs_main(in: VertexOutput) -> @location(0) vec4<f32> {

    let N = normalize(in.normalWorld);
    let L = normalize(scene.lightPos  - in.fragPosWorld);
    let V = normalize(scene.viewPos   - in.fragPosWorld);
    let H = normalize(L + V);                       // half-vector Blinn-Phong

    // Ambiental
    let ka      = 0.18;
    let ambient = ka * scene.lightColor * object.color;

    // Difusa (Phong / Lambertiana)
    let kd      = 0.72;
    let diff    = max(dot(N, L), 0.0);
    let diffuse = kd * diff * scene.lightColor * object.color;

    // Especular Blinn-Phong
    let ks       = 0.55;
    let spec     = pow(max(dot(N, H), 0.0), scene.shininess);
    let specular = ks * spec * scene.lightColor;

    let result = ambient + diffuse + specular;
    return vec4<f32>(result, 1.0);
}
`;
