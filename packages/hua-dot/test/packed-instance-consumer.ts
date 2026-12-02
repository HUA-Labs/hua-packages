import {
  createDot,
  createDotConfig,
  dot,
  type DotUserConfig,
} from "@hua-labs/dot";
import { dotCSS, syncClassConfig } from "@hua-labs/dot/class";

export const utility =
  "p-4 bg-brand-500 text-white hover:bg-primary focus:text-foreground";
export const definitions = {
  A: {
    theme: { colors: { brand: { 500: "#123456" } }, spacing: { "4": "18px" } },
  },
  B: {
    theme: { colors: { brand: { 500: "#654321" } }, spacing: { "4": "26px" } },
  },
} satisfies Record<string, DotUserConfig>;
export function pair() {
  return { A: createDot(definitions.A), B: createDot(definitions.B) };
}
const declarations = (style: Readonly<Record<string, string | number>>) =>
  Object.entries(style)
    .map(
      ([k, v]) => `${k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}:${v}`,
    )
    .join(";");
export async function render() {
  const engines = pair();
  let release!: () => void;
  const rendezvous = new Promise<void>((r) => (release = r));
  const a = engines.A.dotRunInScopeAsync(async () => {
    const c = engines.A.dotCSS(utility);
    await rendezvous;
    return c;
  });
  const b = engines.B.dotRunInScopeAsync(async () => {
    const c = engines.B.dotCSS(utility);
    release();
    return c;
  });
  const [A, B] = await Promise.all([a, b]);
  const html =
    `<h1>서로 간섭하지 않는 두 Dot 설정</h1><p>같은 utility를 쓰지만 A와 B는 색·간격·캐시·CSS를 따로 소유합니다. 테마 변수는 엔진을 다시 만들지 않고 바뀝니다.</p><button id="outside">초점 밖으로</button><button id="theme">테마 바꾸기</button><button id="mutation">반환값 쓰기 시도</button><output id="mutation-result"></output>` +
    (["A", "B"] as const)
      .map((id) => {
        const engine = engines[id],
          css = id === "A" ? A : B,
          atomic = engine.dotCSS(utility, { naming: "atomic" });
        return `<section id="scope-${id}" style="--color-primary:${id === "A" ? "#117744" : "#8855bb"};--color-foreground:${id === "A" ? "#102030" : "#f1e2d3"}"><h2>설정 ${id}</h2><p>인라인 · hash class · atomic class · instance variants</p><button class="sample" id="${id}-inline" style="${declarations(engine.dot(utility))}">인라인</button><button id="${id}-class" class="sample ${css.result.className}">클래스</button><button id="${id}-atomic" class="sample ${atomic.className}">Atomic</button><button id="${id}-variant" class="sample" style="${declarations(engine.dotVariants({ base: "p-4 bg-brand-500 text-white" })())}">Variants</button><style>${atomic.css}</style></section>`;
      })
      .join("");
  return {
    html,
    css: A.css + "\n" + B.css,
    ssr: { A, B },
    names: { A: A.result.className, B: B.result.className },
  };
}

export function mount() {
  const engines = pair();
  const maps = { A: engines.A.dotMap(utility), B: engines.B.dotMap(utility) };
  const cache = JSON.stringify(maps);
  let override: Record<string, string> = {};
  const draw = (id: "A" | "B") => {
    const e = document.getElementById(id + "-inline")!;
    const map = maps[id];
    e.removeAttribute("style");
    Object.assign(
      e.style,
      map.base,
      e.matches(":hover") ? map.hover : {},
      e.matches(":focus") ? map.focus : {},
      override,
    );
    for (const route of ["class", "atomic"]) {
      const host = document.getElementById(id + "-" + route)!;
      host.style.backgroundColor = override.backgroundColor || "";
      host.style.color = override.color || "";
    }
  };
  for (const id of ["A", "B"] as const) {
    const expected = engines[id].dotCSS(utility).className;
    if (!document.getElementById(id + "-class")!.classList.contains(expected))
      throw new Error("SSR/client namespace mismatch");
    for (const event of ["mouseenter", "mouseleave", "focus", "blur"])
      document
        .getElementById(id + "-inline")!
        .addEventListener(event, () => draw(id));
  }
  document.getElementById("theme")!.onclick = () => {
    for (const id of ["A", "B"])
      document
        .getElementById("scope-" + id)!
        .style.setProperty(
          "--color-primary",
          id === "A" ? "#225588" : "#996622",
        );
  };
  document.getElementById("mutation")!.onclick = () => {
    let refused = 0;
    const value = engines.A.dot("p-4");
    try {
      if (!Reflect.set(value, "padding", "999px")) refused++;
    } catch {
      refused++;
    }
    try {
      if (!Reflect.set(maps.A.hover!, "backgroundColor", "red")) refused++;
    } catch {
      refused++;
    }
    document.getElementById("mutation-result")!.textContent =
      refused === 2 && engines.A.dot("p-4").padding === "18px"
        ? "쓰기 거부 · 다음 소비자 정상"
        : "FAIL";
  };
  // Legacy global setup deliberately differs; the mounted pair must remain unchanged.
  createDotConfig({ theme: { colors: { brand: { 500: "#ff0000" } } } });
  syncClassConfig();
  return {
    override(value: Record<string, string>) {
      override = value;
      draw("A");
      draw("B");
    },
    cacheUnchanged() {
      return (
        cache === JSON.stringify(maps) &&
        engines.A.dotMap(utility) === maps.A &&
        engines.B.dotMap(utility) === maps.B
      );
    },
    legacy: { root: dot("bg-brand-500"), class: dotCSS("bg-brand-500") },
    engines,
  };
}

// Type-only regression assertions: never invoked in the actual consumer.
export function readonlyTypes() {
  const engine = createDot();
  const value = engine.dot("p-4");
  // @ts-expect-error cached public results are readonly
  value.padding = "0";
  const native = createDot({ runtime: "native" }).dot("rotate-45");
  // @ts-expect-error nested native output is readonly
  native.transform!.push({ rotate: "0deg" });
  const flutter = engine.dot("bg-gradient-to-r from-red-500 to-blue-500", {
    target: "flutter",
  });
  // @ts-expect-error nested Flutter recipe is readonly
  flutter.decoration!.gradient!.colors.push("red");
  const variants = engine.dotVariants({ base: "p-4" });
  // @ts-expect-error variant results are readonly too
  variants().padding = "0";
}
