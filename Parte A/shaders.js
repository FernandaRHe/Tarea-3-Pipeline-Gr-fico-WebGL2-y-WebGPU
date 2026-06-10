export const vertexShaderSource = `#version 300 es

in vec3 aPosition;
in vec3 aNormal;

uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProjection;
uniform mat3 uNormalMatrix;   // transpose(inverse(uModel)) — para transformar normales

out vec3 vNormalWorld;
out vec3 vFragPosWorld;

void main() {
    vec4 worldPos   = uModel * vec4(aPosition, 1.0);
    vFragPosWorld   = worldPos.xyz;
    vNormalWorld    = normalize(uNormalMatrix * aNormal);
    gl_Position     = uProjection * uView * worldPos;
}
`;

export const fragmentShaderSource = `#version 300 es

precision mediump float;

in vec3 vNormalWorld;
in vec3 vFragPosWorld;

// Material
uniform vec3  uColor;           // color base del objeto
uniform float uShininess;       // exponente especular

// Luz puntual única (world space)
uniform vec3  uLightPos;
uniform vec3  uLightColor;
uniform vec3  uViewPos;         // posición de la cámara

out vec4 fragColor;

void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 L = normalize(uLightPos - vFragPosWorld);
    vec3 V = normalize(uViewPos  - vFragPosWorld);
    vec3 H = normalize(L + V);              // half-vector Blinn-Phong

    // ── Componente ambiental ──────────────────────────
    float ka     = 0.18;
    vec3  ambient = ka * uLightColor * uColor;

    // ── Componente difusa (Phong / Lambertiana) ───────
    float kd      = 0.72;
    float diff    = max(dot(N, L), 0.0);
    vec3  diffuse = kd * diff * uLightColor * uColor;

    // ── Componente especular (Blinn-Phong) ────────────
    float ks       = 0.55;
    float spec     = pow(max(dot(N, H), 0.0), uShininess);
    vec3  specular = ks * spec * uLightColor;   // especular usa color de la luz

    vec3 result = ambient + diffuse + specular;
    fragColor   = vec4(result, 1.0);
}
`;