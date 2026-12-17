#pragma METAL fp math_mode(safe)
#include <metal_stdlib>
#include <SwiftUI/SwiftUI.h>
using namespace metal;

// Twin of packages/checker/web/fixtures/webgl-gate.html. position is in points, origin top-left
// (WebGL's gl_FragCoord is bottom-left: the compiler flips y).
[[ stitchable ]] half4 gate(float2 position, half4 color, float2 size, float t) {
    float2 uv = position / size;
    uv.y = 1.0 - uv.y;
    return half4(half(uv.x), half(uv.y), half(0.5 + 0.5 * sin(t)), 1.0h);
}
