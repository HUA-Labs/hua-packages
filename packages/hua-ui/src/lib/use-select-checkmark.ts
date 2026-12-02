import { useEffect, useRef, useState } from "react";

/** Adapt the existing Icon's rendered SVG to the native picker pseudo-element. */
export function useSelectCheckmark() {
  const iconRef = useRef<HTMLSpanElement>(null);
  const [mask, setMask] = useState<string>();

  useEffect(() => {
    const host = iconRef.current;
    if (!host) return;
    let active = true;
    let revision = 0;
    let previous = "";
    const update = () => {
      const svg = host.querySelector("svg");
      const markup = svg?.outerHTML ?? "";
      if (markup === previous) return;
      previous = markup;
      const current = ++revision;
      if (!svg) {
        setMask(undefined);
        return;
      }
      const copy = svg.cloneNode(true) as SVGElement;
      copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      const url = `data:image/svg+xml,${encodeURIComponent(copy.outerHTML)}`;
      // Keep the native check if the image is blocked by CSP or cannot decode.
      const image = new Image();
      image.onload = () => {
        if (active && current === revision) setMask(`url("${url}")`);
      };
      image.onerror = () => {
        if (active && current === revision) setMask(undefined);
      };
      image.src = url;
    };
    const observer = new MutationObserver(update);
    observer.observe(host, {
      subtree: true,
      childList: true,
      attributes: true,
    });
    update();
    return () => {
      active = false;
      observer.disconnect();
    };
  }, []);

  return { iconRef, mask };
}
