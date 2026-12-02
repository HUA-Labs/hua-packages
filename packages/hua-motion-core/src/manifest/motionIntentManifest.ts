export type MotionIntentId =
  | "fade"
  | "slide"
  | "scale"
  | "bounce"
  | "spring"
  | "pulse"
  | "stagger"
  | "orchestration";

export type MotionIntentCategory = "entrance" | "physics" | "loop" | "sequence";

export type MotionTarget = "web" | "native" | "sdui" | "mcp";

export type MotionSupportLevel =
  | "direct"
  | "selected-subset"
  | "manifest-only"
  | "planned"
  | "unsupported";

export interface MotionTargetSupport {
  target: MotionTarget;
  level: MotionSupportLevel;
  notes?: string;
}

export interface MotionIntentManifestEntry {
  id: MotionIntentId;
  label: string;
  category: MotionIntentCategory;
  description: string;
  webHooks: readonly string[];
  nativeHooks: readonly string[];
  profileKeys: readonly string[];
  supportsReducedMotionStrategy: boolean;
  targets: readonly MotionTarget[];
  support: Record<MotionTarget, MotionTargetSupport>;
}

export interface NativeMotionParityRow {
  id: MotionIntentId;
  label: string;
  webHooks: readonly string[];
  nativeHooks: readonly string[];
  nativeSupport: MotionSupportLevel;
  supportsNativeReducedMotion: boolean;
  notes?: string;
}

const targetSupport = (
  target: MotionTarget,
  level: MotionSupportLevel,
  notes?: string,
): MotionTargetSupport => ({ target, level, notes });

const directWeb = (notes?: string) => targetSupport("web", "direct", notes);
const directNative = (notes?: string) =>
  targetSupport("native", "direct", notes);
const selectedNative = (notes?: string) =>
  targetSupport("native", "selected-subset", notes);
const manifestSdui = (notes?: string) =>
  targetSupport("sdui", "manifest-only", notes);
const manifestMcp = (notes?: string) =>
  targetSupport("mcp", "manifest-only", notes);

export const motionIntentManifest = [
  {
    id: "fade",
    label: "Fade",
    category: "entrance",
    description: "Opacity-based entrance or visibility motion.",
    webHooks: ["useFadeIn", "useAutoFade"],
    nativeHooks: ["useFadeIn"],
    profileKeys: ["base.duration", "entrance.fade"],
    supportsReducedMotionStrategy: true,
    targets: ["web", "native", "sdui", "mcp"],
    support: {
      web: directWeb(),
      native: directNative("Backed by React Native Animated opacity."),
      sdui: manifestSdui(
        "SDUI schema 1.1.0 can declare catalog-backed motion intent metadata; renderer execution remains a later adapter gate.",
      ),
      mcp: manifestMcp("Future read-only projection over this manifest."),
    },
  },
  {
    id: "slide",
    label: "Slide",
    category: "entrance",
    description: "Directional translation entrance motion.",
    webHooks: ["useSlideUp", "useSlideDown", "useSlideLeft", "useSlideRight"],
    nativeHooks: [
      "useSlideUp",
      "useSlideDown",
      "useSlideLeft",
      "useSlideRight",
    ],
    profileKeys: ["base.duration", "entrance.slide"],
    supportsReducedMotionStrategy: true,
    targets: ["web", "native", "sdui", "mcp"],
    support: {
      web: directWeb(),
      native: directNative(
        "Backed by React Native Animated translate transforms.",
      ),
      sdui: manifestSdui(
        "SDUI schema 1.1.0 can declare catalog-backed motion intent metadata; renderer execution remains a later adapter gate.",
      ),
      mcp: manifestMcp("Future read-only projection over this manifest."),
    },
  },
  {
    id: "scale",
    label: "Scale",
    category: "entrance",
    description: "Scale-based entrance motion.",
    webHooks: ["useScaleIn", "useAutoScale"],
    nativeHooks: ["useScaleIn"],
    profileKeys: ["base.duration", "entrance.scale"],
    supportsReducedMotionStrategy: true,
    targets: ["web", "native", "sdui", "mcp"],
    support: {
      web: directWeb(),
      native: directNative("Backed by React Native Animated scale transform."),
      sdui: manifestSdui(
        "SDUI schema 1.1.0 can declare catalog-backed motion intent metadata; renderer execution remains a later adapter gate.",
      ),
      mcp: manifestMcp("Future read-only projection over this manifest."),
    },
  },
  {
    id: "bounce",
    label: "Bounce",
    category: "entrance",
    description: "Expressive bounce entrance motion.",
    webHooks: ["useBounceIn"],
    nativeHooks: ["useBounceIn"],
    profileKeys: ["base.duration", "entrance.bounce"],
    supportsReducedMotionStrategy: true,
    targets: ["web", "native", "sdui", "mcp"],
    support: {
      web: directWeb(),
      native: selectedNative("Native subset uses Animated opacity and scale."),
      sdui: manifestSdui(
        "SDUI schema 1.1.0 can declare catalog-backed motion intent metadata; renderer execution remains a later adapter gate.",
      ),
      mcp: manifestMcp("Future read-only projection over this manifest."),
    },
  },
  {
    id: "spring",
    label: "Spring",
    category: "physics",
    description: "Spring physics motion.",
    webHooks: ["useSpringMotion"],
    nativeHooks: ["useSpringMotion"],
    profileKeys: ["spring"],
    supportsReducedMotionStrategy: true,
    targets: ["web", "native", "sdui", "mcp"],
    support: {
      web: directWeb(),
      native: selectedNative(
        "Native subset maps to React Native Animated.spring.",
      ),
      sdui: manifestSdui(
        "SDUI schema 1.1.0 can declare catalog-backed motion intent metadata; renderer execution remains a later adapter gate.",
      ),
      mcp: manifestMcp("Future read-only projection over this manifest."),
    },
  },
  {
    id: "pulse",
    label: "Pulse",
    category: "loop",
    description: "Repeating emphasis motion.",
    webHooks: ["usePulse"],
    nativeHooks: ["usePulse"],
    profileKeys: ["interaction.pulse"],
    supportsReducedMotionStrategy: true,
    targets: ["web", "native", "sdui", "mcp"],
    support: {
      web: directWeb(),
      native: selectedNative("Native subset uses an Animated looping pulse."),
      sdui: manifestSdui(
        "SDUI schema 1.1.0 can declare catalog-backed motion intent metadata; renderer execution remains a later adapter gate.",
      ),
      mcp: manifestMcp("Future read-only projection over this manifest."),
    },
  },
  {
    id: "stagger",
    label: "Stagger",
    category: "sequence",
    description: "Per-item delayed entrance motion.",
    webHooks: ["useStagger"],
    nativeHooks: ["useStagger"],
    profileKeys: ["stagger"],
    supportsReducedMotionStrategy: true,
    targets: ["web", "native", "sdui", "mcp"],
    support: {
      web: directWeb(),
      native: selectedNative("Native subset staggers Animated child hooks."),
      sdui: manifestSdui(
        "SDUI schema 1.1.0 can declare catalog-backed motion intent metadata; renderer execution remains a later adapter gate.",
      ),
      mcp: manifestMcp("Future read-only projection over this manifest."),
    },
  },
  {
    id: "orchestration",
    label: "Orchestration",
    category: "sequence",
    description: "Timeline and multi-step motion sequencing.",
    webHooks: ["useOrchestration", "useSequence"],
    nativeHooks: [],
    profileKeys: ["stagger", "base"],
    supportsReducedMotionStrategy: true,
    targets: ["web", "native", "sdui", "mcp"],
    support: {
      web: directWeb("Timeline helpers are web-first in the current package."),
      native: targetSupport(
        "native",
        "manifest-only",
        "Native consumers can inspect intent metadata, but no RN orchestration hook is exported yet.",
      ),
      sdui: manifestSdui(
        "SDUI schema 1.1.0 can declare catalog-backed motion intent metadata; renderer execution remains a later adapter gate.",
      ),
      mcp: manifestMcp("Future read-only projection over this manifest."),
    },
  },
] as const satisfies readonly MotionIntentManifestEntry[];

export const nativeMotionParityTable = motionIntentManifest.map((entry) => ({
  id: entry.id,
  label: entry.label,
  webHooks: entry.webHooks,
  nativeHooks: entry.nativeHooks,
  nativeSupport: entry.support.native.level,
  supportsNativeReducedMotion:
    entry.support.native.level !== "unsupported" &&
    entry.support.native.level !== "manifest-only" &&
    entry.supportsReducedMotionStrategy,
  notes: entry.support.native.notes,
})) satisfies readonly NativeMotionParityRow[];

export function getMotionIntentManifest(): readonly MotionIntentManifestEntry[] {
  return motionIntentManifest;
}

export function getNativeMotionParityTable(): readonly NativeMotionParityRow[] {
  return nativeMotionParityTable;
}
