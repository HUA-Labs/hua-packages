import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Select } from "../Select";
import { FormControl } from "../FormControl";
const options = <option value="west">West</option>;
describe("Select native label ownership", () => {
  it("uses its explicit native label", () => {
    render(
      <>
        <label htmlFor="country">Country</label>
        <Select id="country">{options}</Select>
      </>,
    );
    expect(screen.getByRole("combobox")).toHaveAccessibleName("Country");
  });
  it("uses its wrapping native label", () => {
    render(
      <label>
        Priority<Select>{options}</Select>
      </label>,
    );
    expect(screen.getByRole("combobox")).toHaveAccessibleName("Priority");
  });
  it("uses FormControl's generated label identity", () => {
    render(
      <FormControl label="Delivery">
        <Select>{options}</Select>
      </FormControl>,
    );
    expect(screen.getByRole("combobox")).toHaveAccessibleName("Delivery");
  });
  it("keeps caller aria-label precedence", () => {
    render(
      <label>
        Visible<Select aria-label="Caller">{options}</Select>
      </label>,
    );
    expect(screen.getByRole("combobox")).toHaveAccessibleName("Caller");
  });
  it("keeps aria-labelledby precedence", () => {
    render(
      <>
        <span id="reference">Reference</span>
        <Select aria-label="Caller" aria-labelledby="reference">
          {options}
        </Select>
      </>,
    );
    expect(screen.getByRole("combobox")).toHaveAccessibleName("Reference");
  });
  it("keeps native labeling with a placeholder", () => {
    render(
      <label>
        Category<Select placeholder="Choose">{options}</Select>
      </label>,
    );
    expect(screen.getByRole("combobox")).toHaveAccessibleName("Category");
  });
  it("does not invent a localized name for an unlabeled field", () => {
    render(<Select>{options}</Select>);
    expect(screen.getByRole("combobox")).not.toHaveAttribute("aria-label");
    expect(screen.getByRole("combobox")).toHaveAccessibleName("");
  });
});
