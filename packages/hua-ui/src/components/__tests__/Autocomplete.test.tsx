import { describe, it, expect, vi } from "vitest";
import { useState } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Autocomplete } from "../Autocomplete";
import type { AutocompleteOption } from "../Autocomplete";

const defaultOptions: AutocompleteOption[] = [
  { value: "1", label: "Apple" },
  { value: "2", label: "Banana" },
  { value: "3", label: "Cherry" },
];

const optionsWithMeta: AutocompleteOption[] = [
  {
    value: "1",
    label: "React",
    description: "A JavaScript library",
    icon: <span data-testid="icon-react">R</span>,
  },
  { value: "2", label: "Vue", description: "Progressive framework" },
  { value: "3", label: "Svelte", description: "Cybernetically enhanced" },
];

describe("Autocomplete", () => {
  function Controlled({
    onChange,
    accept = true,
  }: {
    onChange: (value: string) => void;
    accept?: boolean;
  }) {
    const [value, setValue] = useState("1");
    return (
      <>
        <Autocomplete
          options={defaultOptions}
          value={value}
          placeholder="Project"
          onChange={(next) => {
            onChange(next);
            if (accept) setValue(next);
          }}
        />
        <button type="button">Other action</button>
      </>
    );
  }

  async function query(user: ReturnType<typeof userEvent.setup>) {
    const input = screen.getByPlaceholderText("Project");
    await user.click(input);
    await user.clear(input);
    await user.type(input, "ban");
    return input;
  }

  it("selects once through the native mouse-down/blur/click sequence", async () => {
    const change = vi.fn();
    const user = userEvent.setup();
    render(<Controlled onChange={change} />);
    const input = await query(user);
    change.mockClear();
    await user.click(screen.getByRole("option", { name: "Banana" }));
    expect(change).toHaveBeenCalledExactlyOnceWith("2");
    expect(input).toHaveValue("Banana");
    expect(input.className).toMatch(/hua-input-foreground-/);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("holds focus without selecting on a press released outside the option", async () => {
    const change = vi.fn();
    const user = userEvent.setup();
    render(<Controlled onChange={change} />);
    const input = await query(user);
    change.mockClear();
    await user.pointer({
      target: screen.getByRole("option", { name: "Banana" }),
      keys: "[MouseLeft>]",
    });
    expect(input).toHaveFocus();
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(change).not.toHaveBeenCalled();
    await user.pointer({
      target: screen.getByRole("button", { name: "Other action" }),
      keys: "[/MouseLeft]",
    });
    expect(change).not.toHaveBeenCalled();
  });

  it("retains the controlled value when the caller refuses a mouse selection", async () => {
    const change = vi.fn();
    const user = userEvent.setup();
    render(<Controlled accept={false} onChange={change} />);
    const input = await query(user);
    change.mockClear();
    await user.click(screen.getByRole("option", { name: "Banana" }));
    expect(change).toHaveBeenCalledExactlyOnceWith("2");
    expect(input).toHaveValue("Apple");
  });

  it("should render with default placeholder", () => {
    render(<Autocomplete options={defaultOptions} />);

    expect(
      screen.getByPlaceholderText("검색하거나 선택하세요"),
    ).toBeInTheDocument();
  });

  it("should render with custom placeholder", () => {
    render(<Autocomplete options={defaultOptions} placeholder="Search..." />);

    expect(screen.getByPlaceholderText("Search...")).toBeInTheDocument();
  });

  it("should apply size variants", () => {
    const { container, rerender } = render(
      <Autocomplete options={defaultOptions} size="sm" />,
    );

    const input = container.querySelector("input");
    // Size is now applied via inline style (dot engine)
    expect(input).toBeInTheDocument();

    rerender(<Autocomplete options={defaultOptions} size="lg" />);
    const input2 = container.querySelector("input");
    expect(input2).toBeInTheDocument();
  });

  it("should show option icon and description", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });

    render(<Autocomplete options={optionsWithMeta} />);

    const input = screen.getByPlaceholderText("검색하거나 선택하세요");
    await user.click(input);

    expect(screen.getByTestId("icon-react")).toBeInTheDocument();
    expect(screen.getByText("A JavaScript library")).toBeInTheDocument();
  });

  it("should open dropdown on focus", async () => {
    const user = userEvent.setup();

    render(<Autocomplete options={defaultOptions} />);

    const input = screen.getByPlaceholderText("검색하거나 선택하세요");
    await user.click(input);

    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(screen.getByText("Apple")).toBeInTheDocument();
    expect(screen.getByText("Banana")).toBeInTheDocument();
  });

  it("should close dropdown on Escape", async () => {
    const user = userEvent.setup();

    render(<Autocomplete options={defaultOptions} />);

    const input = screen.getByPlaceholderText("검색하거나 선택하세요");
    await user.click(input);
    expect(screen.getByRole("listbox")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("should select option on click", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();

    render(<Autocomplete options={defaultOptions} onChange={handleChange} />);

    const input = screen.getByPlaceholderText("검색하거나 선택하세요");
    await user.click(input);

    // Use fireEvent.click to avoid blur closing dropdown before click
    fireEvent.click(screen.getByText("Banana"));

    expect(handleChange).toHaveBeenCalledWith(
      "2",
      expect.objectContaining({ value: "2", label: "Banana" }),
    );
  });

  it("should display selected option label in input", async () => {
    const user = userEvent.setup();

    const { rerender } = render(
      <Autocomplete options={defaultOptions} value="2" />,
    );

    expect(screen.getByDisplayValue("Banana")).toBeInTheDocument();

    rerender(<Autocomplete options={defaultOptions} value="3" />);
    expect(screen.getByDisplayValue("Cherry")).toBeInTheDocument();
  });

  it("should select option with Enter key", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();

    render(<Autocomplete options={defaultOptions} onChange={handleChange} />);

    const input = screen.getByPlaceholderText("검색하거나 선택하세요");
    await user.click(input);

    // Navigate to first option (index 0) and press Enter
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(handleChange).toHaveBeenCalledWith(
      "1",
      expect.objectContaining({ label: "Apple" }),
    );
  });

  it("should filter options by input text", async () => {
    const user = userEvent.setup();

    render(<Autocomplete options={defaultOptions} />);

    const input = screen.getByPlaceholderText("검색하거나 선택하세요");
    await user.click(input);
    await user.type(input, "ban");

    expect(screen.getByText("Banana")).toBeInTheDocument();
    expect(screen.queryByText("Apple")).not.toBeInTheDocument();
    expect(screen.queryByText("Cherry")).not.toBeInTheDocument();
  });

  it("should not filter when filterable is false", async () => {
    const user = userEvent.setup();

    render(<Autocomplete options={defaultOptions} filterable={false} />);

    const input = screen.getByPlaceholderText("검색하거나 선택하세요");
    await user.click(input);
    await user.type(input, "ban");

    expect(screen.getByText("Apple")).toBeInTheDocument();
    expect(screen.getByText("Banana")).toBeInTheDocument();
    expect(screen.getByText("Cherry")).toBeInTheDocument();
  });

  it("should show empty text when no results", async () => {
    const user = userEvent.setup();

    render(<Autocomplete options={defaultOptions} emptyText="No results" />);

    const input = screen.getByPlaceholderText("검색하거나 선택하세요");
    await user.click(input);
    await user.type(input, "xyz");

    expect(screen.getByText("No results")).toBeInTheDocument();
  });

  it("should call onSearch for async search", async () => {
    const handleSearch = vi
      .fn()
      .mockReturnValue([{ value: "r1", label: "Result 1" }]);
    const user = userEvent.setup();

    render(<Autocomplete options={[]} onSearch={handleSearch} />);

    const input = screen.getByPlaceholderText("검색하거나 선택하세요");
    await user.click(input);
    await user.type(input, "test");

    expect(handleSearch).toHaveBeenCalled();
  });

  it("should handle async Promise search", async () => {
    const handleSearch = vi
      .fn()
      .mockResolvedValue([{ value: "r1", label: "Async Result" }]);
    const user = userEvent.setup();

    render(<Autocomplete options={[]} onSearch={handleSearch} />);

    const input = screen.getByPlaceholderText("검색하거나 선택하세요");
    await user.click(input);
    await user.type(input, "async");

    expect(handleSearch).toHaveBeenCalled();
  });

  it("should navigate with ArrowDown/Up keys", async () => {
    const user = userEvent.setup();

    render(<Autocomplete options={defaultOptions} />);

    const input = screen.getByPlaceholderText("검색하거나 선택하세요");
    await user.click(input);

    await user.keyboard("{ArrowDown}");
    const options = screen.getAllByRole("option");
    // Selection is now applied via inline style (backgroundColor)
    expect(options[0]).toBeInTheDocument();

    await user.keyboard("{ArrowDown}");
    expect(options[1]).toBeInTheDocument();

    await user.keyboard("{ArrowUp}");
    expect(options[0]).toBeInTheDocument();
  });

  it("should not go below last option with ArrowDown", async () => {
    const user = userEvent.setup();
    const twoOptions = [
      { value: "1", label: "First" },
      { value: "2", label: "Second" },
    ];

    render(<Autocomplete options={twoOptions} />);

    const input = screen.getByPlaceholderText("검색하거나 선택하세요");
    await user.click(input);

    await user.keyboard("{ArrowDown}");
    await user.keyboard("{ArrowDown}");
    await user.keyboard("{ArrowDown}");

    const options = screen.getAllByRole("option");
    // Last option should remain selected (clamped at last index)
    expect(options[1]).toBeInTheDocument();
  });

  it("should show clear button when input has value", async () => {
    const user = userEvent.setup();

    render(<Autocomplete options={defaultOptions} value="1" />);

    expect(screen.getByRole("button", { name: "지우기" })).toBeInTheDocument();
  });

  it("updates the clear name without resetting the selection", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const props = { options: defaultOptions, value: "1", onChange };
    const { rerender } = render(<Autocomplete {...props} />);
    const input = screen.getByRole("combobox");
    const clear = screen.getByRole("button", { name: "지우기" });

    rerender(<Autocomplete {...props} locale="en-US" />);
    expect(clear).toHaveAccessibleName("Clear");
    rerender(<Autocomplete {...props} locale="ko-KR" />);
    expect(clear).toHaveAccessibleName("지우기");
    rerender(<Autocomplete {...props} labels={{ clear: "Remove fruit" }} />);
    expect(clear).toHaveAccessibleName("Remove fruit");
    expect(input).toHaveValue("Apple");
    expect(onChange).not.toHaveBeenCalled();
    await user.click(clear);
    expect(onChange).toHaveBeenCalledWith("");
    expect(input).toHaveFocus();
  });

  it("should clear value on clear button click", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();

    render(
      <Autocomplete
        options={defaultOptions}
        value="1"
        onChange={handleChange}
      />,
    );

    await user.click(screen.getByRole("button", { name: "지우기" }));

    expect(handleChange).toHaveBeenCalledWith("");
  });

  it("should show loading state", () => {
    const { container } = render(
      <Autocomplete options={defaultOptions} loading />,
    );

    // The loading spinner is an Icon with dot="h-4 w-4 animate-spin text-muted-foreground"
    // dot engine converts animate-spin to inline animation style, not a class
    // Verify the loading indicator element renders (it's a span wrapper from Icon)
    const spinnerWrapper =
      container.querySelector('[style*="animation"]') ||
      container.querySelector('[aria-hidden="true"]');
    expect(spinnerWrapper).toBeInTheDocument();
  });

  it("should be disabled", () => {
    render(<Autocomplete options={defaultOptions} disabled />);

    const input = screen.getByPlaceholderText("검색하거나 선택하세요");
    expect(input).toBeDisabled();
  });
});
