// A stand-in for the few parts of metal_stdlib the generated trail shaders use, so a C++ compiler can type-check
// the generated Metal and run it on the CPU (packages/compiler/test/trail.test.mjs). It is NOT Metal: the address
// space words are empty, half is float, and nothing here knows about the GPU. It checks that the translation is
// well-formed C++ and that the arrays reach the helpers that read them; real Metal is compiled on the Mac.
#pragma once
#include <cmath>
#define thread
#define device
#define constant const
struct float2 { float x, y; float2() : x(0), y(0) {} float2(float v) : x(v), y(v) {} float2(float a, float b) : x(a), y(b) {} };
struct float3 { float x, y, z; float3() : x(0), y(0), z(0) {} float3(float v) : x(v), y(v), z(v) {} float3(float a, float b, float c) : x(a), y(b), z(c) {} };
struct float4 { float x, y, z, w; float4() : x(0), y(0), z(0), w(0) {} float4(float v) : x(v), y(v), z(v), w(v) {} float4(float3 a, float b) : x(a.x), y(a.y), z(a.z), w(b) {} float4(float a, float b, float c, float d) : x(a), y(b), z(c), w(d) {} };
typedef float4 half4;
#define BIN2(op) inline float2 operator op(float2 a, float2 b) { return float2(a.x op b.x, a.y op b.y); } inline float2 operator op(float2 a, float b) { return float2(a.x op b, a.y op b); } inline float2 operator op(float a, float2 b) { return float2(a op b.x, a op b.y); }
BIN2(+) BIN2(-) BIN2(*) BIN2(/)
#define BIN3(op) inline float3 operator op(float3 a, float3 b) { return float3(a.x op b.x, a.y op b.y, a.z op b.z); } inline float3 operator op(float3 a, float b) { return float3(a.x op b, a.y op b, a.z op b); } inline float3 operator op(float a, float3 b) { return float3(a op b.x, a op b.y, a op b.z); }
BIN3(+) BIN3(-) BIN3(*) BIN3(/)
inline float2 operator-(float2 a) { return float2(-a.x, -a.y); }
inline float3 operator-(float3 a) { return float3(-a.x, -a.y, -a.z); }
// float only: an unsuffixed literal is a double in C++ and a float in Metal, so let it convert
inline float min(float a, float b) { return b < a ? b : a; }
inline float max(float a, float b) { return a < b ? b : a; }
inline float clamp(float x, float lo, float hi) { return min(max(x, lo), hi); }
inline float3 clamp(float3 x, float lo, float hi) { return float3(clamp(x.x, lo, hi), clamp(x.y, lo, hi), clamp(x.z, lo, hi)); }
inline float smoothstep(float e0, float e1, float x) { float t = clamp((x - e0) / (e1 - e0), 0.0f, 1.0f); return t * t * (3.0f - 2.0f * t); }
inline float dot(float2 a, float2 b) { return a.x * b.x + a.y * b.y; }
inline float dot(float3 a, float3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline float length(float2 a) { return std::sqrt(dot(a, a)); }
inline float length(float3 a) { return std::sqrt(dot(a, a)); }
inline float distance(float2 a, float2 b) { return length(a - b); }
