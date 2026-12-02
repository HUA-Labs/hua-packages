import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { WebStylesProvider } from "../../WebStylesProvider";
import { TiltCard } from "../TiltCard";

it("binds the card's inline background to the generated dark rule", () => {
  const html = renderToStaticMarkup(
    <WebStylesProvider>
      <TiltCard dot="bg-white dark:bg-gray-800" />
    </WebStylesProvider>,
  );
  const root = document.createElement("template");
  root.innerHTML = html;
  const card = root.content.querySelector("div")!;
  const variable = card.style.backgroundColor.match(/^var\((--[^,]+)/)?.[1];

  expect(variable).toBeDefined();
  const css = root.content.querySelector("style")?.textContent;
  expect(css).toContain(".dark");
  expect(css).toContain(`${variable}:`);
});

it("preserves gap declaration order when a caller mixes grid aliases and standard properties", () => {
  function rootStyle(style: React.CSSProperties) {
    const template = document.createElement("template");
    template.innerHTML = renderToStaticMarkup(
      <WebStylesProvider>
        <TiltCard dot="grid gap-4 bg-white dark:bg-gray-800" style={style} />
      </WebStylesProvider>,
    );
    return template.content.querySelector("div")!.style;
  }

  const mixed = rootStyle({ rowGap: 10, gridColumnGap: 13 });
  expect(mixed.rowGap).toBe("10px");
  expect(mixed.columnGap).toBe("13px");
  expect(rootStyle({ gridGap: 8, rowGap: 12 }).rowGap).toBe("12px");
  expect(rootStyle({ rowGap: 12, gridGap: 8 }).rowGap).toBe("8px");
  expect(rootStyle({ gridGap: "9px 15px", rowGap: undefined }).gap).toBe(
    "9px 15px",
  );
  expect(rootStyle({ gridRowGap: 12, rowGap: undefined }).rowGap).toBe("12px");
});
