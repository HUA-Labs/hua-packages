import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Autocomplete, type AutocompleteOption } from "../Autocomplete";

const local = [{ value: "local", label: "Local" }];
const rows = (label: string) => [{ value: label, label }];
function deferred() {
  let resolve!: (value: AutocompleteOption[]) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<AutocompleteOption[]>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
async function complete(
  request: ReturnType<typeof deferred>,
  label: string,
  rejection = false,
) {
  await act(async () => {
    if (rejection) request.reject(new Error(label));
    else request.resolve(rows(label));
  });
}
const query = (value: string) =>
  fireEvent.change(screen.getByPlaceholderText("Project"), {
    target: { value },
  });
const focus = () => fireEvent.focus(screen.getByPlaceholderText("Project"));
const busy = (container: HTMLElement) =>
  Array.from(container.querySelectorAll("span")).some((span) =>
    span.style.animation.includes("spin"),
  );

describe("Autocomplete search effect ownership", () => {
  it("ignores a response older than the latest completed query", async () => {
    const old = deferred(),
      current = deferred();
    const search = (text: string) =>
      text === "old" ? old.promise : text === "current" ? current.promise : [];
    render(
      <Autocomplete options={local} onSearch={search} placeholder="Project" />,
    );
    focus();
    query("old");
    query("current");
    await complete(current, "Current");
    await complete(old, "Old");
    expect(screen.getByRole("option", { name: "Current" })).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: "Old" }),
    ).not.toBeInTheDocument();
  });

  it("keeps loading until the current query settles", async () => {
    const old = deferred(),
      current = deferred();
    const search = (text: string) =>
      text === "old" ? old.promise : text === "current" ? current.promise : [];
    const { container } = render(
      <Autocomplete options={local} onSearch={search} placeholder="Project" />,
    );
    focus();
    query("old");
    query("current");
    await complete(old, "Old");
    expect(busy(container)).toBe(true);
    await complete(current, "Current");
    expect(busy(container)).toBe(false);
  });

  it("invalidates a replaced provider without delaying a synchronous replacement", async () => {
    const old = deferred(),
      search = () => old.promise;
    const { rerender, container } = render(
      <Autocomplete options={local} onSearch={search} placeholder="Project" />,
    );
    focus();
    rerender(
      <Autocomplete
        options={local}
        onSearch={() => rows("Replacement")}
        placeholder="Project"
      />,
    );
    expect(busy(container)).toBe(false);
    await complete(old, "Old");
    expect(
      screen.getByRole("option", { name: "Replacement" }),
    ).toBeInTheDocument();
  });

  it.each([true, false])(
    "releases pending search when withdrawn, filterable=%s",
    async (filterable) => {
      const old = deferred(),
        search = () => old.promise;
      const { rerender, container } = render(
        <Autocomplete
          options={local}
          onSearch={search}
          filterable={filterable}
          placeholder="Project"
        />,
      );
      focus();
      rerender(
        <Autocomplete
          options={local}
          filterable={filterable}
          placeholder="Project"
        />,
      );
      expect(busy(container)).toBe(false);
      await complete(old, "Old");
      expect(screen.getByRole("option", { name: "Local" })).toBeInTheDocument();
    },
  );

  it("settles a current Promise rejection into the existing empty state", async () => {
    const current = deferred(),
      search = () => current.promise;
    const { container } = render(
      <Autocomplete
        options={local}
        onSearch={search}
        emptyText="Empty"
        placeholder="Project"
      />,
    );
    focus();
    await complete(current, "Current rejected", true);
    expect(busy(container)).toBe(false);
    expect(screen.getByText("Empty")).toBeInTheDocument();
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });

  it("handles an obsolete rejection without releasing the current loader", async () => {
    const old = deferred(),
      current = deferred();
    const search = (text: string) =>
      text === "old" ? old.promise : text === "current" ? current.promise : [];
    const { container } = render(
      <Autocomplete options={local} onSearch={search} placeholder="Project" />,
    );
    focus();
    query("old");
    query("current");
    await complete(old, "Obsolete rejected", true);
    expect(busy(container)).toBe(true);
    await complete(current, "Current");
    expect(screen.getByRole("option", { name: "Current" })).toBeInTheDocument();
  });

  it("handles a provider rejection after the search view unmounts", async () => {
    const current = deferred(),
      search = () => current.promise;
    const { unmount, container } = render(
      <Autocomplete options={local} onSearch={search} placeholder="Project" />,
    );
    unmount();
    await complete(current, "Unmounted rejected", true);
    expect(container).toBeEmptyDOMElement();
  });
});
