import SwiftUI

/// Builds an effect's generated SwiftUI view (Sources/Generated/<Name>View.swift) at one frame. Every call labels
/// each parameter of the generated init, in order, reading floats with `k.f` and colours with `k.c` from the knob or
/// input of the same name (scene views such as Swing take Doubles, read with `k.d`, and `t: nil` when `k.sceneClock`). scripts/gen-catalog.mjs checks these calls against the generated inits, and only puts an
/// effect in the catalog once it has a case here. Keep this switch first in the file.
enum EffectRenderer {
    static func view(_ name: String, t: Float, _ k: KnobReader) -> AnyView {
        switch name {
        case "ember":
            return AnyView(EmberView(t: t, accent: k.c("accent"), intensity: k.f("intensity"), horizon: k.f("horizon"),
                                     speed: k.f("speed"), grain: k.f("grain"), whiteHot: k.f("whiteHot"),
                                     falloff: k.f("falloff"), rimLight: k.f("rimLight"), planetSize: k.f("planetSize"),
                                     rays: k.f("rays"), px: k.f("px"), py: k.f("py")))
        case "shallows":
            return AnyView(ShallowsView(t: t, tiltX: k.f("tiltX"), tiltY: k.f("tiltY"), accent: k.c("accent"),
                                        base: k.c("base"), cellSize: k.f("cellSize"), focus: k.f("focus"),
                                        speed: k.f("speed"), depth: k.f("depth")))
        case "komorebi":
            return AnyView(KomorebiView(t: t, paper: k.c("paper"), shadow: k.c("shadow"), warmth: k.f("warmth"),
                                        leafDensity: k.f("leafDensity"), swaySpeed: k.f("swaySpeed"),
                                        softness: k.f("softness"), px: k.f("px"), py: k.f("py")))
        case "glasscast":
            return AnyView(GlasscastView(t: t, px: k.f("px"), py: k.f("py"), cardX: k.f("cardX"), cardY: k.f("cardY"),
                                         cardW: k.f("cardW"), cardH: k.f("cardH"), cornerRadius: k.f("cornerRadius"),
                                         tableColor: k.c("tableColor"), lightColor: k.c("lightColor"),
                                         lightAngle: k.f("lightAngle"), cardHeight: k.f("cardHeight"),
                                         focus: k.f("focus"), dispersion: k.f("dispersion")))
        case "oxide":
            return AnyView(OxideView(t: t, tiltX: k.f("tiltX"), tiltY: k.f("tiltY"),
                                        oxideThickness: k.f("oxideThickness"),
                                        angleSensitivity: k.f("angleSensitivity"), brushAmount: k.f("brushAmount"),
                                        cornerRadius: k.f("cornerRadius"), sheen: k.f("sheen"), fade: k.f("fade"),
                                        keyPosition: k.f("keyPosition"), bandFocus: k.f("bandFocus"),
                                        sway: k.f("sway"), brushStreaks: k.f("brushStreaks")))
        case "rainpane":
            return AnyView(RainpaneView(t: t, tiltX: k.f("tiltX"), tiltY: k.f("tiltY"), light: k.c("light"), tint: k.c("tint"),
                                        rainAmount: k.f("rainAmount"), dropSize: k.f("dropSize"),
                                        runSpeed: k.f("runSpeed"), fog: k.f("fog")))
        case "localsky":
            return AnyView(LocalSkyView(t: t, hour: k.f("hour"), haze: k.f("haze"), sunSize: k.f("sunSize"),
                                        horizonHeight: k.f("horizonHeight"), exposure: k.f("exposure"), drift: k.f("drift"),
                                        afterglow: k.f("afterglow"), groundLight: k.f("groundLight"),
                                        discBrightness: k.f("discBrightness"), glareStrength: k.f("glareStrength"),
                                        sunX: k.f("sunX")))
        case "strata":
            return AnyView(StrataView(t: t, tiltX: k.f("tiltX"), tiltY: k.f("tiltY"), ink: k.c("ink"),
                                        layerCount: k.f("layerCount"), shadowSoftness: k.f("shadowSoftness"),
                                        depth: k.f("depth"), driftSpeed: k.f("driftSpeed"),
                                        tintFalloff: k.f("tintFalloff"), shadowLean: k.f("shadowLean"),
                                        backGlow: k.f("backGlow"), ridgeHeight: k.f("ridgeHeight"),
                                        grain: k.f("grain")))
        case "guilloche":
            return AnyView(GuillocheView(t: t, tiltX: k.f("tiltX"), tiltY: k.f("tiltY"), ink: k.c("ink"),
                                         lightColor: k.c("lightColor"), pattern: k.f("pattern"),
                                         lineDensity: k.f("lineDensity"), reliefDepth: k.f("reliefDepth"),
                                         cornerRadius: k.f("cornerRadius")))
        case "waxseal":
            return AnyView(WaxsealView(t: t, accent: k.c("accent"), sealSize: k.f("sealSize"), weight: k.f("weight"),
                                       dampingRatio: k.f("dampingRatio"), gloss: k.f("gloss"), emboss: k.f("emboss"),
                                       ambient: k.f("ambient"), translucency: k.f("translucency"),
                                       rimHeight: k.f("rimHeight"), spill: k.f("spill"), wrinkles: k.f("wrinkles")))
        case "bearing":
            return AnyView(BearingView(t: t, on: k.f("on"), accent: k.c("accent"), trackColour: k.c("trackColour"),
                                       width: k.f("width"), weight: k.f("weight"), dampingRatio: k.f("dampingRatio"),
                                       polish: k.f("polish"), ballTint: k.f("ballTint"), trackGlow: k.f("trackGlow"),
                                       wallShadow: k.f("wallShadow")))
        case "eulercoin":
            return AnyView(EulercoinView(t: t, metalColor: k.c("metalColor"), diameter: k.f("diameter"),
                                        settle: k.f("settle"), wobble: k.f("wobble"), gloss: k.f("gloss"),
                                        mark: k.f("mark"), keyAngle: k.f("keyAngle"), fillLight: k.f("fillLight"),
                                        thickness: k.f("thickness"), fieldRadius: k.f("fieldRadius"),
                                        dropHeight: k.f("dropHeight"), frost: k.f("frost")))
        case "newton":
            return AnyView(NewtonView(t: t, px: k.f("px"), py: k.f("py"), pressure: k.f("pressure"), glass: k.c("glass"),
                                      contactRadius: k.f("contactRadius"), ringScale: k.f("ringScale"),
                                      weight: k.f("weight"), dampingRatio: k.f("dampingRatio"), grain: k.f("grain")))
        case "lathe":
            return AnyView(LatheView(t: t, angle: k.f("angle"), fromAngle: k.f("fromAngle"), metalColor: k.c("metalColor"),
                                     diameter: k.f("diameter"), detents: k.f("detents"), knurl: k.f("knurl"),
                                     weight: k.f("weight"), dampingRatio: k.f("dampingRatio")))
        case "gilt":
            return AnyView(GiltView(t: t, tiltX: k.f("tiltX"), tiltY: k.f("tiltY"), gold: k.c("gold"),
                                    leafSize: k.f("leafSize"), glint: k.f("glint"), outline: k.f("outline"),
                                    warmth: k.f("warmth"), windowWidth: k.f("windowWidth"), softGlow: k.f("softGlow"),
                                    sparkle: k.f("sparkle"), sway: k.f("sway"), scatter: k.f("scatter")))
        case "letterpress":
            return AnyView(LetterpressView(t: t, paper: k.c("paper"), inkTint: k.c("inkTint"), depth: k.f("depth"),
                                           wallSoftness: k.f("wallSoftness"), lightAngle: k.f("lightAngle"),
                                           grain: k.f("grain"), tiltX: k.f("tiltX"), tiltY: k.f("tiltY")))
        case "wetink":
            return AnyView(WetinkView(t: t, ink: k.c("ink"), paper: k.c("paper"), write: k.f("write"), dry: k.f("dry"),
                                      feather: k.f("feather"), pooling: k.f("pooling"), driedTone: k.f("driedTone"),
                                      wetShine: k.f("wetShine"), edgeRing: k.f("edgeRing"), mottling: k.f("mottling"),
                                      paperTooth: k.f("paperTooth")))
        case "tideline":
            return AnyView(TidelineView(t: t, accent: k.c("accent"), period: k.f("period"), reach: k.f("reach"),
                                        dry: k.f("dry"), grain: k.f("grain"), lightPosition: k.f("lightPosition"),
                                        sparkle: k.f("sparkle"), waveVariety: k.f("waveVariety"),
                                        rippleSpeed: k.f("rippleSpeed"), tideLines: k.f("tideLines"),
                                        sandRidges: k.f("sandRidges")))
        case "aurora":
            return AnyView(AuroraView(t: t, accent: k.c("accent"), curtains: k.f("curtains"),
                                        height: k.f("height"), speed: k.f("speed"), grain: k.f("grain"),
                                        hemTint: k.f("hemTint"), intensity: k.f("intensity"),
                                        skyGlow: k.f("skyGlow"), haze: k.f("haze"), foldDepth: k.f("foldDepth"),
                                        hemHeight: k.f("hemHeight"), rayShimmer: k.f("rayShimmer")))
        case "silk":
            return AnyView(SilkView(t: t, light: k.c("light"), sheen: k.f("sheen"), foldSize: k.f("foldSize"),
                                        speed: k.f("speed"), grain: k.f("grain"),
                                        highlightWhite: k.f("highlightWhite"), lampHeight: k.f("lampHeight"),
                                        foldDepth: k.f("foldDepth"), bend: k.f("bend"),
                                        breathing: k.f("breathing"), px: k.f("px"), py: k.f("py")))
        case "frost":
            return AnyView(FrostView(t: t, accent: k.c("accent"), coverage: k.f("coverage"),
                                        branchiness: k.f("branchiness"), growth: k.f("growth"),
                                        grain: k.f("grain"), frostWhite: k.f("frostWhite"),
                                        glassTone: k.f("glassTone"), crystalGlow: k.f("crystalGlow"),
                                        ragged: k.f("ragged"), boughLength: k.f("boughLength"),
                                        pioneers: k.f("pioneers"), mist: k.f("mist")))
        case "stormglass":
            return AnyView(StormglassView(t: t, accent: k.c("accent"), pressure: k.f("pressure"),
                                          feather: k.f("feather"), drift: k.f("drift"), grain: k.f("grain"),
                                          crystalWhite: k.f("crystalWhite"), backlight: k.f("backlight"),
                                          lampHeight: k.f("lampHeight"), exposure: k.f("exposure"),
                                          bedHeight: k.f("bedHeight"), hangLength: k.f("hangLength"),
                                          sway: k.f("sway")))
        case "smoke":
            return AnyView(SmokeView(t: t, accent: k.c("accent"), drift: k.f("drift"), thickness: k.f("thickness"),
                                        rise: k.f("rise"), grain: k.f("grain"), smokeBright: k.f("smokeBright"),
                                        selfShadow: k.f("selfShadow"), spread: k.f("spread"),
                                        curlDetail: k.f("curlDetail"), churn: k.f("churn"),
                                        clumping: k.f("clumping"), px: k.f("px")))
        case "nightwater":
            return AnyView(NightwaterView(t: t, px: k.f("px"), py: k.f("py"), moveT: k.f("moveT"),
                                          accent: k.c("accent"), swell: k.f("swell"), glow: k.f("glow"),
                                          speed: k.f("speed"), grain: k.f("grain")))
        case "prism":
            return AnyView(PrismView(t: t, px: k.f("px"), py: k.f("py"), accent: k.c("accent"), width: k.f("width"),
                                     spread: k.f("spread"), speed: k.f("speed"), grain: k.f("grain"),
                                     spectrum: k.f("spectrum"), wallTone: k.f("wallTone"), fade: k.f("fade"),
                                     reflection: k.f("reflection"), slant: k.f("slant")))
        case "beams":
            return AnyView(BeamsView(t: t, accent: k.c("accent"), count: k.f("count"), haze: k.f("haze"),
                                     dust: k.f("dust"), speed: k.f("speed"),
                                     whiteness: k.f("whiteness"), falloff: k.f("falloff"), glow: k.f("glow"),
                                     cone: k.f("cone"), splay: k.f("splay"), swing: k.f("swing"),
                                     billow: k.f("billow")))
        case "ripples":
            return AnyView(RipplesView(t: t, px: k.f("px"), py: k.f("py"), moveT: k.f("moveT"),
                                       accent: k.c("accent"), rate: k.f("rate"), spread: k.f("spread"),
                                       fade: k.f("fade"), grain: k.f("grain")))
        case "halftone":
            return AnyView(HalftoneView(t: t, px: k.f("px"), py: k.f("py"), ink: k.c("ink"), dotSize: k.f("dotSize"),
                                        angle: k.f("angle"), contrast: k.f("contrast"), grain: k.f("grain"),
                                        showThrough: k.f("showThrough"), focus: k.f("focus"), tone: k.f("tone"),
                                        speed: k.f("speed"), crispness: k.f("crispness")))
        case "orb":
            return AnyView(OrbView(t: t, px: k.f("px"), py: k.f("py"), accent: k.c("accent"),
                                   orbSize: k.f("orbSize"), swirl: k.f("swirl"), breath: k.f("breath"),
                                   grain: k.f("grain"), rimWhite: k.f("rimWhite"), lightHeight: k.f("lightHeight"),
                                   poolGlow: k.f("poolGlow"), smokeScale: k.f("smokeScale"),
                                   smokeSpeed: k.f("smokeSpeed")))
        case "velvet":
            return AnyView(VelvetView(t: t, px: k.f("px"), py: k.f("py"), moveT: k.f("moveT"), cardX: k.f("cardX"),
                                      cardY: k.f("cardY"), cardW: k.f("cardW"), cardH: k.f("cardH"),
                                      cornerRadius: k.f("cornerRadius"), accent: k.c("accent"), pile: k.f("pile"),
                                      sheen: k.f("sheen"), relax: k.f("relax"), grain: k.f("grain")))
        case "terrazzo":
            return AnyView(TerrazzoView(t: t, tiltX: k.f("tiltX"), tiltY: k.f("tiltY"), accent: k.c("accent"),
                                        chipSize: k.f("chipSize"), density: k.f("density"), sheen: k.f("sheen"),
                                        grain: k.f("grain"),
                                        chipShade: k.f("chipShade"), binderTone: k.f("binderTone"),
                                        ambient: k.f("ambient"), largeChips: k.f("largeChips"),
                                        drift: k.f("drift")))
        case "lacquer":
            return AnyView(LacquerView(t: t, tiltX: k.f("tiltX"), tiltY: k.f("tiltY"), accent: k.c("accent"),
                                       lacquerColor: k.c("lacquerColor"), reflection: k.f("reflection"),
                                       sheen: k.f("sheen"), windowSize: k.f("windowSize"),
                                       density: k.f("density"), fleckSize: k.f("fleckSize"),
                                       depth: k.f("depth"), grain: k.f("grain"), tiltDepth: k.f("tiltDepth")))
        case "lantern":
            return AnyView(LanternView(t: t, accent: k.c("accent"), paper: k.c("paper"), flicker: k.f("flicker"),
                                        ribs: k.f("ribs"), grain: k.f("grain"), paperGlow: k.f("paperGlow"),
                                        falloff: k.f("falloff"), ambient: k.f("ambient"),
                                        flameHeight: k.f("flameHeight"), foldDepth: k.f("foldDepth"),
                                        speed: k.f("speed")))
        case "filament":
            return AnyView(FilamentView(t: t, on: k.f("on"), accent: k.c("accent"), warmup: k.f("warmup"),
                                        weight: k.f("weight"), bloom: k.f("bloom"), grain: k.f("grain"),
                                        wireHeat: k.f("wireHeat"), trackShade: k.f("trackShade"),
                                        glassSheen: k.f("glassSheen"), damping: k.f("damping")))
        case "inkdrop":
            return AnyView(InkdropView(t: t, accent: k.c("accent"), period: k.f("period"), bloom: k.f("bloom"),
                                        fade: k.f("fade"), grain: k.f("grain"),
                                        concentration: k.f("concentration"), spread: k.f("spread"),
                                        rim: k.f("rim"), tendrils: k.f("tendrils"), current: k.f("current"),
                                        turbulence: k.f("turbulence")))
        case "mercury":
            return AnyView(MercuryView(t: t, accent: k.c("accent"), trackHeight: k.f("trackHeight"),
                                        weight: k.f("weight"), split: k.f("split"), grain: k.f("grain"),
                                        windowTint: k.c("windowTint"), trackTone: k.f("trackTone"),
                                        lampStrength: k.f("lampStrength"), windowHeight: k.f("windowHeight"),
                                        progress: k.f("progress"), fromProgress: k.f("fromProgress")))
        case "embers":
            return AnyView(EmbersView(t: t, accent: k.c("accent"), count: k.f("count"), lift: k.f("lift"),
                                        life: k.f("life"), grain: k.f("grain"), heat: k.f("heat"),
                                        halo: k.f("halo"), spread: k.f("spread"), eddies: k.f("eddies"),
                                        px: k.f("px"), py: k.f("py")))
        case "level":
            return AnyView(LevelView(t: t, tiltX: k.f("tiltX"), tiltY: k.f("tiltY"), moveT: k.f("moveT"),
                                     accent: k.c("accent"), fill: k.f("fill"), weight: k.f("weight"),
                                     slosh: k.f("slosh"), grain: k.f("grain")))
        case "parallax":
            return AnyView(ParallaxView(t: t, tiltX: k.f("tiltX"), tiltY: k.f("tiltY"), accent: k.c("accent"),
                                        depth: k.f("depth"), drift: k.f("drift"), bevel: k.f("bevel"),
                                        grain: k.f("grain"), burnLevel: k.f("burnLevel"), exposure: k.f("exposure"),
                                        horizonGlow: k.f("horizonGlow"), farLights: k.f("farLights"),
                                        bokehSize: k.f("bokehSize")))
        case "breath":
            return AnyView(BreathView(t: t, accent: k.c("accent"), fog: k.f("fog"), regrow: k.f("regrow"),
                                      beads: k.f("beads"), grain: k.f("grain"),
                                      skyTone: k.f("skyTone"), fogLight: k.f("fogLight"), bloom: k.f("bloom"),
                                      softFocus: k.f("softFocus"), mottle: k.f("mottle"),
                                      fingerWidth: k.f("fingerWidth"), trail: k.trail))
        case "crackle":
            return AnyView(CrackleView(t: t, tiltX: k.f("tiltX"), tiltY: k.f("tiltY"), accent: k.c("accent"),
                                       crazing: k.f("crazing"), gloss: k.f("gloss"), pooling: k.f("pooling"),
                                       grain: k.f("grain"), roomLight: k.f("roomLight"),
                                       lightHeight: k.f("lightHeight"), crackDepth: k.f("crackDepth"),
                                       stain: k.f("stain"), sway: k.f("sway")))
        case "chalk":
            return AnyView(ChalkView(t: t, accent: k.c("accent"), write: k.f("write"), dust: k.f("dust"),
                                     broken: k.f("broken"), grain: k.f("grain"), slateTone: k.f("slateTone"),
                                     chalkCover: k.f("chalkCover"), chalkWidth: k.f("chalkWidth"),
                                     shake: k.f("shake"), ghosts: k.f("ghosts"), chalkHaze: k.f("chalkHaze")))
        case "grainient":
            return AnyView(GrainientView(t: t, accent: k.c("accent"), grain: k.f("grain"), drift: k.f("drift"),
                                        vignette: k.f("vignette"), warmth: k.f("warmth"),
                                        darkTone: k.f("darkTone"), lightTone: k.f("lightTone"),
                                        slant: k.f("slant"), clearCentre: k.f("clearCentre"), swing: k.f("swing"),
                                        grainSize: k.f("grainSize"), twinkle: k.f("twinkle")))
        case "leather":
            return AnyView(LeatherView(t: t, tiltX: k.f("tiltX"), tiltY: k.f("tiltY"), accent: k.c("accent"),
                                       grain: k.f("grain"), sheen: k.f("sheen"), deboss: k.f("deboss"),
                                       wear: k.f("wear"), mottle: k.f("mottle"), lampStrength: k.f("lampStrength"),
                                       lampHeight: k.f("lampHeight"), pebbleRelief: k.f("pebbleRelief"),
                                       burnish: k.f("burnish")))
        case "dotgrid":
            return AnyView(DotgridView(t: t, px: k.f("px"), py: k.f("py"), moveT: k.f("moveT"),
                                       accent: k.c("accent"), restColor: k.c("restColor"), pitch: k.f("pitch"),
                                       dotSize: k.f("dotSize"), stretch: k.f("stretch"), lift: k.f("lift"),
                                       glow: k.f("glow"), wanderSpeed: k.f("wanderSpeed"), relax: k.f("relax"),
                                       reach: k.f("reach"), grain: k.f("grain")))
        case "typewriter":
            return AnyView(TypewriterView(t: t, ink: k.c("ink"), paper: k.c("paper"), sizeScale: k.f("sizeScale"),
                                          jitter: k.f("jitter"), wear: k.f("wear"), speed: k.f("speed"),
                                          rhythm: k.f("rhythm"), unevenness: k.f("unevenness"),
                                          paperGrain: k.f("paperGrain"), impression: k.f("impression"),
                                          strike: k.f("strike"), smudge: k.f("smudge")))
        case "embroidery":
            return AnyView(EmbroideryView(t: t, threadColor: k.c("threadColor"), linen: k.c("linen"), sheen: k.f("sheen"),
                                          raise: k.f("raise"), stitchAngle: k.f("stitchAngle"),
                                          stitchDensity: k.f("stitchDensity"), stitchSpeed: k.f("stitchSpeed"),
                                          linenWeave: k.f("linenWeave"), threadFuzz: k.f("threadFuzz"),
                                          sizeScale: k.f("sizeScale"), lightAngle: k.f("lightAngle"),
                                          threadVariation: k.f("threadVariation")))
        case "watercolour":
            return AnyView(WatercolourView(t: t, pigment: k.c("pigment"), secondPigment: k.c("secondPigment"),
                                           paper: k.c("paper"), bleed: k.f("bleed"), edgeRing: k.f("edgeRing"),
                                           edgeWidth: k.f("edgeWidth"), flowSpeed: k.f("flowSpeed"),
                                           dryTime: k.f("dryTime"), granulation: k.f("granulation"),
                                           paperTooth: k.f("paperTooth"), pigmentLoad: k.f("pigmentLoad"),
                                           bloom: k.f("bloom"), washVariation: k.f("washVariation"),
                                           sizeScale: k.f("sizeScale")))
        case "sandscript":
            return AnyView(SandscriptView(t: t, sand: k.c("sand"), damp: k.c("damp"), sunAngle: k.f("sunAngle"),
                                          ridge: k.f("ridge"), sheen: k.f("sheen"), grooveDepth: k.f("grooveDepth"),
                                          grooveWidth: k.f("grooveWidth"), writeSpeed: k.f("writeSpeed"),
                                          wash: k.f("wash"), grainSize: k.f("grainSize"), roughness: k.f("roughness"),
                                          crumble: k.f("crumble")))
        case "stencil":
            return AnyView(StencilView(t: t, accent: k.c("accent"), spray: k.f("spray"), overspray: k.f("overspray"),
                                       drips: k.f("drips"), grain: k.f("grain"), wall: k.c("wall"),
                                       coverage: k.f("coverage"), softness: k.f("softness"),
                                       letterScale: k.f("letterScale"), wear: k.f("wear"), light: k.f("light")))
        case "vapour":
            return AnyView(VapourView(t: t, ink: k.c("ink"), smoke: k.c("smoke"), ground: k.c("ground"),
                                      lift: k.f("lift"), wispScale: k.f("wispScale"), erosion: k.f("erosion"),
                                      density: k.f("density"), rise: k.f("rise"), curl: k.f("curl"),
                                      softness: k.f("softness"), grain: k.f("grain"), glow: k.f("glow"),
                                      spread: k.f("spread"), clumping: k.f("clumping")))
        case "bulbs":
            return AnyView(BulbsView(t: t, bulb: k.c("bulb"), board: k.c("board"), halo: k.f("halo"),
                                     brightness: k.f("brightness"), glass: k.f("glass"), bulbSize: k.f("bulbSize"),
                                     spacing: k.f("spacing"), deadBulbs: k.f("deadBulbs"),
                                     chaseSpeed: k.f("chaseSpeed"), pattern: k.f("pattern"),
                                     flicker: k.f("flicker"), grain: k.f("grain")))
        case "engrave":
            return AnyView(EngraveView(t: t, accent: k.c("accent"), lightAngle: k.f("lightAngle"), sheen: k.f("sheen"),
                                       grooveDepth: k.f("grooveDepth"), groove: k.c("groove"),
                                       plateMargin: k.f("plateMargin"), screws: k.f("screws"),
                                       cornerRadius: k.f("cornerRadius"), brush: k.f("brush"), wear: k.f("wear"),
                                       grain: k.f("grain"), tiltDepth: k.f("tiltDepth"), tiltX: k.f("tiltX"),
                                       tiltY: k.f("tiltY")))
        case "fireflies":
            return AnyView(FirefliesView(t: t, tiltX: k.f("tiltX"), tiltY: k.f("tiltY"), firefly: k.c("firefly"),
                                         sky: k.c("sky"), count: k.f("count"), glow: k.f("glow"),
                                         brightness: k.f("brightness"), grassHeight: k.f("grassHeight"),
                                         depth: k.f("depth"), drift: k.f("drift"), blinkRate: k.f("blinkRate"),
                                         sway: k.f("sway"), grain: k.f("grain")))
        case "dunes":
            return AnyView(DunesView(t: t, tiltX: k.f("tiltX"), tiltY: k.f("tiltY"), sun: k.c("sun"), shadow: k.c("shadow"),
                                     sunHeight: k.f("sunHeight"), duneScale: k.f("duneScale"), sand: k.c("sand"),
                                     sunAngle: k.f("sunAngle"), haze: k.f("haze"), crestSharpness: k.f("crestSharpness"),
                                     meander: k.f("meander"), ripples: k.f("ripples"), wind: k.f("wind"),
                                     spray: k.f("spray"), grain: k.f("grain"), sunFollow: k.f("sunFollow")))
        case "snowfall":
            return AnyView(SnowfallView(t: t, px: k.f("px"), lamp: k.c("lamp"), coneWidth: k.f("coneWidth"),
                                        density: k.f("density"), fallSpeed: k.f("fallSpeed"), ambient: k.c("ambient"),
                                        lampStrength: k.f("lampStrength"), flakeSize: k.f("flakeSize"),
                                        depth: k.f("depth"), wind: k.f("wind"), sway: k.f("sway"), grain: k.f("grain")))
        case "thunderhead":
            return AnyView(ThunderheadView(t: t, px: k.f("px"), py: k.f("py"), flash: k.c("flash"), cloud: k.c("cloud"),
                                           sky: k.c("sky"), brightness: k.f("brightness"), glowSpread: k.f("glowSpread"),
                                           cloudScale: k.f("cloudScale"), billows: k.f("billows"),
                                           boltChance: k.f("boltChance"), flashRate: k.f("flashRate"),
                                           drift: k.f("drift"), grain: k.f("grain"), parallax: k.f("parallax")))
        case "lightleak":
            return AnyView(LightleakView(t: t, leak: k.c("leak"), edgeTint: k.c("edgeTint"), film: k.c("film"),
                                         strength: k.f("strength"), bloomSize: k.f("bloomSize"), hotCore: k.f("hotCore"),
                                         edge: k.f("edge"), count: k.f("count"), streaks: k.f("streaks"),
                                         drift: k.f("drift"), grain: k.f("grain"), dust: k.f("dust"), frame: k.f("frame")))
        case "washi":
            return AnyView(WashiView(t: t, px: k.f("px"), py: k.f("py"), paper: k.c("paper"), backlight: k.c("backlight"),
                                     transmission: k.f("transmission"), backlightStrength: k.f("backlightStrength"),
                                     fibreDensity: k.f("fibreDensity"), fibreLength: k.f("fibreLength"),
                                     deckle: k.f("deckle"), thickness: k.f("thickness"), grain: k.f("grain"),
                                     lightFollow: k.f("lightFollow")))
        case "obsidian":
            return AnyView(ObsidianView(t: t, tiltX: k.f("tiltX"), tiltY: k.f("tiltY"), glassTint: k.c("glassTint"),
                                        edgeGlow: k.c("edgeGlow"), sharpness: k.f("sharpness"),
                                        reflection: k.f("reflection"), lightAngle: k.f("lightAngle"),
                                        rippleCount: k.f("rippleCount"), rippleSpacing: k.f("rippleSpacing"),
                                        centres: k.f("centres"), relief: k.f("relief"), grain: k.f("grain"),
                                        tiltDepth: k.f("tiltDepth")))
        case "carbon":
            return AnyView(CarbonView(t: t, tiltX: k.f("tiltX"), tiltY: k.f("tiltY"), tint: k.c("tint"),
                                      coatColor: k.c("coatColor"), sheen: k.f("sheen"), coatGloss: k.f("coatGloss"),
                                      lightAngle: k.f("lightAngle"), weave: k.f("weave"), towWidth: k.f("towWidth"),
                                      weaveAngle: k.f("weaveAngle"), waviness: k.f("waviness"), relief: k.f("relief"),
                                      striation: k.f("striation"), grain: k.f("grain"), tiltDepth: k.f("tiltDepth")))
        case "origami":
            return AnyView(OrigamiView(t: t, tiltX: k.f("tiltX"), tiltY: k.f("tiltY"), paper: k.c("paper"),
                                       shadowTint: k.c("shadowTint"), contrast: k.f("contrast"),
                                       lightAngle: k.f("lightAngle"), creaseLine: k.f("creaseLine"),
                                       creaseCount: k.f("creaseCount"), foldDepth: k.f("foldDepth"),
                                       pattern: k.f("pattern"), softness: k.f("softness"), fibre: k.f("fibre"),
                                       grain: k.f("grain"), tiltDepth: k.f("tiltDepth")))
        case "glitter":
            return AnyView(GlitterView(t: t, tiltX: k.f("tiltX"), tiltY: k.f("tiltY"), base: k.c("base"),
                                       flakeColor: k.c("flakeColor"), hueSpread: k.f("hueSpread"),
                                       lampStrength: k.f("lampStrength"), sheen: k.f("sheen"), glint: k.f("glint"),
                                       flakeSize: k.f("flakeSize"), density: k.f("density"),
                                       lobeTightness: k.f("lobeTightness"), twinkle: k.f("twinkle"),
                                       grain: k.f("grain"), tiltDepth: k.f("tiltDepth")))
        case "contour":
            return AnyView(ContourView(t: t, paper: k.c("paper"), line: k.c("line"), tint: k.f("tint"),
                                       hillShade: k.f("hillShade"), lightAngle: k.f("lightAngle"),
                                       interval: k.f("interval"), terrainScale: k.f("terrainScale"),
                                       indexEvery: k.f("indexEvery"), lineWeight: k.f("lineWeight"),
                                       driftSpeed: k.f("driftSpeed"), grain: k.f("grain")))
        case "marble":
            return AnyView(MarbleView(t: t, tiltX: k.f("tiltX"), tiltY: k.f("tiltY"), vein: k.c("vein"), stone: k.c("stone"),
                                      polish: k.f("polish"), veinScale: k.f("veinScale"), glint: k.f("glint"),
                                      veinDensity: k.f("veinDensity"), branching: k.f("branching"), swirl: k.f("swirl"),
                                      cornerRadius: k.f("cornerRadius"), depth: k.f("depth"), cloud: k.f("cloud"),
                                      grain: k.f("grain"), tiltDepth: k.f("tiltDepth")))
        case "foil":
            return AnyView(FoilView(t: t, tiltX: k.f("tiltX"), tiltY: k.f("tiltY"), bandHue: k.f("bandHue"),
                                    foilColor: k.c("foilColor"), bandWidth: k.f("bandWidth"), sheen: k.f("sheen"),
                                    lineDensity: k.f("lineDensity"), patternScale: k.f("patternScale"),
                                    ringsVsRays: k.f("ringsVsRays"), grain: k.f("grain"), tiltDepth: k.f("tiltDepth"),
                                    bandFollow: k.f("bandFollow")))
        case "rubber":
            return AnyView(RubberView(t: t, rubberColour: k.c("rubberColour"), highlight: k.c("highlight"),
                                      sheen: k.f("sheen"), shadow: k.f("shadow"), cornerRadius: k.f("cornerRadius"),
                                      dentDepth: k.f("dentDepth"), bulge: k.f("bulge"), weight: k.f("weight"),
                                      dampingRatio: k.f("dampingRatio"), wobble: k.f("wobble"), grain: k.f("grain"),
                                      px: k.f("px"), py: k.f("py"), pressure: k.f("pressure"),
                                      fromPressure: k.f("fromPressure")))
        case "paperfall":
            return AnyView(PaperfallView(t: t, baseColor: k.c("baseColor"), tintSpread: k.f("tintSpread"),
                                         sheen: k.f("sheen"), count: k.f("count"), pieceSize: k.f("pieceSize"),
                                         spreadAngle: k.f("spreadAngle"), gravity: k.f("gravity"), drag: k.f("drag"),
                                         flipRate: k.f("flipRate"), duration: k.f("duration"), grain: k.f("grain"),
                                         px: k.f("px"), py: k.f("py")))
        case "matchstrike":
            return AnyView(MatchstrikeView(t: t, accent: k.c("accent"), flare: k.f("flare"), lean: k.f("lean"),
                                        smoke: k.f("smoke"), grain: k.f("grain"), flameKelvin: k.f("flameKelvin"),
                                        blueZone: k.f("blueZone"), airGlow: k.f("airGlow"),
                                        flameHeight: k.f("flameHeight"), flameWidth: k.f("flameWidth"),
                                        sparkCount: k.f("sparkCount"), swaySpeed: k.f("swaySpeed")))
        case "shimmer":
            return AnyView(ShimmerView(t: t, px: k.f("px"), py: k.f("py"), block: k.c("block"),
                                       sheenColor: k.c("sheenColor"), sheenStrength: k.f("sheenStrength"),
                                       sheenWidth: k.f("sheenWidth"), rows: k.f("rows"),
                                       cornerRadius: k.f("cornerRadius"), lineWidths: k.f("lineWidths"),
                                       avatarSize: k.f("avatarSize"), speed: k.f("speed"), pause: k.f("pause"),
                                       angle: k.f("angle"), grain: k.f("grain"), lightFollow: k.f("lightFollow")))
        case "compass":
            return AnyView(CompassView(t: t, heading: k.f("heading"), fromHeading: k.f("fromHeading"),
                                        accent: k.c("accent"), diameter: k.f("diameter"), weight: k.f("weight"),
                                        ticks: k.f("ticks"), grain: k.f("grain"), lightAngle: k.f("lightAngle"),
                                        glare: k.f("glare"), needleWidth: k.f("needleWidth"),
                                        damping: k.f("damping")))
        case "orbit":
            return AnyView(OrbitView(t: t, accent: k.c("accent"), track: k.c("track"), glow: k.f("glow"),
                                     headBrightness: k.f("headBrightness"), diameter: k.f("diameter"),
                                     thickness: k.f("thickness"), trailLength: k.f("trailLength"),
                                     weight: k.f("weight"), dampingRatio: k.f("dampingRatio"), grain: k.f("grain"),
                                     progress: k.f("progress"), fromProgress: k.f("fromProgress")))
        case "tick":
            return AnyView(TickView(t: t, accent: k.c("accent"), tickColour: k.c("tickColour"), border: k.c("border"),
                                    boxSize: k.f("boxSize"), cornerRadius: k.f("cornerRadius"),
                                    strokeWidth: k.f("strokeWidth"), drawSpeed: k.f("drawSpeed"),
                                    weight: k.f("weight"), dampingRatio: k.f("dampingRatio"),
                                    fillGlow: k.f("fillGlow"), on: k.f("on"), onFrom: k.f("onFrom")))
        case "ruler":
            return AnyView(RulerView(t: t, tickColor: k.c("tickColor"), accent: k.c("accent"),
                                     tickSpacing: k.f("tickSpacing"), magnification: k.f("magnification"),
                                     lensWidth: k.f("lensWidth"), trackHeight: k.f("trackHeight"),
                                     weight: k.f("weight"), dampingRatio: k.f("dampingRatio"),
                                     lensGloss: k.f("lensGloss"), grain: k.f("grain"),
                                     sliderValue: k.f("sliderValue"), fromValue: k.f("fromValue")))
        case "lens":
            return AnyView(LensView(t: t, accent: k.c("accent"), glassTint: k.c("glassTint"), rim: k.f("rim"),
                                    caustic: k.f("caustic"), lensSize: k.f("lensSize"), refraction: k.f("refraction"),
                                    patternDensity: k.f("patternDensity"), weight: k.f("weight"),
                                    dampingRatio: k.f("dampingRatio"), grain: k.f("grain"), on: k.f("on"),
                                    onFrom: k.f("onFrom")))
        case "beacon":
            return AnyView(BeaconView(t: t, dotColor: k.c("dotColor"), ringColor: k.c("ringColor"), glow: k.f("glow"),
                                      dotSize: k.f("dotSize"), reach: k.f("reach"), ringCount: k.f("ringCount"),
                                      period: k.f("period"), ease: k.f("ease"), grain: k.f("grain"),
                                      state: k.f("state")))
        case "taffy":
            return AnyView(TaffyView(t: t, liquid: k.c("liquid"), rim: k.c("rim"), gloss: k.f("gloss"), glow: k.f("glow"),
                                     shadow: k.f("shadow"), thickness: k.f("thickness"), dropSize: k.f("dropSize"),
                                     thin: k.f("thin"), weight: k.f("weight"), damping: k.f("damping"), snap: k.f("snap"),
                                     drift: k.f("drift"), grain: k.f("grain"), trigger: k.f("trigger"), pull: k.f("pull"),
                                     snapAt: k.f("snapAt"), scroll: k.f("scroll")))
        case "swing":
            return AnyView(SwingView(t: k.sceneClock ? nil : Double(t), ink: k.c("ink"), weight: k.d("weight"),
                                     damping: k.d("damping"), kick: k.d("kick"), wall: k.c("wall"), metal: k.c("metal"),
                                     letterSize: k.d("letterSize"), spacing: k.d("spacing"),
                                     chainLength: k.d("chainLength"), chainWidth: k.d("chainWidth"),
                                     scrollInfluence: k.d("scrollInfluence")))
        default:
            return AnyView(Theme.demo)
        }
    }
}

/// How a finger or the phone's tilt reaches an effect with two pointer or tilt inputs: which inputs, where they rest,
/// the follow spring from its demo.js, and the mapping from a finger (0...1 of the stage, y up) or the tilt
/// (IsomerMotion, -1...1 at 30 degrees) to a target. Cards sway slowly around `rest` when `sway` is above zero.
struct InputRig {
    let x: String
    /// Empty for a one-axis input (Smoke's px).
    let y: String
    let rest: SIMD2<Float>
    let stiffness: Double
    let dampingRatio: Double
    var sway: Float = 0
    let finger: (SIMD2<Float>) -> SIMD2<Float>
    var tilt: ((SIMD2<Float>) -> SIMD2<Float>)?
    /// The demo.js's own motion before the first real touch (cards run it always); replaces `sway`.
    var attract: Attract?
    /// The input fed the seconds since the target last moved (Velvet, Ripples, Nightwater, Level, Dotgrid), if any.
    var moveT: String?
    /// Keep the last finger position when the finger lifts (the web demos that track pointermove only), instead
    /// of easing back to `rest`.
    var holds = false

    /// The inputs for one position of the rig.
    func values(_ p: SIMD2<Float>) -> [String: Float] {
        y.isEmpty ? [x: p.x] : [x: p.x, y: p.y]
    }

    static func of(_ name: String) -> InputRig? {
        let centred: (SIMD2<Float>) -> SIMD2<Float> = { clamp1(($0 - 0.5) * 2) }
        switch name {
        case "ember":
            // Pointer follow per the doctrine: critically damped, about 170 ms.
            return InputRig(x: "px", y: "py", rest: [0.5, 0.5], stiffness: 1225, dampingRatio: 1, finger: { $0 })
        case "komorebi":
            return InputRig(x: "px", y: "py", rest: [0, 0], stiffness: 1156, dampingRatio: 1, finger: centred)
        case "glasscast":
            // The lamp: above and left of the card at rest. Tilt swings it as gamma / 40 and beta / 45 do on the web.
            let home: SIMD2<Float> = [0.12, 0.97]
            return InputRig(x: "px", y: "py", rest: home, stiffness: 520, dampingRatio: 1, sway: 0.1, finger: { $0 },
                            tilt: { (home + $0 * SIMD2<Float>(0.75, 0.67)).clamped(lowerBound: SIMD2(repeating: -0.3), upperBound: SIMD2(repeating: 1.3)) })
        case "shallows":
            return InputRig(x: "tiltX", y: "tiltY", rest: [0, 0], stiffness: 60, dampingRatio: 0.85, sway: 0.55,
                            finger: centred, tilt: { clamp1($0) })
        case "oxide":
            return InputRig(x: "tiltX", y: "tiltY", rest: [0, 0], stiffness: 300, dampingRatio: 1, sway: 0.5,
                            finger: { clamp1(($0 - 0.5) * 1.6) }, tilt: { clamp1($0 * 1.07) })
        case "strata":
            return InputRig(x: "tiltX", y: "tiltY", rest: [0, 0], stiffness: 140, dampingRatio: 1, sway: 0.45,
                            finger: centred, tilt: { clamp1($0 * 1.5) })
        case "guilloche":
            // At rest the lamp is low on the upper left, so the rosette shows (the web's reduced-motion pose).
            let home: SIMD2<Float> = [-0.65, 0.4]
            return InputRig(x: "tiltX", y: "tiltY", rest: home, stiffness: 900, dampingRatio: 1, sway: 0.3,
                            finger: { clamp1(($0 - 0.5) * SIMD2<Float>(1.85, 5)) }, tilt: { clamp1(home - $0 * 1.25) })
        case "rainpane":
            // tiltX, tiltY is gravity along the glass; upright is (0, -1). The finger only nudges it.
            return InputRig(x: "tiltX", y: "tiltY", rest: [0, -1], stiffness: 40, dampingRatio: 0.9,
                            finger: { SIMD2(($0.x - 0.5) * 1.1, -1) },
                            tilt: { let a = $0.x * .pi / 6; return SIMD2(sin(a), -cos(a)) })
        case "gilt":
            // The light on the leaf: critically damped at stiffness 1200, the tilt at 30 degrees to the full range.
            return InputRig(x: "tiltX", y: "tiltY", rest: [0, 0], stiffness: 1200, dampingRatio: 1, sway: 0.45,
                            finger: centred, tilt: { clamp1($0) })
        case "letterpress":
            // The shared pointer follow (omega 35); the web fills -1...1 at 28 degrees, IsomerMotion at 30.
            return InputRig(x: "tiltX", y: "tiltY", rest: [0, 0], stiffness: 1225, dampingRatio: 1, sway: 0.4,
                            finger: centred, tilt: { clamp1($0 * (30 / 28)) })
        case "ripples":
            // A drop wherever the finger is. Until the first touch a drop lands every 5 s on demo.js's path; the first
            // five seconds sit at the knob position with the age running on from moveT's 1.4.
            return InputRig(x: "px", y: "py", rest: [0.43, 0.48], stiffness: 1200, dampingRatio: 1, finger: { $0 },
                            attract: Attract(at: { t in
                                let beat = (t / 5).rounded(.down)
                                guard beat >= 1 else { return SIMD2<Float>(0.43, 0.48) }
                                return SIMD2<Float>(Float(0.5 + 0.24 * sin(beat * 2.1)), Float(0.48 + 0.14 * cos(beat * 1.7)))
                            }, since: { t in t < 5 ? 1.4 + t : t.truncatingRemainder(dividingBy: 5) }),
                            moveT: "moveT", holds: true)
        case "halftone":
            // The soft light on the page, drifting slowly until the first touch.
            return InputRig(x: "px", y: "py", rest: [0.33, 0.62], stiffness: 1200, dampingRatio: 1, finger: { $0 },
                            attract: Attract(at: { t in
                                SIMD2<Float>(Float(0.33 + sin(t * 0.16) * 0.14), Float(0.62 + sin(t * 0.12) * 0.10))
                            }), holds: true)
        case "prism":
            // The light source on the wall, drifting until the first touch.
            return InputRig(x: "px", y: "py", rest: [0.5, 0.5], stiffness: 1200, dampingRatio: 1, finger: { $0 },
                            attract: Attract(at: { t in
                                SIMD2<Float>(Float(0.5 + 0.18 * sin(t * 0.17)), Float(0.5 + 0.1 * sin(t * 0.13)))
                            }), holds: true)
        case "nightwater":
            // A stir sweeps left to right over 3 s every 12 s until the first touch; the age is 0 during the sweep.
            return InputRig(x: "px", y: "py", rest: [0.58, 0.38], stiffness: 1200, dampingRatio: 1, finger: { $0 },
                            attract: Attract(at: { t in
                                let p = min(wrap(t, 12), 3)
                                return SIMD2<Float>(Float(0.3 + 0.4 * p / 3), Float(0.34 + 0.035 * sin(p)))
                            }, since: { t in max(0, wrap(t, 12) - 3) }),
                            moveT: "moveT", holds: true)
        case "smoke":
            // The breath: the finger's side of the screen, on demo.js's slow spring (omega 7). Until the first touch it
            // breathes from one side, then the other, every 16 s, eased in over 2.5 s. Lifting the finger returns it to 0.5.
            return InputRig(x: "px", y: "", rest: [0.5, 0], stiffness: 49, dampingRatio: 1, finger: { $0 },
                            attract: Attract(at: { t in
                                let e = min(1, t / 2.5)
                                let x = 0.5 + 0.3 * sin(t * (2 * .pi / 16)) * e * e * (3 - 2 * e)
                                return SIMD2<Float>(Float(x), 0)
                            }))
        case "orb":
            // The rim light lives in the orb's slot, not the stage: 24 pt in from each side, and on the detail page
            // roughly 151...534 pt down. The finger is mapped there approximately; with no finger down it drifts.
            let rest: SIMD2<Float> = [0.2, 0.8]
            return InputRig(x: "px", y: "py", rest: rest, stiffness: 1225, dampingRatio: 1,
                            finger: { SIMD2<Float>(($0.x - 0.0615) / 0.877, ($0.y - 0.367) / 0.454) },
                            attract: Attract(at: { t in
                                rest + SIMD2<Float>(0.45 * Float(sin(t * 0.31)), 0.18 * Float(sin(t * 0.23 + 0.8)))
                            }, resumes: true))
        case "silk":
            // The lamp: a slow critically damped follow (omega 5), drifting round its rest whenever no finger is down.
            let rest: SIMD2<Float> = [0.3, 0.72]
            return InputRig(x: "px", y: "py", rest: rest, stiffness: 25, dampingRatio: 1, finger: { $0 },
                            attract: Attract(at: { t in
                                rest + SIMD2<Float>(0.16 * Float(sin(t * 0.21)), 0.12 * Float(sin(t * 0.17 + 1.1)))
                            }, resumes: true))
        case "velvet":
            // demo.js attract: every 9 s a 3.5 s brush across the ticket (x 0.2...0.8 of it, y 0.55 +- 0.12 down it),
            // then quiet so the pile relaxes; moveT is 0 while brushing. The ticket is about x 0.06...0.94 of the stage
            // and 0.235...0.775 down it. The first touch ends it; the contact stays where the finger lifts.
            return InputRig(x: "px", y: "py", rest: [0.55, 0.53], stiffness: 1200, dampingRatio: 1, finger: { $0 },
                            attract: Attract(at: { t in
                                let p = min(wrap(t, 9), 3.5)
                                let x = 0.0615 + 0.877 * (0.2 + 0.6 * p / 3.5)
                                let down = 0.235 + 0.54 * (0.55 + 0.12 * sin(p * 0.9))
                                return SIMD2<Float>(Float(x), Float(1 - down))
                            }, since: { t in max(0, wrap(t, 9) - 3.5) }),
                            moveT: "moveT", holds: true)
        case "level":
            // The water's tilt: critically damped at stiffness 1200. The finger is measured from the numerals, a little
            // above the stage's centre. Until the first real input the target sways and moveT is the demo's own
            // sampling of that sway.
            return InputRig(x: "tiltX", y: "tiltY", rest: [0, 0], stiffness: 1200, dampingRatio: 1,
                            finger: { clamp1(($0 - SIMD2<Float>(0.5, 0.6)) * 2) }, tilt: { clamp1($0) },
                            attract: Attract(at: { LevelDemo.attract($0) }, since: { LevelDemo.attractAge($0) }),
                            moveT: "moveT")
        case "parallax":
            // The headline sits near the top of the column; the finger is measured from it. Attract: an ellipse, nine
            // seconds a lap, until the first touch or tilt.
            return InputRig(x: "tiltX", y: "tiltY", rest: [0, 0], stiffness: 1200, dampingRatio: 1,
                            finger: { clamp1(($0 - SIMD2<Float>(0.5, 0.77)) * 2) }, tilt: { clamp1($0) },
                            attract: Attract(at: { ParallaxDemo.attract($0) }))
        case "lacquer":
            // The light, measured from the card. Attract: an ellipse round the card, seven seconds a lap.
            return InputRig(x: "tiltX", y: "tiltY", rest: [0, 0], stiffness: 1200, dampingRatio: 1,
                            finger: { clamp1(($0 - SIMD2<Float>(0.5, 0.61)) * 2) }, tilt: { clamp1($0) },
                            attract: Attract(at: { LacquerDemo.attract($0) }))
        case "terrazzo":
            // demo.js maps the pointer across the stone header edge to edge: 46% of the width, 20% of the height each
            // side of its centre. Attract: two slow sines, eased in over 1.5 s.
            return InputRig(x: "tiltX", y: "tiltY", rest: [0, 0], stiffness: 1225, dampingRatio: 1,
                            finger: { clamp1(($0 - SIMD2<Float>(0.5, 0.68)) / SIMD2<Float>(0.46, 0.2)) },
                            tilt: { clamp1($0) }, attract: Attract(at: { TerrazzoDemo.attract($0) }))
        case "crackle":
            // demo.js follow at omega 35. The finger is measured from the tile's centre, 31% down the detail stage.
            // Attract: an ellipse, seven seconds a lap, from three eighths of a turn, eased in over 1.5 s.
            return InputRig(x: "tiltX", y: "tiltY", rest: [0, 0], stiffness: 1225, dampingRatio: 1,
                            finger: { clamp1(($0 - SIMD2<Float>(0.5, 0.69)) * 2) }, tilt: { clamp1($0) },
                            attract: Attract(at: { CrackleDemo.attract($0) }))
        case "leather":
            // demo.js follow at omega 35. The finger is measured from the card's centre, 43% down the detail stage.
            return InputRig(x: "tiltX", y: "tiltY", rest: [0, 0], stiffness: 1225, dampingRatio: 1,
                            finger: { clamp1(($0 - SIMD2<Float>(0.5, 0.57)) * 2) }, tilt: { clamp1($0) },
                            attract: Attract(at: { LeatherDemo.attract($0) }))
        case "dotgrid":
            // Until the first touch the pointer sits at rest with moveT -1, and the shader's own cursor wanders
            // (wanderSpeed); demo.js has no scripted sweep. After it, moveT counts from the last move.
            return InputRig(x: "px", y: "py", rest: [0.65, 0.62], stiffness: 1200, dampingRatio: 1, finger: { $0 },
                            attract: Attract(at: { _ in SIMD2<Float>(0.65, 0.62) }, since: { _ in -1 }),
                            moveT: "moveT", holds: true)
        case "engrave":
            // demo.js follow at omega 35. The finger is measured from the plate's centre, 43% down the detail stage,
            // over half the stage each way. Attract: a slow sweep across the plate and back, ten seconds a lap.
            return InputRig(x: "tiltX", y: "tiltY", rest: [0, 0], stiffness: 1225, dampingRatio: 1,
                            finger: { clamp1(($0 - SIMD2<Float>(0.5, 0.57)) * 2) }, tilt: { clamp1($0) },
                            attract: Attract(at: { DigitalKeyDemo.attract($0) }))
        case "fireflies":
            // demo.js follow at omega 35. The finger is measured from the middle of the screen, the tilt fills -1...1
            // at 30 degrees. Attract: the meadow drifts across and back, eased in over 2 s; lifting the finger levels it.
            return InputRig(x: "tiltX", y: "tiltY", rest: [0, 0], stiffness: 1225, dampingRatio: 1,
                            finger: centred, tilt: { clamp1($0) },
                            attract: Attract(at: { FirefliesDemo.attract($0) }))
        case "dunes":
            // demo.js follow at omega 35: the finger or the tilt swings the low sun. Attract: the sun swings across and
            // back, eleven seconds a cycle, eased in over 2 s; lifting the finger returns it to rest.
            return InputRig(x: "tiltX", y: "tiltY", rest: [0, 0], stiffness: 1225, dampingRatio: 1,
                            finger: centred, tilt: { clamp1($0) },
                            attract: Attract(at: { DunesDemo.attract($0) }))
        case "snowfall":
            // The wind's lean, one axis: px is 0.5 plus half the lean, so the finger's side of the screen is px itself
            // and 30 degrees of sideways tilt is a full lean. demo.js follow at omega 35. Attract: the wind veers from
            // side to side every 16 s, eased in over 2 s; lifting the finger stills the air (px 0.5).
            return InputRig(x: "px", y: "", rest: [0.5, 0], stiffness: 1225, dampingRatio: 1,
                            finger: { SIMD2<Float>($0.x, 0) },
                            tilt: { SIMD2<Float>(0.5 + 0.5 * min(max($0.x, -1), 1), 0) },
                            attract: Attract(at: { SnowfallDemo.attract($0) }))
        case "thunderhead":
            // The storm's light: the finger anywhere on the screen, on demo.js's omega 35 follow. It tracks moves only,
            // so the light stays where the finger lifts. Attract: two slow sines round the middle until the first touch.
            return InputRig(x: "px", y: "py", rest: [0.62, 0.56], stiffness: 1225, dampingRatio: 1, finger: { $0 },
                            attract: Attract(at: { ThunderheadDemo.attract($0) }), holds: true)
        case "washi":
            // The lamp behind the sheet, 0...1 of the card with y up, on demo.js's follow (omega 35). The finger is
            // measured over the card: 0.858 of the stage's width, 0.558 of its height, centred 43% down the detail
            // stage; like the web it may run 0.2 past each edge. The tilt: 30 degrees either way carries the lamp half
            // a card. Attract: a slow loop round behind the sheet, twelve seconds a lap, eased in over 2 s. Lifting the
            // finger returns the lamp to rest, as the web's pointerleave does.
            return InputRig(x: "px", y: "py", rest: [0.66, 0.64], stiffness: 1225, dampingRatio: 1,
                            finger: {
                                (SIMD2<Float>(0.5, 0.5) + ($0 - SIMD2<Float>(0.5, 0.573)) / SIMD2<Float>(0.858, 0.558))
                                    .clamped(lowerBound: SIMD2(repeating: -0.2), upperBound: SIMD2(repeating: 1.2))
                            },
                            tilt: { SIMD2<Float>(0.5, 0.5) + clamp1($0) * 0.5 },
                            attract: Attract(at: { WashiDemo.attract($0) }))
        case "obsidian":
            // demo.js follow at omega 35. The finger is measured from the card's centre, 40% down the detail stage.
            // Attract: an ellipse, nine seconds a lap, from the left, eased in over 1.5 s.
            return InputRig(x: "tiltX", y: "tiltY", rest: [0, 0], stiffness: 1225, dampingRatio: 1,
                            finger: { clamp1(($0 - SIMD2<Float>(0.5, 0.6)) * 2) }, tilt: { clamp1($0) },
                            attract: Attract(at: { ObsidianDemo.attract($0) }))
        case "carbon":
            // demo.js follow at omega 35. The finger is measured from the card's centre, 43% down the detail stage
            // (Leather's layout). Attract: an ellipse, seven seconds a lap, from the upper left, eased in over 1.5 s.
            return InputRig(x: "tiltX", y: "tiltY", rest: [0, 0], stiffness: 1225, dampingRatio: 1,
                            finger: { clamp1(($0 - SIMD2<Float>(0.5, 0.57)) * 2) }, tilt: { clamp1($0) },
                            attract: Attract(at: { CarbonDemo.attract($0) }))
        case "origami":
            // As Carbon: the same card, follow and attract ellipse in its demo.js.
            return InputRig(x: "tiltX", y: "tiltY", rest: [0, 0], stiffness: 1225, dampingRatio: 1,
                            finger: { clamp1(($0 - SIMD2<Float>(0.5, 0.57)) * 2) }, tilt: { clamp1($0) },
                            attract: Attract(at: { OrigamiDemo.attract($0) }))
        case "glitter":
            // As Carbon: its demo.js is Carbon's room, follow and attract ellipse, with a gift card.
            return InputRig(x: "tiltX", y: "tiltY", rest: [0, 0], stiffness: 1225, dampingRatio: 1,
                            finger: { clamp1(($0 - SIMD2<Float>(0.5, 0.57)) * 2) }, tilt: { clamp1($0) },
                            attract: Attract(at: { GlitterDemo.attract($0) }))
        case "marble":
            // demo.js follow at omega 35. The finger is measured from the card's centre, 45% down the detail stage.
            // Attract: a figure of eight, nine seconds a lap, eased in over 2 s.
            return InputRig(x: "tiltX", y: "tiltY", rest: [0, 0], stiffness: 1225, dampingRatio: 1,
                            finger: { clamp1(($0 - SIMD2<Float>(0.5, 0.55)) * 2) }, tilt: { clamp1($0) },
                            attract: Attract(at: { MarbleDemo.attract($0) }))
        case "foil":
            // The spec's follow (stiffness 1200, critically damped) round its resting light, 0.22 and -0.14. demo.js
            // measures the pointer from the pass's centre over half the pass, not half the window: on the detail stage
            // the pass is 0.44 of the width and 0.127 of the height each side of a centre 42% down. Attract: two slow
            // sines round the rest. Lifting the finger returns to rest (or the tilt), so the demo's Replay tap neither
            // parks the light under the button nor locks the tilt out.
            return InputRig(x: "tiltX", y: "tiltY", rest: [0.22, -0.14], stiffness: 1200, dampingRatio: 1,
                            finger: { clamp1(($0 - SIMD2<Float>(0.5, 0.58)) / SIMD2<Float>(0.44, 0.127)) },
                            tilt: { clamp1($0) }, attract: Attract(at: { FoilDemo.attract($0) }))
        case "shimmer":
            // The sheen's light, measured in the feed (0...1, y up, clamped as demo.js does). On the detail stage the
            // feed spans about x 0.06...0.94 and 0.24...0.74 up; the finger is mapped there approximately. Until the
            // first touch it drifts on demo.js's two slow sines; the light stays where the finger lifts.
            return InputRig(x: "px", y: "py", rest: [0.62, 0.46], stiffness: 1200, dampingRatio: 1,
                            finger: { SIMD2<Float>(($0.x - 0.0615) / 0.877, ($0.y - 0.242) / 0.498)
                                .clamped(lowerBound: SIMD2(repeating: 0), upperBound: SIMD2(repeating: 1)) },
                            attract: Attract(at: { ShimmerDemo.attract($0) }), holds: true)
        default:
            return nil
        }
    }
}

/// A demo.js's attract motion: where the pointer or tilt target is at `t` seconds after the page opened, and (for
/// rigs with `moveT`) how many seconds ago that target last moved. `resumes` brings it back whenever no finger is
/// down (the web demos that drift again once the pointer leaves); otherwise the first touch ends it for good.
struct Attract {
    let at: (Double) -> SIMD2<Float>
    var since: ((Double) -> Double)?
    var resumes = false
}

private func clamp1(_ v: SIMD2<Float>) -> SIMD2<Float> {
    v.clamped(lowerBound: SIMD2(repeating: -1), upperBound: SIMD2(repeating: 1))
}

/// Pointer trails (spec `live.inputs.trail`): the samples a trail effect draws, (x, y, stamp) with x, y 0...1 of the
/// view, y up, and the stamp the effect-clock second it was recorded at, oldest first. Until the first touch the
/// detail page and the cards draw the demo.js's scripted stroke; after it, LiveModel records the finger.
enum TrailRig {
    /// Breath's stroke, specs/breath.yaml fixture.trail (also breath.js TRAIL.fixture).
    static let breathStroke: [SIMD3<Float>] = [
        [0.13, 0.29, 0.1], [0.16, 0.32097, 0.134], [0.19, 0.35056, 0.168],
        [0.22, 0.37875, 0.202], [0.25, 0.40556, 0.236], [0.28, 0.43097, 0.27],
        [0.31, 0.455, 0.304], [0.34, 0.47764, 0.338], [0.37, 0.49889, 0.372],
        [0.4, 0.51875, 0.406], [0.43, 0.53722, 0.44], [0.46, 0.55431, 0.474],
        [0.49, 0.57, 0.508], [0.52, 0.58431, 0.542], [0.55, 0.59722, 0.576],
        [0.58, 0.60875, 0.61], [0.61, 0.61889, 0.644], [0.64, 0.62764, 0.678],
        [0.67, 0.635, 0.712], [0.7, 0.64097, 0.746], [0.73, 0.64556, 0.78],
        [0.76, 0.64875, 0.814], [0.79, 0.65056, 0.848], [0.82, 0.65097, 0.882],
        [0.85, 0.65, 0.916],
    ]

    static func has(_ name: String) -> Bool { name == "breath" }

    /// The scripted stroke at effect-clock `clock`. Breath (breath/web/demo.js) draws it again every
    /// max(10, regrow + 2) seconds on a clock running 1.2 s ahead, so the first frame is already wiped; the previous
    /// pass stays in the buffer, as the web's does. `still` is the reduced-motion frame: the fixture as it is.
    static func attract(_ name: String, clock: Double, still: Bool, _ k: KnobReader) -> [SIMD3<Float>] {
        guard name == "breath" else { return [] }
        if still { return breathStroke }
        let period = max(10, Double(k.f("regrow")) + 2)
        let current = Int(((max(0, clock) + 1.2) / period).rounded(.down))
        var out: [SIMD3<Float>] = []
        for n in max(0, current - 1)...current {
            let origin = Float(Double(n) * period - 1.2)
            out += breathStroke.map { SIMD3<Float>($0.x, $0.y, origin + $0.z) }
        }
        return out
    }
}

/// One-shot effects: they play once from t = 0 and then hold still. Cards replay them on a loop.
enum OneShot {
    /// Filament, Mercury, Embers, Chalk, the four lettering cards (Typewriter, Embroidery, Watercolour, Sand Script),
    /// Stencil, Rubber, Paperfall, Matchstrike, Compass, Orbit, Tick, Ruler, Lens, Taffy and Swing keep their own one-shot state in
    /// their demos and replay on `DemoFrame.replays`; Frost clamps its own clock to `settled`.
    static let names: Set<String> = ["waxseal", "bearing", "eulercoin", "newton", "wetink", "filament", "mercury", "embers",
                                     "frost", "chalk", "typewriter", "embroidery", "watercolour", "sandscript", "stencil",
                                     "rubber", "paperfall", "matchstrike", "compass", "orbit", "tick", "ruler", "lens",
                                     "taffy", "swing"]
    /// Where the Euler Coin first touches the table (the spec's landing).
    static let coinLand = 0.1706
    /// Wet Ink's pause before the pen touches the card, so the blank card is seen first.
    static let inkLead = 0.45

    /// Seconds after which the effect is still, from each demo.js.
    static func settled(_ name: String, _ k: KnobReader) -> Double {
        switch name {
        case "eulercoin": return coinLand + Double(k.f("settle")) + 0.45
        case "wetink": return 9
        case "frost": return Double(max(0.1, k.f("growth")))
        case "mercury": return 9
        case "chalk": return 5.5
        // The demos below clamp their own clocks; these are each demo.js's settle, for reference.
        case "typewriter", "embroidery": return 7
        case "watercolour": return 11
        case "sandscript": return 6
        case "stencil": return Double(k.f("spray")) + 1.2
        case "rubber": return 5
        case "paperfall": return Double(min(max(k.f("duration"), 2), 6))
        case "matchstrike": return 2.5
        case "embers": return Double(min(max(k.f("life"), 0.6), 4)) + 0.5
        default: return 3
        }
    }
}

/// Newton's press as its demo.js runs it: t is seconds since the finger went down; on release t freezes and the
/// pressure falls on the same unit-step spring at a sixth of the stiffness. Holding 1.4 seconds unlocks.
struct NewtonPress {
    static let hold = 1.4
    let k: Double
    let z: Double

    init(_ reader: KnobReader) {
        k = 110 / min(max(Double(reader.f("weight")), 0.4), 3)
        z = min(max(Double(reader.f("dampingRatio")), 0.35), 1.2)
    }

    var releaseStiffness: Double { k / 6 }
    /// The release is over once its envelope is under a thousandth.
    var releaseLength: Double { 7 / (z * releaseStiffness.squareRoot()) }

    static func unit(_ t: Double, _ k: Double, _ z: Double) -> Double {
        IsomerSpring.value(stiffness: k, dampingRatio: z, from: 0, to: 1, velocity: 0, time: t).value
    }

    func releasePressure(_ tau: Double) -> Double {
        min(max(1 - Self.unit(tau, releaseStiffness, z), 0), 1)
    }

    /// The press-clock time at which the press spring first reaches `p`, so a press during a release picks up
    /// where the rings are.
    func rise(_ p: Double) -> Double {
        let top = z < 1 ? Double.pi / (k.squareRoot() * (1 - z * z).squareRoot()) : 3
        if p >= Self.unit(top, k, z) { return top }
        var lo = 0.0, hi = top
        for _ in 0..<32 {
            let mid = (lo + hi) / 2
            if Self.unit(mid, k, z) < p { lo = mid } else { hi = mid }
        }
        return lo
    }
}
