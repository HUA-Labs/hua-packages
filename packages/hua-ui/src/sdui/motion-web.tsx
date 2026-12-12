"use client";

import React, {
  cloneElement,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  getMotionIntentProjectionCatalog,
  type SDUIWebMotionEffect,
} from "@hua-labs/motion-core/manifest";
import {
  useOfficialElementProgress,
  useSDUIWebEntrance,
  type SDUIWebEntranceOptions,
} from "@hua-labs/motion-core/preview/web";
import { Parallax } from "../components/advanced/Parallax";
import { Box, Image, Section } from "./hosts";
import {
  SDUIRenderer,
  type SDUINodeDecorator,
  type SDUIRendererProps,
} from "./renderer";
import type { SDUIPageSchemaV1 } from "./types";
import { getSDUIWebMotionPlan } from "./web-motion-validation";
import { validateSDUIPageSchemaV1 } from "./validation";

type Declaration<Effect> = Effect extends SDUIWebMotionEffect
  ? Pick<Effect, "nodeId" | "intent" | "trigger"> &
      (Effect extends { sourceId: string } ? { sourceId: string } : unknown) &
      Partial<Omit<Effect, "nodeId" | "intent" | "trigger" | "sourceId">>
  : never;
export type SDUIWebPageSchema = SDUIPageSchemaV1 & {
  webMotion?: readonly Declaration<SDUIWebMotionEffect>[];
};

type ParallaxEffect = Extract<SDUIWebMotionEffect, { intent: "parallax" }>;
type RecordElement = (id: string, element: HTMLElement | null) => void;
type Elements = ReadonlyMap<string, HTMLElement>;

function MotionNode({
  id,
  element,
  record,
  parallax,
}: {
  id: string;
  element: React.ReactElement;
  record: RecordElement;
  parallax?: ParallaxEffect;
}) {
  const ref = useCallback(
    (host: HTMLElement | null) => {
      record(id, host);
    },
    [record, id],
  );
  if (parallax)
    return (
      <Parallax
        aria-hidden="true"
        direction={parallax.direction}
        speed={parallax.speed}
        offset={parallax.offsetPx}
        disableOnMobile
        style={{ pointerEvents: "none" }}
      >
        {element}
      </Parallax>
    );
  return cloneElement(
    element as React.ReactElement<{ ref?: React.Ref<HTMLElement> }>,
    { ref },
  );
}

function Entrance({
  host,
  source,
  ...options
}: SDUIWebEntranceOptions & {
  host?: HTMLElement;
  source?: HTMLElement;
}) {
  useSDUIWebEntrance(host, source, options);
  return null;
}

function Progress({
  effect,
  host,
  source,
}: {
  effect: Extract<SDUIWebMotionEffect, { intent: "progress" }>;
  host?: HTMLElement;
  source?: HTMLElement;
}) {
  const { ref, visualProgress } = useOfficialElementProgress({
    start: effect.start,
    end: effect.end,
    targetKey: effect.sourceId,
  });
  useEffect(() => {
    ref(source ?? null);
    return () => ref(null);
  }, [source, ref]);

  const paint = useRef<((value: number | null) => void) | undefined>(undefined);
  useLayoutEffect(() => {
    const view = host?.ownerDocument.defaultView;
    if (!host?.animate || !view?.MutationObserver || !("scale" in host.style))
      return;

    let animation: Animation | undefined;
    let progress: number | null = null;
    const apply = (value: number | null) => {
      progress = value;
      // Sample authored scale with our effect detached. Reuse the animation
      // object across frames and keep transform-origin entirely in authored CSS.
      animation?.cancel();
      if (value === null || view.getComputedStyle(host).scale !== "none")
        return;
      const frame = { scale: `${value} 1` };
      if (animation) {
        (animation.effect as KeyframeEffect).setKeyframes([frame, frame]);
      } else {
        animation = host.animate([frame, frame], { duration: 1, fill: "both" });
      }
      animation.pause();
      animation.currentTime = 0;
    };
    const resample = () => apply(progress);
    const changes = new view.MutationObserver(resample);
    changes.observe(host, {
      attributes: true,
      attributeFilter: ["class", "style"],
    });
    view.addEventListener("resize", resample);
    paint.current = apply;
    return () => {
      changes.disconnect();
      view.removeEventListener("resize", resample);
      animation?.cancel();
      paint.current = undefined;
    };
  }, [host]);
  useLayoutEffect(() => {
    paint.current?.(source ? visualProgress : null);
  }, [host, source, visualProgress]);
  return null;
}

const hosts = { Box, Section, Image } as const;

export type SDUIWebMotionRendererProps = Omit<
  SDUIRendererProps,
  "schema" | "decorateNode"
> & {
  schema: SDUIWebPageSchema;
  onMotionError?: (errors: readonly string[]) => void;
};

/** Explicit Web preview. Validation failure renders the original content with no motion. */
export function SDUIWebMotionRenderer({
  schema,
  onMotionError,
  ...props
}: SDUIWebMotionRendererProps) {
  const plan = useMemo(() => {
    const document = { ...schema };
    const resolved = getSDUIWebMotionPlan(document);
    if (document.webMotion === undefined) return resolved;
    const errors = validateSDUIPageSchemaV1(document, {
      motionProjectionCatalog: getMotionIntentProjectionCatalog(),
      validateWebMotion: () => resolved.errors,
    });
    return errors.length ? { ...resolved, effects: [], errors } : resolved;
  }, [schema]);
  const parallaxById = useMemo(
    () =>
      new Map(
        plan.effects.flatMap((effect) =>
          effect.intent === "parallax"
            ? [[effect.nodeId, effect] as const]
            : [],
        ),
      ),
    [plan],
  );
  const [elements, setElements] = useState<Elements>(() => new Map());
  const record = useCallback<RecordElement>((id, element) => {
    setElements((current) => {
      if (current.get(id) === (element ?? undefined)) return current;
      const next = new Map(current);
      if (element) next.set(id, element);
      else next.delete(id);
      return next;
    });
  }, []);
  useEffect(() => {
    if (plan.errors.length) onMotionError?.(plan.errors);
  }, [plan, onMotionError]);

  const decorateNode = useCallback<SDUINodeDecorator>(
    (node, element) => {
      if (
        !("id" in node) ||
        typeof node.id !== "string" ||
        !Object.prototype.hasOwnProperty.call(hosts, node.type) ||
        element.type !== hosts[node.type as keyof typeof hosts]
      )
        return element;
      return (
        <MotionNode
          id={node.id}
          element={element}
          record={record}
          parallax={parallaxById.get(node.id)}
        />
      );
    },
    [record, parallaxById],
  );

  return (
    <>
      <SDUIRenderer {...props} schema={schema} decorateNode={decorateNode} />
      {plan.effects.map((effect) => {
        const host = elements.get(effect.nodeId);
        if (effect.intent === "parallax") return null;
        if (effect.intent === "progress")
          return (
            <Progress
              key={effect.nodeId}
              effect={effect}
              host={host}
              source={elements.get(effect.sourceId)}
            />
          );
        if (effect.intent === "stagger")
          return plan.staggerChildren
            .get(effect.nodeId)
            ?.map((id, index) => (
              <Entrance
                key={id}
                host={elements.get(id)}
                source={host}
                trigger="visible"
                durationMs={effect.durationMs}
                delayMs={index * effect.staggerDelayMs}
                direction="up"
                distancePx={32}
              />
            ));
        return (
          <Entrance
            key={effect.nodeId}
            host={host}
            source={host}
            trigger={effect.trigger}
            durationMs={effect.durationMs}
            {...(effect.intent === "slide" && {
              direction: effect.direction,
              distancePx: effect.distancePx,
            })}
          />
        );
      })}
    </>
  );
}
