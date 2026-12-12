import { useEffect, useRef } from "react";
import { observeElement } from "../utils/sharedIntersectionObserver";

export interface SDUIWebEntranceOptions {
  trigger: "mount" | "visible";
  durationMs: number;
  delayMs?: number;
  direction?: "up" | "down" | "left" | "right";
  distancePx?: number;
}

const fromTranslation = (
  direction: NonNullable<SDUIWebEntranceOptions["direction"]>,
  distance: number,
) =>
  ({
    up: `0px ${distance}px`,
    down: `0px ${-distance}px`,
    left: `${distance}px 0px`,
    right: `${-distance}px 0px`,
  })[direction];

/** Start at attachment or original viewport entry. The static host stays readable. */
export function useSDUIWebEntrance(
  element: HTMLElement | undefined,
  source: HTMLElement | undefined,
  {
    trigger,
    durationMs,
    delayMs = 0,
    direction,
    distancePx = 0,
  }: SDUIWebEntranceOptions,
) {
  const completed = useRef(new WeakSet<HTMLElement>());
  useEffect(() => {
    const view = element?.ownerDocument.defaultView;
    if (
      !element ||
      !view?.matchMedia ||
      !element.animate ||
      !durationMs ||
      completed.current.has(element)
    )
      return;
    if (trigger === "visible" && (!source || !view.IntersectionObserver))
      return;

    const media = view.matchMedia("(prefers-reduced-motion: reduce)");
    let animation: Animation | undefined;
    let stopObserving: (() => void) | undefined;
    const present = () => {
      completed.current.add(element);
      animation?.cancel();
      stopObserving?.();
    };
    const start = () => {
      if (completed.current.has(element)) return;
      if (
        media.matches ||
        element.contains(element.ownerDocument.activeElement)
      ) {
        present();
        return;
      }
      const computed = view.getComputedStyle(element);
      // Translating a host with a pre-existing translate channel would obscure its layout.
      if (direction && computed.translate !== "none") {
        present();
        return;
      }
      const from = direction
        ? fromTranslation(direction, distancePx)
        : undefined;
      animation = element.animate(
        [
          { opacity: 0, ...(from && { translate: from }) },
          { opacity: computed.opacity, ...(from && { translate: "0px 0px" }) },
        ],
        {
          duration: durationMs,
          delay: delayMs,
          easing: "ease-out",
          fill: "backwards",
        },
      );
      animation.onfinish = present;
    };
    const preferenceChanged = () => {
      if (media.matches) present();
    };
    element.addEventListener("focusin", present);
    media.addEventListener("change", preferenceChanged);
    if (media.matches) present();
    else if (trigger === "mount") start();
    else if (source) {
      stopObserving = observeElement(
        source,
        (entry) => {
          if (entry.isIntersecting) start();
        },
        { threshold: 0 },
        true,
      );
    }

    return () => {
      element.removeEventListener("focusin", present);
      media.removeEventListener("change", preferenceChanged);
      stopObserving?.();
      if (animation) animation.onfinish = null;
      animation?.cancel();
    };
  }, [element, source, trigger, durationMs, delayMs, direction, distancePx]);
}
