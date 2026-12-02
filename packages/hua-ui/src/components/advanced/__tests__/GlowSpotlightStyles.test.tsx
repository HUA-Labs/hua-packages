import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { WebStylesProvider } from "../../WebStylesProvider";
import { GlowCard } from "../GlowCard";
import { SpotlightCard } from "../SpotlightCard";

it.each([
  ["GlowCard", GlowCard],
  ["SpotlightCard", SpotlightCard],
] as const)(
  "%s binds responsive padding to the card hosting the caller class",
  (_name, Card) => {
    const template = document.createElement("template");
    template.innerHTML = renderToStaticMarkup(
      <WebStylesProvider>
        <Card className="app-card" dot="p-6 md:p-8">
          Content
        </Card>
      </WebStylesProvider>,
    );

    const card = template.content.querySelector<HTMLDivElement>(".app-card")!;
    const paddingVariable = card
      .getAttribute("style")
      ?.match(/padding-left:var\((--[^,]+)/)?.[1];
    expect(paddingVariable).toBeDefined();
    const css = template.content.querySelector("style")?.textContent;
    expect(css).toContain("@media");
    expect(css).toContain(`${paddingVariable}:`);
  },
);

it.each([
  ["GlowCard", GlowCard],
  ["SpotlightCard", SpotlightCard],
] as const)(
  "%s binds whole and top border rules on the same host",
  (_name, Card) => {
    const template = document.createElement("template");
    template.innerHTML = renderToStaticMarkup(
      <WebStylesProvider>
        <Card
          className="app-card"
          dot="border-2 md:border-4 dark:border-t-red-500"
        />
      </WebStylesProvider>,
    );
    const card = template.content.querySelector(".app-card")!;
    const generatedClass = [...card.classList].find(
      (name) => name !== "app-card",
    );
    // The browser applies the emitted declarations in order after hydration.
    expect(card.getAttribute("style")).toContain("border-width:2px");
    const rules = template.content.querySelector("style")?.textContent;
    expect(rules).toContain(`.${generatedClass}`);
    expect(rules).toContain("border-width: 4px");
    expect(rules).toContain("border-top-color:");
  },
);
