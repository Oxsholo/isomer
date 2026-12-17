# Spring parity: spring.js vs Apple's Spring

`SpringRef.swift` evaluates SwiftUI's `Spring(mass:stiffness:damping:allowOverDamping: true)` with
`value(target:initialVelocity:time:)` and `velocity(target:initialVelocity:time:)`.
`spring-parity.mjs` evaluates `packages/runtime-web/spring.js` with the same arguments. Both print
`<t> <value> <velocity>` per line. The comparison is numeric (default tolerance 1e-6), not a text diff,
because the last printed digit can round differently.

## On the Mac (Swift side)

Copy or rsync this folder, then from `packages/checker/spring/`:

```sh
mkdir -p /tmp/isomer-spring
T=0,0.01,0.05,0.08,0.16,0.25,0.3,0.4,0.6,1,2
swift SpringRef.swift 600 0.9 1 0.92 0 $T          > /tmp/isomer-spring/swift-down.txt   # press down spring, from rest
swift SpringRef.swift 220 0.55 0.92 1 -0.58 $T     > /tmp/isomer-spring/swift-up.txt     # press up spring, carried velocity
swift SpringRef.swift 300 1 1 0 2 $T               > /tmp/isomer-spring/swift-crit.txt   # critically damped, v0 != 0
swift SpringRef.swift 150 2.5 1 0 -3 $T            > /tmp/isomer-spring/swift-over.txt   # over-damped, v0 != 0
swift SpringRef.swift press 600 0.9 220 0.55 0.92 0.25 $T > /tmp/isomer-spring/swift-press.txt   # the whole press curve
swift SpringRef.swift press 600 0.9 220 0.55 0.92 0.08 $T > /tmp/isomer-spring/swift-quick.txt   # quick tap, large carried velocity
```

## On the Linux machine (compare)

Copy `/tmp/isomer-spring/` from the Mac to the same path on the Linux machine, then from `packages/checker/spring/`:

```sh
T=0,0.01,0.05,0.08,0.16,0.25,0.3,0.4,0.6,1,2
node spring-parity.mjs 600 0.9 1 0.92 0 $T      --compare /tmp/isomer-spring/swift-down.txt
node spring-parity.mjs 220 0.55 0.92 1 -0.58 $T --compare /tmp/isomer-spring/swift-up.txt
node spring-parity.mjs 300 1 1 0 2 $T           --compare /tmp/isomer-spring/swift-crit.txt
node spring-parity.mjs 150 2.5 1 0 -3 $T        --compare /tmp/isomer-spring/swift-over.txt
node spring-parity.mjs press 600 0.9 220 0.55 0.92 0.25 $T --compare /tmp/isomer-spring/swift-press.txt
node spring-parity.mjs press 600 0.9 220 0.55 0.92 0.08 $T --compare /tmp/isomer-spring/swift-quick.txt
```

Each prints per-row differences and ends with `PASS` or `FAIL` (exit code 1 on fail). Without
`--compare` it prints the same three columns as the Swift script, so `node spring-parity.mjs ... > js.txt`
works too.

## What a failure means

- Velocity sign or scale wrong in the up rows only: Apple's `initialVelocity` is not in value units per
  second as assumed. Fix the conversion in `PressView.swift` and `press.js` together.
- Over-damped rows wrong, others fine: `allowOverDamping` was not honoured (Apple treats ratio > 1 as critical).
- Everything off by a constant: `value(target:)` is not measured from 0; recheck the `from +` shift.
