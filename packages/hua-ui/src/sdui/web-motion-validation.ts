import {
  parseSDUIWebMotionEffect,
  SDUI_WEB_MOTION_VERSION,
  type SDUIWebMotionEffect,
} from "@hua-labs/motion-core/manifest";
import { resolveConstraints } from "./constraints";
import type { SDUIConstraints } from "./types";
export type SDUIWebMotionPlan = {
  effects: SDUIWebMotionEffect[];
  staggerChildren: ReadonlyMap<string, readonly string[]>;
  errors: string[];
};

type AuthoredNode = {
  id: string;
  type: string;
  props?: Record<string, unknown>;
  constraints?: SDUIConstraints;
  motion?: unknown;
  each?: unknown;
  events?: unknown;
  children?: unknown;
};

const isNode = (node: unknown): node is AuthoredNode =>
  node !== null &&
  typeof node === "object" &&
  "id" in node &&
  typeof node.id === "string" &&
  "type" in node &&
  typeof node.type === "string";

const containers = ["Section", "Box"] as const;
export const sduiWebMotionTargets = {
  fade: { nodeTypes: containers },
  slide: { nodeTypes: containers },
  stagger: { nodeTypes: ["Box"], directChildTypes: containers },
  progress: {
    nodeTypes: ["Box"],
    sourceType: "Section",
    directParent: true,
    decorative: true,
  },
  parallax: { nodeTypes: ["Image"], decorative: true },
} as const;
const container = (node: AuthoredNode) =>
  (containers as readonly string[]).includes(node.type);

/** Resolve exact authored IDs without DOM selectors, data bindings, or host profiles. */
export function getSDUIWebMotionPlan(
  schema: Record<string, unknown>,
): SDUIWebMotionPlan {
  const effects: SDUIWebMotionEffect[] = [];
  const staggerChildren = new Map<string, string[]>();
  const errors: string[] = [];
  const empty = { effects, staggerChildren, errors };
  if (schema.webMotion === undefined) return empty;
  if (schema.schemaVersion !== SDUI_WEB_MOTION_VERSION)
    errors.push(
      `webMotion: requires schemaVersion "${SDUI_WEB_MOTION_VERSION}"`,
    );
  if (!Array.isArray(schema.webMotion))
    errors.push("webMotion: must be an array");
  if (errors.length || !Array.isArray(schema.webMotion)) return empty;

  const nodes = new Map<
    string,
    { node: AuthoredNode; parent?: string; repeats: boolean }
  >();
  function visit(input: unknown, parent?: string, repeats = false) {
    if (!isNode(input)) return;
    if (nodes.has(input.id)) {
      errors.push(`webMotion: duplicate authored node ID "${input.id}"`);
      return;
    }
    repeats ||= input.each !== undefined;
    nodes.set(input.id, { node: input, parent, repeats });
    if (Array.isArray(input.children))
      for (const child of input.children) visit(child, input.id, repeats);
  }
  visit(schema.root);

  const writers = new Map<string, SDUIWebMotionEffect["intent"]>();
  const progressSources: { sourceId: string; path: string }[] = [];
  function claim(id: string, effect: SDUIWebMotionEffect, path: string) {
    if (writers.has(id) || nodes.get(id)?.node.motion !== undefined)
      errors.push(`${path}: multiple motion writers on node "${id}"`);
    writers.set(id, effect.intent);
  }

  schema.webMotion.forEach((input, index) => {
    const path = `webMotion[${index}]`;
    const result = parseSDUIWebMotionEffect(input, path);
    if (!result.effect) {
      errors.push(...result.errors);
      return;
    }
    const effect = result.effect;
    const target = nodes.get(effect.nodeId);
    if (!target || target.repeats) {
      errors.push(
        `${path}.nodeId: must name a unique, non-repeated authored node`,
      );
      return;
    }
    const { node } = target;
    claim(node.id, effect, path);

    if (effect.intent === "progress" || effect.intent === "parallax") {
      const [type] = sduiWebMotionTargets[effect.intent].nodeTypes;
      // The renderer applies constraint attrs after resolved props.
      const attrs =
        node.constraints && resolveConstraints(node.constraints).attrs;
      const hidden =
        attrs && Object.prototype.hasOwnProperty.call(attrs, "aria-hidden")
          ? attrs["aria-hidden"]
          : node.props?.["aria-hidden"];
      if (
        node.type !== type ||
        hidden !== true ||
        node.children !== undefined ||
        node.events !== undefined ||
        node.props?.tabIndex !== undefined ||
        (type === "Image" && node.props?.alt !== "")
      )
        errors.push(
          `${path}.nodeId: requires a decorative ${type} leaf with aria-hidden=true`,
        );
      if (effect.intent === "progress") {
        progressSources.push({ sourceId: effect.sourceId, path });
        const source = nodes.get(effect.sourceId);
        if (
          source?.node.type !== "Section" ||
          target.parent !== effect.sourceId
        )
          errors.push(
            `${path}.sourceId: must name the target's parent Section`,
          );
      }
    } else if (effect.intent === "stagger") {
      const children = node.children;
      if (
        node.type !== "Box" ||
        !Array.isArray(children) ||
        !children.length ||
        !children.every(
          (child) =>
            isNode(child) && container(child) && !nodes.get(child.id)?.repeats,
        )
      ) {
        errors.push(
          `${path}.nodeId: requires a Box with direct, non-repeated Box or Section children`,
        );
      } else {
        for (const child of children) claim(child.id, effect, path);
        staggerChildren.set(
          node.id,
          children.map((child) => child.id),
        );
      }
    } else if (!container(node)) {
      errors.push(`${path}.nodeId: requires a Section or Box`);
    }
    effects.push(effect);
  });

  for (const { sourceId, path } of progressSources) {
    for (
      let id: string | undefined = sourceId;
      id !== undefined;
      id = nodes.get(id)?.parent
    ) {
      const writer = writers.get(id);
      if (writer === "slide" || writer === "stagger") {
        errors.push(
          `${path}.sourceId: scroll source and its ancestors cannot be translated`,
        );
        break;
      }
    }
  }

  return errors.length
    ? { ...empty, effects: [], staggerChildren: new Map() }
    : empty;
}
