import { describe, expect, it } from "vitest";
import { transformSync } from "@babel/core";
import dotAotBabel from "../babel";
import dotAotVite from "../vite";
import { transformSource } from "../extract";

const bodies = [
  `import {dot,createDotConfig} from '@hua-labs/dot'; createDotConfig({theme:{spacing:{4:'37px'}}});`,
  `import {dot} from '@hua-labs/dot'; import {createDotConfig as configure} from '@hua-labs/dot'; configure({});`,
  `import {dot} from '@hua-labs/dot'; import {createDotConfig} from '@hua-labs/dot/native';`,
  `import {dot} from '@hua-labs/dot'; import {createDotConfig} from '@hua-labs/dot/flutter';`,
  `import {dot} from '@hua-labs/dot'; import * as runtime from '@hua-labs/dot'; runtime.createDotConfig({});`,
];

describe("runtime configuration stays at runtime across public transform paths", () => {
  it.each(bodies)("preserves configuration-bearing module %s", (prefix) => {
    const source = `${prefix}\nexport const style = dot("p-4");`;
    expect(transformSource(source)).toBeNull();
    const vite = dotAotVite();
    const transform = vite.transform as (code: string, id: string) => unknown;
    expect(transform(source, "fixture.ts?direct")).toBeNull();
    const babel = transformSync(source, {
      configFile: false,
      babelrc: false,
      plugins: [dotAotBabel],
    })?.code;
    expect(babel).toContain('dot("p-4")');
    expect(babel).not.toContain('padding: "16px"');
  });

  it("does not mistake a foreign helper for the Dot configuration API", () => {
    const source = `import {dot} from '@hua-labs/dot'; import {createDotConfig} from 'other'; export const style=dot('p-4');`;
    expect(transformSource(source)?.extractions).toBe(1);
    const options = {
      configFile: false as const,
      babelrc: false as const,
      plugins: [dotAotBabel],
    };
    expect(transformSync(source, options)?.code).toContain('padding: "16px"');
    // Reusing the same plugin options must not carry a previous file's refusal.
    transformSync(`${bodies[0]} const style=dot('p-4');`, options);
    expect(transformSync(source, options)?.code).toContain('padding: "16px"');
  });

  it("preserves an unresolved literal while extracting a separate valid call", () => {
    const source = `import { dot } from "@hua-labs/dot";
      export const mixed = dot("p-4 fake-utility");
      export const fixed = dot("m-2");`;
    const result = transformSource(source);
    expect(result?.extractions).toBe(1);
    expect(result?.code).toContain('dot("p-4 fake-utility")');
    expect(result?.code).toContain('margin: "8px"');

    const babel = transformSync(source, {
      configFile: false,
      babelrc: false,
      plugins: [dotAotBabel],
    })?.code;
    expect(babel).toContain('dot("p-4 fake-utility")');
    expect(babel).toContain('margin: "8px"');
  });

  it("ignores erased type-only imports on the parser-backed path", () => {
    const source = `import {dot} from '@hua-labs/dot'; import type {createDotConfig} from '@hua-labs/dot'; export const style=dot('p-4');`;
    expect(transformSource(source)?.extractions).toBe(1);
  });
});
