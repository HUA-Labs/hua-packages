import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { BlogEditorProvider, useBlogEditor } from "./BlogEditorContext";
import { BlogEditorContent } from "./BlogEditorContent";
import { BlogEditorMetadata } from "./BlogEditorMetadata";
const labels = {
  slug: "Slug",
  tags: "Tags",
  coverImage: "Cover",
  publishDate: "Publish",
  expiresAt: "Expiry",
  titleLabel: "Title",
  excerpt: "Excerpt",
  contentLabel: "Body",
};
function Switch() {
  const { activeLanguage, setActiveLanguage } = useBlogEditor();
  return (
    <button
      onClick={() => setActiveLanguage(activeLanguage === "en" ? "ko" : "en")}
    >
      Language
    </button>
  );
}
function Editor({
  excerpt = true,
  textareaRef,
}: {
  excerpt?: boolean;
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>;
}) {
  return (
    <BlogEditorProvider
      languages={[
        { key: "en", label: "English", isPrimary: true },
        { key: "ko", label: "Korean" },
      ]}
      callbacks={{ onSave: async () => {} }}
      labels={labels}
      features={{
        enableAutoSave: false,
        enableExpiresAt: true,
        enableExcerpt: excerpt,
      }}
    >
      <BlogEditorMetadata />
      <BlogEditorContent textareaRef={textareaRef} />
      <Switch />
    </BlogEditorProvider>
  );
}
afterEach(cleanup);
describe("BlogEditor visible input labels", () => {
  it("names content fields and keeps language editing and textarea ref intact", () => {
    const ref = React.createRef<HTMLTextAreaElement>();
    render(<Editor textareaRef={ref} />);
    const title = screen.getByRole("textbox", { name: "Title *" });
    fireEvent.change(title, { target: { value: "English title" } });
    expect(ref.current).toBe(
      screen.getByRole("textbox", { name: "Body * (마크다운)" }),
    );
    fireEvent.click(screen.getByText("Language"));
    expect(screen.getByRole("textbox", { name: "Title (Korean)" })).toHaveValue(
      "",
    );
    fireEvent.click(screen.getByText("Language"));
    expect(screen.getByLabelText("Title *")).toHaveValue("English title");
  });
  it("names all metadata fields through their visible labels", () => {
    render(<Editor />);
    for (const label of ["Slug *", "Tags", "Cover", "Publish", "Expiry"])
      expect(screen.getByLabelText(label)).toBeInstanceOf(HTMLInputElement);
    fireEvent.change(screen.getByLabelText("Tags"), {
      target: { value: "tag" },
    });
    fireEvent.keyDown(screen.getByLabelText("Tags"), { key: "Enter" });
    expect(screen.getByLabelText("Tags")).toHaveValue("");
    expect(screen.getByText("tag")).toBeInTheDocument();
  });
  it("keeps all sixteen field IDs unique across two editors before hydration", () => {
    const html = renderToString(
      <>
        <Editor />
        <Editor />
      </>,
    );
    const host = document.createElement("div");
    host.innerHTML = html;
    const controls = [
      ...host.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
        "input[id],textarea[id]",
      ),
    ];
    expect(controls).toHaveLength(16);
    expect(new Set(controls.map((n) => n.id)).size).toBe(16);
    for (const label of host.querySelectorAll<HTMLLabelElement>("label"))
      expect(host.querySelectorAll(`[id="${label.htmlFor}"]`)).toHaveLength(1);
  });
  it("restores a conditional excerpt label without changing sibling IDs", () => {
    const { rerender } = render(<Editor />);
    const title = screen.getByLabelText("Title *").id;
    const excerpt = screen.getByLabelText("Excerpt *").id;
    rerender(<Editor excerpt={false} />);
    expect(screen.queryByLabelText("Excerpt *")).toBeNull();
    rerender(<Editor />);
    expect(screen.getByLabelText("Title *").id).toBe(title);
    expect(screen.getByLabelText("Excerpt *").id).toBe(excerpt);
  });
});
