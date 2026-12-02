import React from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BlogEditor } from "./BlogEditor";
import { WebStylesProvider } from "../../WebStylesProvider";
function Editor({
  preview = true,
  toolbar = true,
}: {
  preview?: boolean;
  toolbar?: boolean;
}) {
  return (
    <BlogEditor
      languages={[
        { key: "en", label: "English", isPrimary: true },
        { key: "ko", label: "Korean" },
      ]}
      initialData={{
        title: { en: "Alpha", ko: "베타" },
        content: { en: "Hello", ko: "안녕" },
      }}
      features={{
        enableAutoSave: false,
        enableSlug: false,
        enableTags: false,
        enableCoverImage: false,
        enablePublishDate: false,
        enableExcerpt: false,
        enableTranslation: false,
        enablePreview: preview,
        enableMarkdownToolbar: toolbar,
      }}
      labels={{
        bold: "Bold",
        preview: "Preview",
        editMode: "Edit",
        contentPlaceholder: "Content",
      }}
      callbacks={{ onSave: async () => {} }}
    />
  );
}
afterEach(cleanup);
it("keeps base Dot inline while exposing responsive and hover rules on both style hosts", () => {
  const { container } = render(
    <WebStylesProvider>
      <BlogEditor
        className="editor"
        dot="p-4 md:p-8"
        style={{ paddingLeft: 11 }}
      >
        <BlogEditor.Content
          className="content"
          dot="md:p-8 opacity-80 hover:opacity-50"
          style={{ paddingLeft: 13 }}
        />
      </BlogEditor>
    </WebStylesProvider>,
  );

  const editor = container.querySelector<HTMLElement>(".editor");
  const content = editor?.querySelector<HTMLElement>(".content");
  expect(editor?.style.paddingLeft).toBe("11px");
  expect(content?.style.paddingLeft).toBe("13px");
  expect(editor?.style.paddingRight).toMatch(/^var\(--hua-inline-.*16px\)$/);
  expect(content?.style.paddingRight).toMatch(/^var\(--hua-inline-.*24px\)$/);
  expect(content?.style.opacity).toMatch(/^var\(--hua-inline-.*0.8\)$/);
  const resources = [...document.querySelectorAll("style")]
    .map((element) => element.textContent)
    .join("\n");
  expect(resources).toContain("@media (min-width: 768px)");
  expect(resources).toContain(":hover");
});

it("preserves DOM class coercion on both hosts when Dot emits a class", () => {
  const { container } = render(
    <WebStylesProvider>
      <BlogEditor dot="md:p-8" className={null as unknown as string}>
        <BlogEditor.Content dot="md:p-6" className={0 as unknown as string} />
      </BlogEditor>
    </WebStylesProvider>,
  );

  const hosts = [
    ...container.querySelectorAll<HTMLElement>('[class^="dot-c-"]'),
  ];
  expect(hosts).toHaveLength(2);
  expect(hosts[0]?.className.split(" ")).toHaveLength(1);
  expect(hosts[1]).toHaveClass("0");
});

describe("BlogEditor native control groups", () => {
  it("keeps language buttons named, mutually pressed and scoped to each editor", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <>
        <Editor />
        <Editor />
      </>,
    );
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.queryByRole("toolbar")).toBeNull();
    const groups = screen.getAllByRole("group", { name: "언어 선택" });
    expect(groups).toHaveLength(2);
    expect(
      within(groups[0]).getByRole("button", { name: "English *" }),
    ).toHaveAttribute("aria-pressed", "true");
    await user.click(within(groups[0]).getByRole("button", { name: "Korean" }));
    expect(
      within(groups[0]).getByRole("button", { name: "Korean" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      within(groups[1]).getByRole("button", { name: "English *" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      screen
        .getAllByPlaceholderText("Content")
        .map((n) => (n as HTMLTextAreaElement).value),
    ).toEqual(["안녕", "Hello"]);
    expect(container.querySelector("[aria-controls]")).toBeNull();
    const ids = [...container.querySelectorAll("[id]")].map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("keeps native Enter/Space activation and formatter ref behavior without submitting", async () => {
    const user = userEvent.setup(),
      submit = vi.fn((e) => e.preventDefault());
    render(
      <form onSubmit={submit}>
        <Editor />
      </form>,
    );
    const group = screen.getByRole("group", { name: "언어 선택" });
    within(group).getByRole("button", { name: "Korean" }).focus();
    await user.keyboard("[Space]");
    expect(screen.getByPlaceholderText("Content")).toHaveValue("안녕");
    within(group).getByRole("button", { name: "English *" }).focus();
    await user.keyboard("[Enter]");
    const content = screen.getByPlaceholderText(
      "Content",
    ) as HTMLTextAreaElement;
    content.setSelectionRange(0, 5);
    screen.getByRole("button", { name: "Bold", exact: true }).focus();
    await user.keyboard("[Space]");
    expect(content).toHaveValue("**Hello**");
    expect(submit).not.toHaveBeenCalled();
  });
  it("keeps preview outside the language group and removes unimplemented shortcut titles", async () => {
    const user = userEvent.setup();
    render(<Editor />);
    const group = screen.getByRole("group", { name: "언어 선택" });
    expect(within(group).queryByRole("button", { name: "Preview" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Bold", exact: true }),
    ).toHaveAttribute("title", "Bold");
    await user.click(screen.getByRole("button", { name: "Preview" }));
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "마크다운 서식" })).toBeNull();
  });
  it("preserves feature toggles", () => {
    render(<Editor preview={false} toolbar={false} />);
    expect(screen.queryByRole("button", { name: "Preview" })).toBeNull();
    expect(screen.queryByRole("group", { name: "마크다운 서식" })).toBeNull();
    expect(screen.getByPlaceholderText("Content")).toHaveValue("Hello");
  });
});
