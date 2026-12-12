/** Document-authored Web execution. The V1.1 intent projection remains unchanged. */
export const SDUI_WEB_MOTION_VERSION = "1.2.0" as const;

// Options carry explicit units. A tuple describes the inclusive range and default.
const durationMs = [0, 2000, 240] as const;
const directions = ["up", "down", "left", "right"] as const;
const entrances = ["mount", "visible"] as const;
export const sduiWebMotionCatalog = {
  fade: { triggers: entrances, options: { durationMs } },
  slide: {
    triggers: entrances,
    options: { durationMs, direction: directions, distancePx: [0, 160, 32] },
  },
  stagger: {
    triggers: ["visible"],
    options: { durationMs, staggerDelayMs: [0, 500, 80] },
  },
  progress: {
    triggers: ["scroll"],
    options: { start: [0, 1, 0.1], end: [0, 1, 0.9] },
  },
  parallax: {
    triggers: ["scroll"],
    options: {
      direction: directions,
      speed: [0, 1, 0.12],
      offsetPx: [-100, 100, 0],
    },
  },
} as const;

type Direction = (typeof directions)[number];
type EntranceTrigger = (typeof entrances)[number];
type Effect<
  T extends keyof typeof sduiWebMotionCatalog,
  Trigger extends string,
> = {
  nodeId: string;
  intent: T;
  trigger: Trigger;
};
export type SDUIWebMotionEffect =
  | (Effect<"fade", EntranceTrigger> & { durationMs: number })
  | (Effect<"slide", EntranceTrigger> & {
      durationMs: number;
      direction: Direction;
      distancePx: number;
    })
  | (Effect<"stagger", "visible"> & {
      durationMs: number;
      staggerDelayMs: number;
    })
  | (Effect<"progress", "scroll"> & {
      sourceId: string;
      start: number;
      end: number;
    })
  | (Effect<"parallax", "scroll"> & {
      direction: Direction;
      speed: number;
      offsetPx: number;
    });

export function parseSDUIWebMotionEffect(
  input: unknown,
  path: string,
):
  | { effect: SDUIWebMotionEffect; errors?: never }
  | { effect?: never; errors: string[] } {
  if (!input || typeof input !== "object" || Array.isArray(input))
    return { errors: [`${path}: must be a Web motion effect object`] };

  const raw = input as Record<string, unknown>;
  const intent = raw.intent;
  if (
    typeof intent !== "string" ||
    !Object.prototype.hasOwnProperty.call(sduiWebMotionCatalog, intent)
  )
    return {
      errors: [
        `${path}.intent: must be one of ${Object.keys(sduiWebMotionCatalog).join(", ")}`,
      ],
    };

  const definition =
    sduiWebMotionCatalog[intent as keyof typeof sduiWebMotionCatalog];
  const keys = [
    "nodeId",
    "intent",
    "trigger",
    ...Object.keys(definition.options),
  ];
  if (intent === "progress") keys.push("sourceId");
  const errors = Object.keys(raw)
    .filter((key) => !keys.includes(key))
    .map((key) => `${path}: unexpected Web motion field "${key}"`);
  for (const key of intent === "progress"
    ? ["nodeId", "sourceId"]
    : ["nodeId"]) {
    if (typeof raw[key] !== "string" || !raw[key].trim())
      errors.push(`${path}.${key}: must name an authored node ID`);
  }
  if (!(definition.triggers as readonly unknown[]).includes(raw.trigger))
    errors.push(
      `${path}.trigger: must be one of ${definition.triggers.join(", ")}`,
    );

  const selected: Record<string, unknown> = {};
  for (const [key, option] of Object.entries(definition.options)) {
    const value = raw[key];
    if (typeof option[0] === "string") {
      const choice = value === undefined ? option[0] : value;
      if (!(option as readonly unknown[]).includes(choice))
        errors.push(`${path}.${key}: must be one of ${option.join(", ")}`);
      selected[key] = choice;
    } else {
      const [min, max, defaultValue] = option as readonly [
        number,
        number,
        number,
      ];
      const number = value === undefined ? defaultValue : value;
      if (
        typeof number !== "number" ||
        !Number.isFinite(number) ||
        number < min ||
        number > max ||
        (key.endsWith("Ms") && !Number.isInteger(number))
      )
        errors.push(
          `${path}.${key}: must be ${key.endsWith("Ms") ? "an integer" : "a number"} in [${min}, ${max}]`,
        );
      selected[key] = number;
    }
  }
  if (
    intent === "progress" &&
    typeof selected.start === "number" &&
    typeof selected.end === "number" &&
    selected.start >= selected.end
  )
    errors.push(`${path}.end: must be greater than start`);

  if (errors.length) return { errors };
  return {
    effect: {
      nodeId: raw.nodeId,
      intent,
      trigger: raw.trigger,
      ...(intent === "progress" && { sourceId: raw.sourceId }),
      ...selected,
    } as SDUIWebMotionEffect,
  };
}
