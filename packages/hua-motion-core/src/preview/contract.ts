import examples from "../../preview/app-motion-recipes.v1.json";
import {
  motionIntentManifest,
  type MotionIntentId,
} from "../manifest/motionIntentManifest";
import { neutral } from "../profiles/neutral";
import { hua } from "../profiles/hua";

const schema = "hua.app-motion.preview.v1";
const triggers = {
  fade: "mount",
  stagger: "mount",
  scale: "press",
} as const satisfies Partial<Record<MotionIntentId, string>>;
type Intent = keyof typeof triggers;
const profileNames = ["neutral", "hua"] as const;
const commonFields = ["schema", "motion", "durationMs"];
const motionFields = [
  "intent",
  "trigger",
  "profile",
  "reducedMotion",
  "target",
  "disabled",
];
const msRange = "integer 0..60000 milliseconds";
const scaleRange = "number greater than 0 and at most 1";
const intents = motionIntentManifest
  .filter((entry) => Object.prototype.hasOwnProperty.call(triggers, entry.id))
  .map((entry) => entry.id as Intent);

export const appMotionCatalog = {
  schema,
  targets: ["web", "native"] as const,
  examples,
  externalConsumers: {
    flutter: {
      package: "hua_motion_flutter",
      installation: "pub path dependency",
      decoder: "HuaMotionRecipes.fromJson",
      input: "Pass the complete examples object with fade, stagger and press.",
      requiredMotion: { profile: "neutral", reducedMotion: "skip" },
      requiredTiming: {
        fade: ["durationMs"],
        stagger: ["durationMs", "staggerDelayMs"],
        press: ["durationMs", "pressedScale"],
      },
      unsupportedFields: ["motion.target", "motion.disabled", "easing"],
      unknownOrMissingFields: "FormatException",
      curve: "linear",
      verifiedOn: [
        "Flutter test engine on macOS arm64",
        "Flutter Web in Chromium",
      ],
    },
  },
  intents: intents.map((intent) => ({
    intent,
    trigger: triggers[intent],
    fields: [
      ...commonFields,
      ...(intent === "stagger"
        ? ["staggerDelayMs"]
        : intent === "scale"
          ? ["pressedScale"]
          : []),
    ],
  })),
  motionFields,
  profiles: profileNames,
  reducedMotion: ["skip"],
  options: {
    durationMs: msRange,
    staggerDelayMs: msRange,
    pressedScale: scaleRange,
  },
  fixture: "preview/app-motion-recipes.v1.json",
};
export interface AppMotionPlan {
  intent: Intent;
  disabled: boolean;
  durationMs: number;
  staggerDelayMs: number;
  pressedScale: number;
}
export interface AppMotionIssue {
  path: string;
  allowed: readonly string[];
}
type Result =
  | { ok: true; plan: AppMotionPlan }
  | { ok: false; issues: AppMotionIssue[] };
const record = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
export function validateAppMotionRecipe(
  input: unknown,
  target: unknown,
): Result {
  const issues: AppMotionIssue[] = [];
  const issue = (path: string, ...allowed: string[]) => {
    issues.push({ path, allowed });
  };
  if (target !== "web" && target !== "native")
    issue("target", ...appMotionCatalog.targets);
  if (!record(input))
    return {
      ok: false,
      issues: [...issues, { path: "recipe", allowed: ["object"] }],
    };
  if (input.schema !== schema) issue("recipe.schema", schema);
  if (!record(input.motion))
    return {
      ok: false,
      issues: [...issues, { path: "recipe.motion", allowed: ["object"] }],
    };
  const motion = input.motion;
  const entry = appMotionCatalog.intents.find(
    (item) => item.intent === motion.intent,
  );
  if (!entry) issue("recipe.motion.intent", ...intents);
  if (entry && motion.trigger !== entry.trigger)
    issue("recipe.motion.trigger", entry.trigger);
  const fields = entry?.fields ?? commonFields;
  for (const key of Object.keys(input))
    if (!fields.includes(key)) issue("recipe." + key, ...fields);
  for (const key of Object.keys(motion))
    if (!motionFields.includes(key))
      issue("recipe.motion." + key, ...motionFields);
  const {
    profile = "neutral",
    reducedMotion = "skip",
    disabled = false,
  } = motion;
  if (profile !== "neutral" && profile !== "hua")
    issue("recipe.motion.profile", ...profileNames);
  if (reducedMotion !== "skip") issue("recipe.motion.reducedMotion", "skip");
  if (typeof disabled !== "boolean")
    issue("recipe.motion.disabled", "true", "false");
  if (motion.target !== undefined && motion.target !== target)
    issue(
      "recipe.motion.target",
      ...appMotionCatalog.targets.filter((t) => t === target),
    );
  const defaults = profile === "hua" ? hua : neutral;
  const durationMs =
    input.durationMs === undefined
      ? entry?.intent === "scale"
        ? defaults.interaction.hover.duration
        : defaults.base.duration
      : input.durationMs;
  const staggerDelayMs =
    input.staggerDelayMs === undefined
      ? defaults.stagger.perItem
      : input.staggerDelayMs;
  const pressedScale =
    input.pressedScale === undefined
      ? defaults.entrance.scale.from
      : input.pressedScale;
  const ms = (v: unknown): v is number =>
    typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 60000;
  if (!ms(durationMs)) issue("recipe.durationMs", msRange);
  if (entry?.intent === "stagger" && !ms(staggerDelayMs))
    issue("recipe.staggerDelayMs", msRange);
  if (
    entry?.intent === "scale" &&
    !(typeof pressedScale === "number" && pressedScale > 0 && pressedScale <= 1)
  )
    issue("recipe.pressedScale", scaleRange);
  if (issues.length || !entry) return { ok: false, issues };
  return {
    ok: true,
    plan: {
      intent: entry.intent,
      disabled: disabled as boolean,
      durationMs: durationMs as number,
      staggerDelayMs: staggerDelayMs as number,
      pressedScale: pressedScale as number,
    },
  };
}
