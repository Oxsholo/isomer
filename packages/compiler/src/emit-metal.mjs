// <name>.metal: the translated shader as a SwiftUI stitchable function.
import { generatedBy } from './banner.mjs';

export function emitMetal(spec, translated) {
  // math_mode(safe): the guards against undefined maths (max(d, 1e-30), the 0.5 pixel floor) assume IEEE arithmetic.
  // Metal compiles with fast math unless the target turns it off, and a Swift package cannot set that for its
  // consumer; this pragma keeps the arithmetic exact in this file whatever the setting. Library calls (max, sqrt,
  // exp) still take their fast versions under fast math; see swift/README.md.
  return `${generatedBy(spec, '//')}
#pragma METAL fp math_mode(safe)
#include <metal_stdlib>
#include <SwiftUI/SwiftUI.h>
using namespace metal;

${translated.msl}`;
}
