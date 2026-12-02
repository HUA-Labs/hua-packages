import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "../Accordion";
import { Icon } from "../Icon";
import { Table, TableBody, TableCell, TableRow } from "../Table";
import { WebStylesProvider } from "../WebStylesProvider";

function css(fixture: React.ReactNode) {
  return renderToString(<WebStylesProvider>{fixture}</WebStylesProvider>);
}

describe("web recipe migration", () => {
  it("emits Table rules and keeps caller classes and inline sizing", () => {
    const html = css(
      <Table size="sm" variant="striped" className="owner-table">
        <TableBody>
          <TableRow variant="hover">
            <TableCell dot="p-3 md:p-5" style={{ width: 37 }}>
              Value
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );

    expect(html).toContain("owner-table");
    expect(html).toMatch(/<td[^>]*style="width:37px"[^>]*>Value/);
    expect(html).toContain("border-collapse:collapse");
    expect(html).toContain("@media");
    expect(html).toContain(":hover");
    expect(html).toContain("data-hua-table-web");
  });

  it("does not replace explicit property clears with defaults", () => {
    const fixture = (
      <Table>
        <TableBody>
          <TableRow>
            <TableCell dot="p-4" style={{ padding: "" }}>
              Cleared
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    );
    const cell = /<td[^>]*>Cleared/u;
    const legacy = renderToString(fixture).match(cell)?.[0];
    expect(legacy).toBeDefined();
    expect(css(fixture).match(cell)?.[0]).toBe(legacy);
  });

  it("moves Accordion static declarations with its original trigger role", () => {
    const html = css(
      <Accordion dot="p-2 md:p-4">
        <AccordionItem value="first">
          <AccordionTrigger className="owner-trigger">Open</AccordionTrigger>
        </AccordionItem>
      </Accordion>,
    );

    expect(html).toMatch(/<button[^>]*aria-expanded="false"/);
    expect(html).toContain("owner-trigger");
    expect(html).toContain("@media");
    expect(html).not.toMatch(/<button[^>]*style=/);
  });

  it("emits Dot on each Accordion part and keeps content sizing on the region", () => {
    const fixture = (
      <Accordion type="multiple" value={["first"]}>
        <AccordionItem value="first" dot="bg-card/50">
          <AccordionTrigger dot="px-4 md:px-8" style={{ paddingLeft: 17 }}>
            Open
          </AccordionTrigger>
          <AccordionContent dot="px-2 pb-2" style={{ paddingLeft: 11 }}>
            Body
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    );
    const html = css(fixture);
    expect(html).toContain("@media");
    expect(html).toMatch(
      /<button[^>]*aria-expanded="true"[^>]*style="padding-left:17px"/,
    );
    expect(html).toMatch(
      /role="region"[^>]*style="height:0px"><div[^>]*style="padding-left:11px">Body/,
    );
    expect(html).not.toMatch(/<[^>]+ dot=/);
    expect(renderToString(fixture)).toContain("padding-right:8px");
  });

  it("keeps the Icon classDot compatibility path and exposes responsive Dot rules", () => {
    const compat = <Icon name="check" classDot="w-9" size={20} />;
    expect(css(compat)).toBe(renderToString(compat));

    const html = css(<Icon name="check" dot="w-8 md:w-12" size={20} />);
    expect(html).toContain("width:var(--hua-ui-icon-size)");
    expect(html).toContain("--hua-ui-icon-size:20px");
    expect(html).toContain("@media");
  });

  it.each([
    "inherit",
    "initial",
    "unset",
    "revert",
    "revert-layer",
    "var(--missing-size, inherit)",
    "var(--size, var(--other-size, revert-layer))",
    "calc(1rem + var(--offset, 2px))",
  ])(
    "keeps the Icon size expression %s in the width and height context",
    (size) => {
      const fixture = <Icon name="check" size={size} dot="w-5" />;
      const html = css(fixture);
      expect(html).toBe(renderToString(fixture));
      expect(html).toContain(`width:20px;height:${size}`);
    },
  );

  it("keeps ordinary Icon length strings in the shared CSS recipe", () => {
    const html = css(<Icon name="check" size="2rem" style={{ height: 15 }} />);
    expect(html).toContain("--hua-ui-icon-size:2rem;height:15px");
    expect(html).toContain("width:var(--hua-ui-icon-size)");
  });
});
