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
const key = "blog-restore-owner-test";
const initial: BlogEditorData = {
  slug: "initial",
  title: { en: "Initial" },
  excerpt: { en: "Summary" },
  content: { en: "Body" },
  tags: [],
  coverImage: "",
  publishedAt: null,
  expiresAt: null,
};
const stored = { ...initial, slug: "recovered", title: { en: "Recovered" } };
function Fields() {
  const { formData, updateMultilingualField, handleSave } = useBlogEditor();
  return (
    <>
      <output data-testid="data">{JSON.stringify(formData)}</output>
      <input
        aria-label="Title"
        value={formData.title.en || ""}
        onChange={(e) => updateMultilingualField("title", "en", e.target.value)}
      />
      <button type="button" onClick={() => void handleSave(false)}>
        Save
      </button>
    </>
  );
}
function mount(
  options: {
    enabled?: boolean;
    edit?: boolean;
    onSave?: (data: BlogEditorData, publish: boolean) => Promise<void>;
  } = {},
) {
  return render(
    <BlogEditorProvider
      initialData={initial}
      languages={[{ key: "en", label: "English", isPrimary: true }]}
      autoSaveKey={key}
      autoSaveInterval={600}
      isEditMode={options.edit}
      features={{ enableAutoSave: options.enabled ?? true }}
      callbacks={{ onSave: options.onSave ?? (async () => {}) }}
    >
      <Fields />
    </BlogEditorProvider>,
  );
}
const data = () => JSON.parse(screen.getByTestId("data").textContent!);
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
describe("BlogEditor stored draft shape", () => {
  const invalid: unknown[] = [
    null,
    [],
    "text",
    42,
    true,
    {},
    { ...stored, title: null },
    { ...stored, title: [] },
    { ...stored, title: { en: 42 } },
    { ...stored, excerpt: "text" },
    { ...stored, content: null },
    { ...stored, tags: "tag" },
    { ...stored, tags: [42] },
    { ...stored, slug: 42 },
    { ...stored, coverImage: false },
    { ...stored, publishedAt: 42 },
    { ...stored, expiresAt: 42 },
  ];
  it.each(invalid.map((value, i) => [i, value] as const))(
    "ignores malformed shape %s without deleting or overwriting storage",
    async (_i, value) => {
      const raw = JSON.stringify(value);
      localStorage.setItem(key, raw);
      mount();
      expect(data()).toEqual(initial);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(15000);
      });
      expect(localStorage.getItem(key)).toBe(raw);
    },
  );
  it("keeps initial data when a required property is missing", () => {
    const { publishedAt: _date, ...partial } = stored;
    localStorage.setItem(key, JSON.stringify(partial));
    mount();
    expect(data()).toEqual(initial);
  });
  it("restores the complete legacy shape without optional expiry", () => {
    const { expiresAt: _expiry, ...legacy } = stored;
    localStorage.setItem(key, JSON.stringify(legacy));
    mount();
    expect(data()).toEqual(legacy);
  });
  it("accepts empty multilingual maps and preserves additional stored fields", () => {
    const value = {
      ...stored,
      title: {},
      excerpt: {},
      content: {},
      extra: "kept",
    };
    localStorage.setItem(key, JSON.stringify(value));
    mount();
    expect(data()).toEqual(value);
  });
  it("retains existing syntax-error fallback", () => {
    localStorage.setItem(key, "{broken");
    mount();
    expect(data()).toEqual(initial);
    expect(localStorage.getItem(key)).toBe("{broken");
  });
  it("keeps ordinary auto-save and successful save cleanup after valid restoration", async () => {
    localStorage.setItem(key, JSON.stringify(stored));
    const onSave = vi.fn().mockResolvedValue(undefined);
    mount({ onSave });
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "New edit" },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(650);
    });
    expect(JSON.parse(localStorage.getItem(key)!).title.en).toBe("New edit");
    await act(async () => {
      fireEvent.click(screen.getByText("Save"));
    });
    expect(onSave.mock.calls[0][0].title.en).toBe("New edit");
    expect(localStorage.getItem(key)).toBeNull();
  });
  it.each([{ enabled: false }, { edit: true }])(
    "does not restore outside enabled create mode (%j)",
    (options) => {
      localStorage.setItem(key, JSON.stringify(stored));
      mount(options);
      expect(data()).toEqual(initial);
    },
  );
});
