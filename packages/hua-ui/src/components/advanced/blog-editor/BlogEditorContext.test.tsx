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
import type { BlogEditorCallbacks } from "./types";

const key = "blog-editor-save-owner-test";
function Fields() {
  const { formData, updateMultilingualField, handleSave, autoSaveStatus } =
    useBlogEditor();
  return (
    <>
      <input
        aria-label="Title"
        value={formData.title.en}
        onChange={(e) => updateMultilingualField("title", "en", e.target.value)}
      />
      <button type="button" onClick={() => void handleSave(false)}>
        Save
      </button>
      <output>{autoSaveStatus}</output>
    </>
  );
}
function mount(onSave: BlogEditorCallbacks["onSave"], enableAutoSave = true) {
  return render(
    <BlogEditorProvider
      languages={[{ key: "en", label: "English", isPrimary: true }]}
      initialData={{
        slug: "draft",
        title: { en: "Initial" },
        content: { en: "Content" },
      }}
      callbacks={{ onSave }}
      autoSaveKey={key}
      autoSaveInterval={600}
      features={{ enableAutoSave }}
    >
      <Fields />
    </BlogEditorProvider>,
  );
}
function edit(title: string) {
  fireEvent.change(screen.getByRole("textbox"), { target: { value: title } });
}
function draft() {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) : null;
}
async function tick() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(650);
  });
}
function deferred() {
  let resolve!: () => void;
  let reject!: () => void;
  const promise = new Promise<void>((done, fail) => {
    resolve = done;
    reject = () => fail(new Error("Save failed"));
  });
  return { promise, resolve, reject };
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

describe("BlogEditor successful-save draft ownership", () => {
  it("cancels a queued debounce so the saved draft stays removed", async () => {
    mount(vi.fn().mockResolvedValue(undefined));
    edit("Saved");
    await act(async () => {
      fireEvent.click(screen.getByText("Save"));
    });
    await tick();
    expect(draft()).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("idle");
  });
  it.each([false, true])(
    "preserves newer edits when the old save resolves (already persisted: %s)",
    async (persisted) => {
      const save = deferred();
      const onSave = vi.fn<BlogEditorCallbacks["onSave"]>(() => save.promise);
      mount(onSave);
      edit("Saving snapshot");
      fireEvent.click(screen.getByText("Save"));
      edit("Newer edit");
      if (persisted) await tick();
      await act(async () => save.resolve());
      await tick();
      expect(onSave.mock.calls[0][0].title.en).toBe("Saving snapshot");
      expect(draft().title.en).toBe("Newer edit");
    },
  );
  it("keeps the recoverable draft when the callback rejects", async () => {
    const save = deferred();
    mount(() => save.promise);
    edit("Retry later");
    fireEvent.click(screen.getByText("Save"));
    await act(async () => save.reject());
    await tick();
    expect(draft().title.en).toBe("Retry later");
  });
  it("still auto-saves edits made after a successful save", async () => {
    mount(vi.fn().mockResolvedValue(undefined));
    edit("Saved");
    await act(async () => {
      fireEvent.click(screen.getByText("Save"));
    });
    edit("Next edit");
    await tick();
    expect(draft().title.en).toBe("Next edit");
  });
  it("clears the saved snapshot even when the callback unmounts the editor", async () => {
    const save = deferred();
    const { unmount } = mount(() => save.promise);
    edit("Saved before navigation");
    await tick();
    fireEvent.click(screen.getByText("Save"));
    unmount();
    await act(async () => save.resolve());
    expect(draft()).toBeNull();
  });
  it("does not write local storage when auto-save is disabled", async () => {
    mount(vi.fn().mockResolvedValue(undefined), false);
    edit("No auto-save");
    await tick();
    expect(draft()).toBeNull();
  });
});
