import { useRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Autocomplete } from "../Autocomplete";

const options = [
  { value: "a", label: "Alpha" },
  { value: "b", label: "Beta" },
];

describe("Autocomplete instance identity", () => {
  it("connects each input only to its own mounted list and active option", () => {
    render(
      <>
        <Autocomplete options={options} />
        <Autocomplete options={options} />
      </>,
    );
    const inputs = screen.getAllByRole("combobox");
    expect(inputs[0].id).not.toBe(inputs[1].id);
    expect(inputs[0]).not.toHaveAttribute("aria-controls");
    // Retain both mounted lists to exercise cross-instance ID ambiguity directly.
    for (const input of inputs) {
      fireEvent.focus(input);
      fireEvent.keyDown(input, { key: "ArrowDown" });
    }
    const lists = screen.getAllByRole("listbox");
    expect(lists[0].id).not.toBe(lists[1].id);
    inputs.forEach((input, i) => {
      expect(
        document.getElementById(input.getAttribute("aria-controls")!),
      ).toBe(lists[i]);
      const active = document.getElementById(
        input.getAttribute("aria-activedescendant")!,
      );
      expect(lists[i]).toContainElement(active);
      expect(active).toHaveTextContent("Alpha");
    });
    // Synthetic focus retains both lists; the most recently opened list owns Escape.
    fireEvent.keyDown(inputs[1], { key: "Escape" });
    expect(inputs[1]).not.toHaveAttribute("aria-controls");
    expect(inputs[1]).not.toHaveAttribute("aria-activedescendant");
    expect(
      document.getElementById(inputs[0].getAttribute("aria-controls")!),
    ).toBe(lists[0]);
  });

  it("keeps wrapper authority while label and explicit input ref target the input", async () => {
    const wrapper = { current: null as HTMLDivElement | null };
    const input = { current: null as HTMLInputElement | null };
    const user = userEvent.setup();
    render(
      <>
        <label htmlFor="project">Project</label>
        <Autocomplete
          id="wrapper"
          ref={wrapper}
          inputId="project"
          inputRef={input}
          options={options}
        />
      </>,
    );
    await user.click(screen.getByText("Project"));
    expect(input.current).toHaveFocus();
    expect(input.current).toBe(
      screen.getByRole("combobox", { name: "Project" }),
    );
    expect(wrapper.current?.id).toBe("wrapper");
    expect(wrapper.current?.tagName).toBe("DIV");
  });

  it("does not detach a stable input callback on edits and honors returned cleanup once", async () => {
    const cleanup = vi.fn();
    const attach = vi.fn((node: HTMLInputElement | null) =>
      node ? cleanup : undefined,
    );
    const { unmount } = render(
      <Autocomplete options={options} inputRef={attach} />,
    );
    const user = userEvent.setup();
    await user.type(screen.getByRole("combobox"), "a");
    expect(attach).toHaveBeenCalledTimes(1);
    expect(cleanup).not.toHaveBeenCalled();
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(attach).toHaveBeenCalledTimes(1);
  });

  it("releases a replaced object ref and excludes missing active options", () => {
    const first = { current: null as HTMLInputElement | null };
    const second = { current: null as HTMLInputElement | null };
    const { rerender, unmount } = render(
      <Autocomplete options={options} inputRef={first} />,
    );
    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    rerender(<Autocomplete options={[]} inputRef={second} />);
    expect(first.current).toBeNull();
    expect(second.current).toBe(input);
    expect(input).not.toHaveAttribute("aria-activedescendant");
    unmount();
    expect(second.current).toBeNull();
  });

  it("selects through the internal ref after composing an external ref without submitting", async () => {
    const submit = vi.fn();
    function Form() {
      const input = useRef<HTMLInputElement>(null);
      const [value, setValue] = useState("");
      return (
        <form onSubmit={submit}>
          <Autocomplete
            options={options}
            inputRef={input}
            value={value}
            onChange={setValue}
          />
          <input type="hidden" name="project" value={value} />
        </form>
      );
    }
    const { container } = render(<Form />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("combobox"));
    await user.keyboard("{ArrowDown}{Enter}");
    expect(screen.getByRole("combobox")).toHaveValue("Alpha");
    expect(new FormData(container.querySelector("form")!).get("project")).toBe(
      "a",
    );
    expect(submit).not.toHaveBeenCalled();
  });
});
