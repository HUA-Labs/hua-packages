import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  type TableProps,
} from "../Table";

function example(props: Partial<TableProps>) {
  return (
    <Table {...props}>
      <TableHeader>
        <TableRow>
          <TableHead>First</TableHead>
          <TableHead>Middle</TableHead>
          <TableHead>Last</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>A</TableCell>
          <TableCell style={{ textAlign: "right" }}>B</TableCell>
          <TableCell>C</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}

it("switches header presets independently and preserves explicit cell styles", () => {
  const { rerender } = render(
    example({ headerAlign: "balanced", cellAlign: "center" }),
  );
  const table = screen.getByRole("table");
  expect(table).not.toHaveAttribute("headerAlign");
  expect(table).not.toHaveAttribute("cellAlign");
  expect(screen.getByText("B").style.textAlign).toBe("right");
  expect(
    screen
      .getAllByRole("columnheader")
      .map((el) => getComputedStyle(el).textAlign),
  ).toEqual(["left", "center", "right"]);
  expect(getComputedStyle(screen.getByText("A")).textAlign).toBe("center");
  rerender(example({ headerAlign: "center" }));
  expect(getComputedStyle(screen.getByText("First")).textAlign).toBe("center");
  rerender(example({}));
  expect(screen.getByRole("table")).toBe(table);
  expect(getComputedStyle(screen.getByText("Middle")).textAlign).toBe("left");
});
