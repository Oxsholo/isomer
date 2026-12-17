#pragma METAL fp math_mode(safe)
#include <metal_stdlib>
#include <SwiftUI/SwiftUI.h>
using namespace metal;

// Hand port of aurora.glsl. vecN -> floatN, position is points with y down (flipped to y up).
static float ah(float2 p) {
    uint2 q = uint2(int2(p) + int2(16384));
    q = q * 1664525u + 1013904223u;
    q.x += q.y * 1664525u; q.y += q.x * 1664525u;
    q = q ^ (q >> 16u);
    q.x += q.y * 1664525u; q.y += q.x * 1664525u;
    q = q ^ (q >> 16u);
    return float(q.x) * (1.0 / 4294967296.0);
}
static float avnoise(float2 p) {
    float2 i = floor(p);
    float2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = ah(i), b = ah(i + float2(1.0, 0.0)), c = ah(i + float2(0.0, 1.0)), d = ah(i + float2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
static float afbm(float2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * avnoise(p); p = p * 2.03 + float2(1.7, 9.2); a *= 0.5; }
    return v;
}
[[ stitchable ]] half4 aurora(float2 position, half4 color, float2 size, float t,
                              float3 c0, float3 c1, float3 c2, float amplitude, float speed, float blend) {
    float2 uv = position / size;
    uv.y = 1.0 - uv.y;
    float tt = t * speed;
    float h = afbm(float2(uv.x * 1.5 + tt * 0.15, tt * 0.08));
    float center = 0.55 + (h - 0.5) * amplitude;
    float d = uv.y - center;
    float glow = exp(-d * d * 28.0) * 0.9 + exp(-d * d * 4.0) * 0.25;
    float shimmer = afbm(float2(uv.x * 6.0 - tt * 0.4, uv.y * 3.0 + tt * 0.2));
    glow *= 0.65 + 0.7 * shimmer;
    float mixr = clamp(uv.x + 0.25 * sin(tt * 0.5 + uv.y * 4.0), 0.0, 1.0);
    float3 col = mix(c0, c1, mixr);
    col = mix(col, c2, smoothstep(0.35, 0.8, h));
    float a = clamp(glow * blend, 0.0, 1.0);
    return half4(half3(col * a), half(a));
}
