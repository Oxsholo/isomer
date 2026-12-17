// Compiler helpers go through the same GLSL checks and Metal rewriter as the effect source.
// Keep the spring's operations in the order used by packages/runtime-web/spring.js:
// mass 1, from 0, to 1, initial velocity 0, including its critical tolerance and slow root.
import { imageHelpers } from './emit-image.mjs';

export const SPRING_HELPER = `highp float isomer_spring(highp float t, highp float stiffness, highp float dampingRatio) {
    // isomer: requires stiffness > 0, dampingRatio >= 0
    if (t <= 0.0) return 0.0;
    highp float x0 = -1.0;
    highp float v0 = 0.0;
    highp float w0 = sqrt(stiffness / 1.0);
    highp float z = dampingRatio;
    highp float q = z > 1.0 ? sqrt(z * z - 1.0) : 0.0; // isomer: checked the sqrt is taken only for z > 1
    highp float rate = z > 1.0 ? w0 / (z + q) : z * w0;
    if (isinf(t) || exp(-rate * t) == 0.0) return 1.0;
    highp float x;
    if (abs(z - 1.0) < 1e-9) {
        highp float e = exp(-w0 * t), b = v0 + w0 * x0;
        x = e * (x0 + b * t);
    } else if (z < 1.0) {
        highp float a = z * w0, wd = w0 * sqrt(1.0 - z * z); // isomer: checked reached only for z < 1, and z >= 0 is a precondition the build checks at every call
        highp float e = exp(-a * t), c = cos(wd * t), s = sin(wd * t);
        x = e * (x0 * c + ((v0 + a * x0) / wd) * s); // isomer: checked wd is w0 sqrt(1 - z z): z < 1 in this branch, and w0 > 0 because stiffness > 0 is checked at every call
    } else {
        highp float r1 = -w0 / (z + q), r2 = -w0 * (z + q); // isomer: checked this branch runs only for z > 1, after the z = 1 and z < 1 cases, so z + q is above 1
        highp float c2 = (v0 - r1 * x0) / (r2 - r1), c1 = x0 - c2; // isomer: checked r2 - r1 is w0 (1 / (z + q) - (z + q)): z + q > 1 because z > 1 here, and w0 > 0 because stiffness > 0 is checked at every call
        highp float e1 = exp(r1 * t), e2 = exp(r2 * t);
        x = c1 * e1 + c2 * e2;
    }
    return 1.0 + x;
}

`;

// The pointer trail (live.inputs.trail). The arrays themselves are host-supplied globals: the web runtime declares
// `uniform vec2 isomer_trail[N]; uniform float isomer_trailT[N];` and Metal receives them as the entry's device
// arrays (see TRAIL_NAMES in glsl-to-msl.mjs). Everything here is ordinary shader source, so it goes through the
// same checks and the same Metal rewriter as the effect's own functions.
export const trailHelper = ({ samples }) => `// isomer trail: the pointer's last ${samples} positions, newest first, and how many seconds ago each was recorded.
// Positions are 0..1 of the view with y up, like uv. An unused slot is (-1, -1) and 1e9 seconds. The host declares
//   uniform vec2 isomer_trail[${samples}]; uniform float isomer_trailT[${samples}];
const int isomer_trail_count = ${samples};
// 0..1: how much a stroke through the samples has wiped p. The stroke is as wide as 2 * radius (full strength inside
// radius / 2, soft out to radius) and fades out over decay seconds (radius and decay above 0). Neighbouring samples
// are joined into one continuous stroke unless 0.1 s or more separate them (a lift and a new touch). Distances are
// measured after multiplying the difference by scale, so scale = the size in points gives a radius in points.
highp float isomer_trailFieldScaled(highp vec2 p, highp vec2 scale, highp float radius, highp float decay) {
    highp float life = max(decay, 0.0001);
    highp float best = 0.0;
    for (int i = 0; i < isomer_trail_count; i++) {
        highp float age = isomer_trailT[i];
        if (age < 100000000.0) {
            highp vec2 a = isomer_trail[i];
            highp vec2 pa = (p - a) * scale;
            highp float dab = 1.0 - smoothstep(0.5 * radius, radius, length(pa));
            best = max(best, dab * (1.0 - smoothstep(0.0, life, age)));
            if (i + 1 < isomer_trail_count) {
                highp float older = isomer_trailT[i + 1];
                if (older < 100000000.0 && older - age < 0.1) {
                    highp vec2 ba = (isomer_trail[i + 1] - a) * scale;
                    highp float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.000001), 0.0, 1.0);
                    highp float stroke = 1.0 - smoothstep(0.5 * radius, radius, length(pa - ba * h));
                    best = max(best, stroke * (1.0 - smoothstep(0.0, life, mix(age, older, h))));
                }
            }
        }
    }
    return best;
}
// The same with p, radius and decay in uv units (a circle in uv is an ellipse on a tall view; see isomer_trailFieldScaled).
highp float isomer_trailField(highp vec2 p, highp float radius, highp float decay) {
    return isomer_trailFieldScaled(p, vec2(1.0), radius, decay);
}

`;

export function shaderHelpers(spec) {
  return (spec.helpers?.includes('spring') ? SPRING_HELPER : '') + imageHelpers(spec) + (spec.live?.trail ? trailHelper(spec.live.trail) : '');
}

export function shaderSource(spec) {
  return shaderHelpers(spec) + spec.source;
}
