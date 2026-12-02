import React from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BlogEditorProvider, useBlogEditor } from "./BlogEditorContext";
import type { BlogEditorData } from "./types";

const key = "blog-editor-strict-autosave-test";
const initialData: BlogEditorData = {
  slug: "initial",
  title: { en: "Initial title" },
  excerpt: { en: "" },
  content: { en: "Initial body" },
  tags: [],
  coverImage: "",
  publishedAt: null,
};
function Field() {
  const { formData, updateMultilingualField, autoSaveStatus } = useBlogEditor();
  return (
    <>
      <input
        aria-label="Title"
        value={formData.title.en}
        onChange={(event) =>
          updateMultilingualField("title", "en", event.target.value)
        }
      />
      <output>{autoSaveStatus}</output>
    </>
  );
}
function Editor({ enabled = true, interval = 200 }) {
  return (
    <React.StrictMode>
      <BlogEditorProvider
        initialData={initialData}
        languages={[{ key: "en", label: "English", isPrimary: true }]}
        callbacks={{ onSave: async () => {} }}
        autoSaveKey={key}
        autoSaveInterval={interval}
        features={{ enableAutoSave: enabled }}
      >
        <Field />
      </BlogEditorProvider>
    </React.StrictMode>
  );
}
async function tick() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(500);
  });
}
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe("BlogEditor untouched draft under StrictMode", () => {
  it("does not create a draft from effect replay alone", async () => {
    render(<Editor />);
    await tick();
    expect(localStorage.getItem(key)).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("idle");
  });
  it("preserves an ignored invalid stored value until an edit", async () => {
    localStorage.setItem(key, "null");
    render(<Editor />);
    await tick();
    expect(localStorage.getItem(key)).toBe("null");
    expect(screen.getByRole("textbox")).toHaveValue("Initial title");
  });
  it("still persists the first actual edit", async () => {
    render(<Editor />);
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Edited title" },
    });
    await tick();
    expect(JSON.parse(localStorage.getItem(key)!).title.en).toBe(
      "Edited title",
    );
  });
  it("retains the existing valid-restoration auto-save behavior", async () => {
    localStorage.setItem(
      key,
      JSON.stringify({ ...initialData, title: { en: "Recovered title" } }),
    );
    render(<Editor />);
    await tick();
    expect(screen.getByRole("textbox")).toHaveValue("Recovered title");
    expect(JSON.parse(localStorage.getItem(key)!).title.en).toBe(
      "Recovered title",
    );
    expect(screen.getByRole("status")).toHaveTextContent("saved");
  });
  it("does not persist untouched data when auto-save options change", async () => {
    const { rerender } = render(<Editor enabled={false} />);
    rerender(<Editor interval={100} />);
    await tick();
    expect(localStorage.getItem(key)).toBeNull();
  });
  it("saves edits made while disabled when auto-save is enabled", async () => {
    const { rerender } = render(<Editor enabled={false} />);
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Edited while disabled" },
    });
    rerender(<Editor />);
    await tick();
    expect(JSON.parse(localStorage.getItem(key)!).title.en).toBe(
      "Edited while disabled",
    );
  });
});
