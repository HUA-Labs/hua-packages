import { describe, it, expect, afterEach } from "vitest";
import { createDot, createDotConfig, dot, dotMap, dotVariants } from "../index";
import { dotCSS, syncClassConfig } from "../class";
import { dot as nativeDot, dotVariants as nativeVariants } from "../native";
import { dot as flutterDot } from "../flutter";

afterEach(() => {
  createDotConfig();
  syncClassConfig();
});
const config = (color: string) => ({
  theme: { colors: { brand: { 500: color } }, spacing: { "4": "19px" } },
});

describe("captured engines and immutable public values", () => {
  it("isolates the first synchronous scope on a freshly created engine", () => {
    const engine = createDot();
    const outer = engine.dotCSS("p-4").css;
    const scoped = engine.dotRunInScope(() => engine.dotCSS("p-8").css);
    expect(scoped.css).toBe(scoped.result);
    expect(engine.dotFlush()).toBe(outer);
  });

  it("captures nested config without freezing caller inputs or sharing with the global path", () => {
    const source = config("#123456");
    const a = createDot(source),
      b = createDot(config("#654321"));
    source.theme.colors.brand[500] = "#ffffff";
    source.theme.spacing["4"] = "99px";
    createDotConfig(config("#ff0000"));
    expect(a.dot("bg-brand-500 p-4")).toEqual({
      backgroundColor: "#123456",
      padding: "19px",
    });
    expect(b.dot("bg-brand-500").backgroundColor).toBe("#654321");
    expect(dot("bg-brand-500").backgroundColor).toBe("#ff0000");
    expect(Object.isFrozen(source.theme.colors.brand)).toBe(false);
  });
  it("keeps legacy setter and explicit class sync but does not leak its returned config", () => {
    const returned = createDotConfig(config("#123456"));
    returned.tokens.colors.brand = "#ff0000";
    syncClassConfig();
    expect(dot("bg-brand-500").backgroundColor).toBe("#123456");
    expect(dotCSS("bg-brand-500").css).toContain("#123456");
  });
  it("protects plain snapshots under strict and sloppy writes while preserving cache identity", () => {
    const a = createDot(),
      value = a.dot("p-4");
    expect(() => {
      (value as any).padding = "99px";
    }).toThrow(TypeError);
    expect(() => Function("v", 'v.padding="99px"')(value)).not.toThrow();
    expect(() =>
      Object.defineProperty(value, "padding", { value: "99px" }),
    ).toThrow(TypeError);
    expect(Reflect.deleteProperty(value, "padding")).toBe(false);
    const copied = structuredClone(value);
    expect(copied).toEqual(value);
    expect(JSON.parse(JSON.stringify(value))).toEqual(value);
    expect(Object.isFrozen(copied)).toBe(false);
    (copied as any).padding = "42px";
    expect(Object.freeze(value)).toBe(value);
    expect(a.dot("p-4")).toBe(value);
    expect(value.padding).toBe("16px");
    expect(() => {
      (dot("p-4") as any).padding = "99px";
    }).toThrow(TypeError);
  });
  it("protects map buckets and non-cached outputs too", () => {
    const a = createDot({ cache: false });
    const m = a.dotMap("p-4 hover:p-8");
    expect(() => {
      (m.hover as any).padding = "0";
    }).toThrow(TypeError);
    expect(() => {
      (dotMap("p-4") as any).base = {};
    }).toThrow(TypeError);
    expect(a.dotMap("p-4 hover:p-8").hover?.padding).toBe("32px");
  });
  it("protects native nested transforms and Flutter gradients without claiming renderer support", () => {
    const a = createDot();
    const native = a.dot("rotate-45", { target: "native" });
    const flutter = a.dot("bg-gradient-to-r from-red-500 to-blue-500", {
      target: "flutter",
    });
    expect(() => {
      (native.transform as any[])[0].rotate = "99deg";
    }).toThrow(TypeError);
    expect(() => {
      (flutter.decoration!.gradient!.colors as any[]).push("red");
    }).toThrow(TypeError);
    expect(() => {
      (nativeDot("rotate-45").transform as any[]).push({ rotate: "0deg" });
    }).toThrow(TypeError);
    expect(() => {
      (flutterDot("p-4").padding as any).left = 99;
    }).toThrow(TypeError);
    expect(a.dot("rotate-45", { target: "native" })).toBe(native);
  });
  it("binds lazy variants to the instance and snapshots their definitions", () => {
    const a = createDot(config("#123456"));
    const definition = {
      base: "p-4",
      variants: { tone: { brand: "bg-brand-500" } },
      defaultVariants: { tone: "brand" as const },
    };
    const variant = a.dotVariants(definition);
    definition.variants.tone.brand = "bg-white";
    createDotConfig(config("#654321"));
    expect(variant()).toEqual({ padding: "19px", backgroundColor: "#123456" });
    expect(() => {
      (variant() as any).padding = "0";
    }).toThrow(TypeError);
    expect(() => {
      (dotVariants({ base: "p-4" })() as any).padding = "0";
    }).toThrow(TypeError);
    const native = createDot({ runtime: "native" }).dotVariants({
      base: "rotate-45",
    });
    expect(() => {
      (native().transform as any[]).push({ rotate: "0deg" });
    }).toThrow(TypeError);
    expect(() => {
      (nativeVariants({ base: "rotate-45" })().transform as any[]).push({
        rotate: "0deg",
      });
    }).toThrow(TypeError);
    expect(() =>
      createDot({ runtime: "flutter" }).dotVariants({ base: "p-4" }),
    ).toThrow(/Flutter/);
  });
  it("names hash and atomic rules by captured config, stable across creation order", () => {
    const a = createDot(config("#123456")),
      b = createDot(config("#654321")),
      again = createDot(config("#123456"));
    for (const naming of ["hash", "atomic"] as const) {
      const ar = a.dotCSS("bg-brand-500 hover:p-4", { naming }),
        br = b.dotCSS("bg-brand-500 hover:p-4", { naming });
      expect(ar.className).not.toBe(br.className);
      expect(again.dotCSS("bg-brand-500 hover:p-4", { naming })).toEqual(ar);
      expect(() => {
        (ar as any).css = "poison";
      }).toThrow(TypeError);
      expect(ar.css).toContain("#123456");
      expect(br.css).toContain("#654321");
    }
  });
  it("isolates two engines and overlapping requests on the same engine including cache hits", async () => {
    const a = createDot(config("#123456")),
      b = createDot(config("#654321"));
    let unblock!: () => void;
    const wait = new Promise<void>((r) => (unblock = r));
    const first = a.dotRunInScopeAsync(async () => {
      const c = a.dotCSS("bg-brand-500");
      await wait;
      a.dotCSS("p-4");
      return c;
    });
    const second = b.dotRunInScopeAsync(async () => {
      b.dotCSS("bg-brand-500");
      unblock();
      return "B";
    });
    const [ar, br] = await Promise.all([first, second]);
    expect(ar.css).toContain("#123456");
    expect(ar.css).not.toContain("#654321");
    expect(br.css).not.toContain("padding:");
    const [one, two] = await Promise.all([
      a.dotRunInScopeAsync(async () => {
        a.dotCSS("bg-brand-500");
        await Promise.resolve();
        return 1;
      }),
      a.dotRunInScopeAsync(async () => {
        a.dotCSS("p-4");
        return 2;
      }),
    ]);
    expect(one.css).not.toContain("padding:");
    expect(two.css).not.toContain("background-color:");
  });
  it("keeps semantic CSS references live and caches owned when another engine resets", () => {
    const a = createDot(),
      b = createDot(config("#123456"));
    const result = a.dot("bg-primary text-foreground");
    const css = a.dotCSS("bg-primary");
    b.dotReset();
    b.clearDotCache();
    expect(a.dot("bg-primary text-foreground")).toBe(result);
    expect(a.dotCSS("bg-primary")).toBe(css);
    expect(result).toEqual({
      backgroundColor: "var(--color-primary)",
      color: "var(--color-foreground)",
    });
  });
});
