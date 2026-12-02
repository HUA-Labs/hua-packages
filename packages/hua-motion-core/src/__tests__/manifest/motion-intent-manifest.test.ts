import { describe, expect, it } from "vitest";
import {
  getMotionIntentManifest,
  getNativeMotionParityTable,
  motionIntentManifest,
  nativeMotionParityTable,
} from "../../manifest";

describe("motion intent manifest", () => {
  it("separates target list from per-target support level", () => {
    for (const entry of motionIntentManifest) {
      expect(entry.targets).toEqual(["web", "native", "sdui", "mcp"]);
      expect(Object.keys(entry.support).sort()).toEqual([
        "mcp",
        "native",
        "sdui",
        "web",
      ]);
      expect(entry.support.native.target).toBe("native");
      expect(entry.support.native.level).toMatch(
        /^(direct|selected-subset|manifest-only|planned|unsupported)$/,
      );
    }
  });

  it("does not overclaim native parity as full web support", () => {
    const selectedSubsetRows = nativeMotionParityTable.filter(
      (row) => row.nativeSupport === "selected-subset",
    );
    expect(selectedSubsetRows.map((row) => row.id)).toEqual([
      "bounce",
      "spring",
      "pulse",
      "stagger",
    ]);
  });

  it("keeps orchestration manifest-only on native until an RN hook exists", () => {
    const orchestration = nativeMotionParityTable.find(
      (row) => row.id === "orchestration",
    );
    expect(orchestration?.nativeHooks).toEqual([]);
    expect(orchestration?.nativeSupport).toBe("manifest-only");
    expect(orchestration?.supportsNativeReducedMotion).toBe(false);
  });

  it("keeps SDUI support as declaration metadata, not renderer execution", () => {
    for (const entry of motionIntentManifest) {
      expect(entry.support.sdui.target).toBe("sdui");
      expect(entry.support.sdui.level).toBe("manifest-only");
      expect(entry.support.sdui.notes).toContain("schema 1.1.0");
      expect(entry.support.sdui.notes).toContain("renderer execution");
    }
  });

  it("returns stable readonly manifest references from helpers", () => {
    expect(getMotionIntentManifest()).toBe(motionIntentManifest);
    expect(getNativeMotionParityTable()).toBe(nativeMotionParityTable);
  });
});
