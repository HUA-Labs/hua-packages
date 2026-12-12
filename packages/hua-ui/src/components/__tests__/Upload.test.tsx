import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Upload } from "../Upload";
import type { UploadedFile, UploadSlotProps } from "../Upload";

// Helper to create a mock File
function createMockFile(name: string, size: number, type: string): File {
  const content = new Array(size).fill("a").join("");
  return new File([content], name, { type });
}

// Helper to create an UploadedFile
function createUploadedFile(
  overrides: Partial<UploadedFile> = {},
): UploadedFile {
  const file = createMockFile("test.txt", 1024, "text/plain");
  return {
    id: "1",
    file,
    name: "test.txt",
    size: 1024,
    type: "text/plain",
    ...overrides,
  };
}

describe("Upload", () => {
  it("exposes a named keyboard picker with Enter/Space and no repeated activation", () => {
    render(<Upload placeholder="Choose proof" />);
    const zone = screen.getByRole("button", { name: "Choose proof" });
    const input = screen.getByLabelText("파일 선택") as HTMLInputElement;
    const click = vi.spyOn(input, "click").mockImplementation(() => {});
    expect(zone).toHaveAttribute("tabindex", "0");
    fireEvent.keyDown(zone, { key: "Enter" });
    fireEvent.keyDown(zone, { key: "Enter", repeat: true });
    fireEvent.keyDown(zone, { key: " " });
    expect(click).toHaveBeenCalledTimes(1);
    fireEvent.keyUp(zone, { key: " " });
    expect(click).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(zone, { key: " " });
    fireEvent.blur(zone);
    fireEvent.keyUp(zone, { key: " " });
    expect(click).toHaveBeenCalledTimes(2);
  });

  it("prevents disabled picker, drop, synthetic change and remove mutations", () => {
    const change = vi.fn(),
      remove = vi.fn();
    render(
      <Upload
        disabled
        files={[createUploadedFile()]}
        onChange={change}
        onRemove={remove}
      />,
    );
    const zone = screen.getByRole("button", {
      name: "파일을 선택하거나 여기에 드래그하세요",
    });
    const input = screen.getByLabelText("파일 선택") as HTMLInputElement;
    const file = createMockFile("a.txt", 5, "text/plain");
    const click = vi.spyOn(input, "click").mockImplementation(() => {});
    fireEvent.click(zone);
    fireEvent.keyDown(zone, { key: "Enter" });
    fireEvent.change(input, { target: { files: [file] } });
    fireEvent.drop(zone, { dataTransfer: { files: [file] } });
    const button = screen.getByRole("button", { name: "파일 제거" });
    fireEvent.click(button);
    expect(zone).toHaveAttribute("tabindex", "-1");
    expect(zone).toHaveAttribute("aria-disabled", "true");
    expect(button).toBeDisabled();
    expect(click).not.toHaveBeenCalled();
    expect(change).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

  it("applies single selection and accept metadata to the common drop owner", () => {
    const change = vi.fn();
    const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
    const { rerender } = render(
      <Upload accept=".txt,image/*" onChange={change} />,
    );
    const zone = screen.getByRole("button", {
      name: "파일을 선택하거나 여기에 드래그하세요",
    });
    const text = createMockFile("UPPER.TXT", 5, "");
    const image = createMockFile("photo.png", 5, "image/png");
    fireEvent.drop(zone, { dataTransfer: { files: [text, image] } });
    expect(change).toHaveBeenLastCalledWith([text]);
    rerender(<Upload accept=".txt,image/*" multiple onChange={change} />);
    fireEvent.drop(zone, {
      dataTransfer: {
        files: [
          text,
          image,
          createMockFile("bad.exe", 1, "application/octet-stream"),
        ],
      },
    });
    expect(change).toHaveBeenLastCalledWith([text, image]);
    expect(alert).toHaveBeenCalledTimes(1);
    alert.mockRestore();
  });

  it("honors zero size/count limits and keeps the controlled list consumer-owned", () => {
    const change = vi.fn();
    const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
    const { rerender } = render(<Upload maxFiles={0} onChange={change} />);
    const input = screen.getByLabelText("파일 선택");
    fireEvent.change(input, {
      target: { files: [createMockFile("a.txt", 1, "text/plain")] },
    });
    expect(change).not.toHaveBeenCalled();
    rerender(<Upload maxSize={0} onChange={change} />);
    fireEvent.change(input, {
      target: { files: [createMockFile("a.txt", 1, "text/plain")] },
    });
    expect(change).not.toHaveBeenCalled();
    fireEvent.change(input, {
      target: { files: [createMockFile("empty.txt", 0, "text/plain")] },
    });
    expect(change).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("empty.txt")).not.toBeInTheDocument();
    alert.mockRestore();
  });

  it.each([
    [25, 25],
    [200, 100],
    [-1, 0],
    [NaN, 0],
  ])(
    "aligns progress %s semantics and rendered geometry",
    (value, expected) => {
      const { container } = render(
        <Upload
          files={[
            createUploadedFile({
              name: "proof.txt",
              status: "uploading",
              progress: value,
            }),
          ]}
        />,
      );
      expect(
        screen.getByRole("progressbar", { name: "proof.txt" }),
      ).toHaveAttribute("aria-valuenow", String(expected));
      expect(
        (
          container.querySelector(
            '[data-slot="progressIndicator"]',
          ) as HTMLElement
        ).style.width,
      ).toBe(`${expected}%`);
      expect(screen.getByText(`${expected}%`)).toBeInTheDocument();
    },
  );

  it("should render with default placeholder", () => {
    render(<Upload />);

    expect(
      screen.getByText("파일을 선택하거나 여기에 드래그하세요"),
    ).toBeInTheDocument();
  });

  it("should render with custom placeholder", () => {
    render(<Upload placeholder="Drop files here" />);

    expect(screen.getByText("Drop files here")).toBeInTheDocument();
  });

  it("should render file list", () => {
    const files = [
      createUploadedFile({ id: "1", name: "file1.txt", size: 1024 }),
      createUploadedFile({ id: "2", name: "file2.pdf", size: 2048 }),
    ];

    render(<Upload files={files} />);

    expect(screen.getByText("file1.txt")).toBeInTheDocument();
    expect(screen.getByText("file2.pdf")).toBeInTheDocument();
  });

  it("should apply padding based on size prop", () => {
    const { container, rerender } = render(<Upload size="sm" />);

    const dropZone = container.querySelector(
      '[data-upload-dropzone="true"]',
    ) as HTMLElement;
    expect(dropZone).not.toBeNull();
    expect(dropZone.style.padding).toBe("16px");

    rerender(<Upload size="lg" />);
    expect(dropZone.style.padding).toBe("32px");
  });

  it("should open file input on click", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });

    render(<Upload />);

    const fileInput = screen.getByLabelText("파일 선택") as HTMLInputElement;
    const clickSpy = vi.spyOn(fileInput, "click");

    const uploadArea = screen
      .getByText("파일을 선택하거나 여기에 드래그하세요")
      .closest('[data-upload-dropzone="true"]')!;
    await user.click(uploadArea);

    expect(clickSpy).toHaveBeenCalled();
  });

  it("should call onChange when files are selected", () => {
    const handleChange = vi.fn();

    render(<Upload onChange={handleChange} />);

    const fileInput = screen.getByLabelText("파일 선택") as HTMLInputElement;
    const file = createMockFile("test.txt", 100, "text/plain");

    fireEvent.change(fileInput, { target: { files: [file] } });

    expect(handleChange).toHaveBeenCalledWith([file]);
  });

  it("should support multiple file selection", () => {
    render(<Upload multiple />);

    const fileInput = screen.getByLabelText("파일 선택") as HTMLInputElement;
    expect(fileInput.multiple).toBe(true);
  });

  it("should apply accept attribute", () => {
    render(<Upload accept="image/*" />);

    const fileInput = screen.getByLabelText("파일 선택") as HTMLInputElement;
    expect(fileInput.accept).toBe("image/*");
  });

  it("should show accepted formats hint", () => {
    render(<Upload accept="image/*" />);

    expect(screen.getByText(/지원 형식: image\/\*/)).toBeInTheDocument();
  });

  it("should apply drag over state via data attribute", () => {
    const { container } = render(<Upload />);

    const dropZone = container.querySelector('[data-upload-dropzone="true"]')!;
    fireEvent.dragOver(dropZone);

    expect(dropZone.getAttribute("data-dragging")).toBe("true");
  });

  it("should remove drag state on drag leave", () => {
    const { container } = render(<Upload />);

    const dropZone = container.querySelector('[data-upload-dropzone="true"]')!;
    fireEvent.dragOver(dropZone);
    fireEvent.dragLeave(dropZone);

    expect(dropZone.getAttribute("data-dragging")).toBeNull();
  });

  it("should handle file drop", () => {
    const handleChange = vi.fn();

    const { container } = render(<Upload onChange={handleChange} />);

    const dropZone = container.querySelector('[data-upload-dropzone="true"]')!;
    const file = createMockFile("dropped.txt", 100, "text/plain");

    fireEvent.drop(dropZone, {
      dataTransfer: { files: [file] },
    });

    expect(handleChange).toHaveBeenCalledWith([file]);
  });

  it("should not handle drop when dragDrop is false", () => {
    const handleChange = vi.fn();

    const { container } = render(
      <Upload onChange={handleChange} dragDrop={false} />,
    );

    const dropZone = container.querySelector('[data-upload-dropzone="true"]')!;
    const file = createMockFile("dropped.txt", 100, "text/plain");

    fireEvent.drop(dropZone, {
      dataTransfer: { files: [file] },
    });

    expect(handleChange).not.toHaveBeenCalled();
  });

  it("should alert when maxSize is exceeded", () => {
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});
    const handleChange = vi.fn();

    render(<Upload onChange={handleChange} maxSize={100} />);

    const fileInput = screen.getByLabelText("파일 선택") as HTMLInputElement;
    const bigFile = createMockFile("big.txt", 200, "text/plain");

    fireEvent.change(fileInput, { target: { files: [bigFile] } });

    expect(alertSpy).toHaveBeenCalled();
    expect(handleChange).not.toHaveBeenCalled();

    alertSpy.mockRestore();
  });

  it("should alert when maxFiles is exceeded", () => {
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});
    const existingFiles = [createUploadedFile({ id: "1" })];

    render(<Upload files={existingFiles} maxFiles={1} />);

    const fileInput = screen.getByLabelText("파일 선택") as HTMLInputElement;
    const newFile = createMockFile("new.txt", 100, "text/plain");

    fireEvent.change(fileInput, { target: { files: [newFile] } });

    expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining("1"));

    alertSpy.mockRestore();
  });

  it("should display file name and size", () => {
    const files = [
      createUploadedFile({ id: "1", name: "document.pdf", size: 1024 }),
    ];

    render(<Upload files={files} />);

    expect(screen.getByText("document.pdf")).toBeInTheDocument();
    expect(screen.getByText("1 KB")).toBeInTheDocument();
  });

  it("should call onRemove when remove button is clicked", async () => {
    const handleRemove = vi.fn();
    const user = userEvent.setup();
    const file = createUploadedFile({ id: "1", name: "test.txt" });

    render(<Upload files={[file]} onRemove={handleRemove} />);

    const removeButton = screen.getByRole("button", { name: "파일 제거" });
    await user.click(removeButton);

    expect(handleRemove).toHaveBeenCalledWith(file);
  });

  it("should show upload progress", () => {
    const file = createUploadedFile({
      id: "1",
      name: "uploading.txt",
      status: "uploading",
      progress: 65,
    });

    render(<Upload files={[file]} />);

    expect(screen.getByText("65%")).toBeInTheDocument();
  });

  it("should show success status", () => {
    const file = createUploadedFile({ id: "1", status: "success" });

    render(<Upload files={[file]} />);

    expect(screen.getByText("완료")).toBeInTheDocument();
  });

  it("should show error status", () => {
    const file = createUploadedFile({
      id: "1",
      status: "error",
      error: "업로드 중 오류",
    });

    render(<Upload files={[file]} />);

    expect(screen.getByText("업로드 중 오류")).toBeInTheDocument();
  });

  it("should be disabled", () => {
    const { container } = render(<Upload disabled />);

    const fileInput = screen.getByLabelText("파일 선택") as HTMLInputElement;
    expect(fileInput.disabled).toBe(true);

    const dropZone = container.querySelector(
      '[data-upload-dropzone="true"]',
    ) as HTMLElement;
    expect(dropZone.getAttribute("data-disabled")).toBe("true");
    expect(dropZone.style.cursor).toBe("not-allowed");
  });

  it("exposes the exact bounded visual slots and truthful state hooks", () => {
    const files = [
      createUploadedFile({
        id: "uploading",
        status: "uploading",
        progress: 65,
      }),
      createUploadedFile({ id: "success", status: "success" }),
      createUploadedFile({ id: "without-status" }),
    ];
    const slotKeys = [
      "dropzone",
      "content",
      "icon",
      "primaryText",
      "hintText",
      "fileList",
      "file",
      "fileIcon",
      "fileContent",
      "fileName",
      "fileMeta",
      "fileSize",
      "progressTrack",
      "progressIndicator",
      "progressLabel",
      "status",
      "remove",
    ] as const satisfies readonly (keyof UploadSlotProps)[];
    const slotProps = Object.fromEntries(
      slotKeys.map((slot) => [slot, { className: `consumer-${slot}` }]),
    ) as UploadSlotProps;

    const { container } = render(
      <Upload files={files} onRemove={vi.fn()} slotProps={slotProps} />,
    );

    expect(
      Array.from(
        new Set(
          Array.from(container.querySelectorAll("[data-slot]")).map((element) =>
            element.getAttribute("data-slot"),
          ),
        ),
      ).sort(),
    ).toEqual(["root", "input", ...slotKeys].sort());

    for (const slot of slotKeys) {
      expect(container.querySelector(`[data-slot="${slot}"]`)).toHaveClass(
        `consumer-${slot}`,
      );
    }

    expect(container.querySelector('[data-slot="dropzone"]')).toHaveAttribute(
      "data-state",
      "idle",
    );
    expect(
      container.querySelector('[data-slot="file"][data-state="uploading"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-slot="status"][data-state="success"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-slot="file"]:not([data-state])'),
    ).not.toBeNull();
  });

  it("keeps consumer visual precedence and protected progress behavior in unstyled mode", () => {
    const file = createUploadedFile({
      id: "uploading",
      status: "uploading",
      progress: 65,
    });
    const { container } = render(
      <Upload
        files={[file]}
        onRemove={vi.fn()}
        unstyled
        slotProps={{
          dropzone: {
            className: "consumer-dropzone",
            dot: "p-8 rounded-lg",
            style: {
              padding: "3px",
              borderRadius: "2px",
              border: "3px solid purple",
              backgroundColor: "rgb(1, 2, 3)",
              position: "static",
            },
          },
          file: {
            style: {
              border: "2px solid teal",
              backgroundColor: "rgb(4, 5, 6)",
            },
          },
          progressIndicator: {
            style: {
              width: "1%",
              backgroundColor: "rgb(7, 8, 9)",
            },
          },
          remove: { style: { backgroundColor: "rgb(10, 11, 12)" } },
        }}
      />,
    );

    const dropzone = container.querySelector(
      '[data-slot="dropzone"]',
    ) as HTMLElement;
    expect(dropzone).toHaveClass("consumer-dropzone");
    expect(dropzone.style.padding).toBe("3px");
    expect(dropzone.style.borderRadius).toBe("2px");
    expect(dropzone.style.border).toBe("3px solid purple");
    expect(dropzone.style.backgroundColor).toBe("rgb(1, 2, 3)");
    expect(dropzone.style.position).toBe("relative");
    expect(dropzone.style.transition).not.toBe("");

    fireEvent.dragOver(dropzone);
    expect(dropzone).toHaveAttribute("data-state", "dragging");
    expect(dropzone.style.backgroundColor).toBe("rgb(1, 2, 3)");
    expect(dropzone.style.border).toBe("3px solid purple");

    const fileRow = container.querySelector(
      '[data-slot="file"]',
    ) as HTMLElement;
    expect(fileRow.style.backgroundColor).toBe("rgb(4, 5, 6)");
    expect(fileRow.style.border).toBe("2px solid teal");

    const indicator = container.querySelector(
      '[data-slot="progressIndicator"]',
    ) as HTMLElement;
    expect(indicator.style.width).toBe("65%");
    expect(indicator.style.backgroundColor).toBe("rgb(7, 8, 9)");
    expect(indicator.style.transition).not.toBe("");

    const remove = screen.getByRole("button", { name: "파일 제거" });
    fireEvent.mouseEnter(remove);
    expect(remove.style.backgroundColor).toBe("rgb(10, 11, 12)");
  });

  it("lets unstyled nested icons inherit public slot colors while preserving styled variants", () => {
    const file = createUploadedFile({ id: "success", status: "success" });
    const { container, rerender } = render(
      <Upload
        files={[file]}
        onRemove={vi.fn()}
        unstyled
        slotProps={{
          icon: { style: { color: "rgb(1, 2, 3)" } },
          fileIcon: { style: { color: "rgb(4, 5, 6)" } },
          status: { style: { color: "rgb(7, 8, 9)" } },
          remove: { style: { color: "rgb(10, 11, 12)" } },
        }}
      />,
    );

    const assertInheritedIcon = (slot: string, color: string) => {
      const wrapper = container.querySelector(
        `[data-slot="${slot}"]`,
      ) as HTMLElement;
      const icon = wrapper.querySelector(":scope > span") as HTMLElement;

      expect(wrapper.style.color).toBe(color);
      expect(icon.style.color).toBe("");
      expect(getComputedStyle(icon).color).toBe(color);
    };

    assertInheritedIcon("icon", "rgb(1, 2, 3)");
    assertInheritedIcon("fileIcon", "rgb(4, 5, 6)");
    assertInheritedIcon("status", "rgb(7, 8, 9)");
    assertInheritedIcon("remove", "rgb(10, 11, 12)");

    const dropzone = container.querySelector(
      '[data-slot="dropzone"]',
    ) as HTMLElement;
    fireEvent.dragOver(dropzone);
    assertInheritedIcon("icon", "rgb(1, 2, 3)");

    const remove = screen.getByRole("button", { name: "파일 제거" });
    fireEvent.mouseEnter(remove);
    assertInheritedIcon("remove", "rgb(10, 11, 12)");

    rerender(<Upload files={[file]} onRemove={vi.fn()} />);

    expect(
      (container.querySelector('[data-slot="icon"] > span') as HTMLElement)
        .style.color,
    ).toBe("var(--color-primary)");
    expect(
      (container.querySelector('[data-slot="fileIcon"] > span') as HTMLElement)
        .style.color,
    ).toBe("var(--color-muted-foreground)");
    expect(
      (container.querySelector('[data-slot="status"] > span') as HTMLElement)
        .style.color,
    ).toBe("rgb(0, 105, 59)");
    expect(
      (container.querySelector('[data-slot="remove"] > span') as HTMLElement)
        .style.color,
    ).toBe("var(--color-muted-foreground)");
  });
});

describe("Upload locale", () => {
  it("falls back to the current locale for an empty error message", () => {
    const files = [createUploadedFile({ status: "error", error: "" })];
    const { rerender } = render(<Upload files={files} />);
    expect(screen.getByText("업로드 실패")).toBeInTheDocument();
    rerender(<Upload files={files} locale="en-US" />);
    expect(screen.getByText("Upload failed")).toBeInTheDocument();
    rerender(<Upload files={files} locale="ko-KR" />);
    expect(screen.getByText("업로드 실패")).toBeInTheDocument();
  });

  it("updates built-in copy without changing file or caller text", () => {
    const props = {
      files: [
        createUploadedFile({ status: "success" }),
        createUploadedFile({ id: "2", status: "error" }),
        createUploadedFile({ id: "3", status: "error", error: "권한 없음" }),
      ],
      maxSize: 1024,
      maxFiles: 4,
      onRemove: vi.fn(),
    };
    const { rerender } = render(<Upload {...props} />);
    expect(screen.getByText("최대 크기: 1 KB • 최대 4개")).toBeInTheDocument();
    rerender(<Upload {...props} locale="en-GB" placeholder="내 파일" />);
    expect(
      screen.getByRole("button", { name: "내 파일" }),
    ).toHaveAccessibleDescription("Maximum size: 1 KB • Up to 4 files");
    expect(screen.getByText("Completed")).toBeInTheDocument();
    expect(screen.getByText("Upload failed")).toBeInTheDocument();
    expect(screen.getByText("권한 없음")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Remove file" })[1]);
    expect(props.onRemove).toHaveBeenCalledWith(props.files[1]);
  });

  it("uses the current locale for count, extension and size alerts", () => {
    const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
    try {
      const change = vi.fn();
      render(
        <Upload
          locale="en"
          multiple
          accept=".txt"
          maxFiles={1}
          maxSize={2}
          onChange={change}
        />,
      );
      const input = screen.getByLabelText("Choose files");
      const big = createMockFile("한글.txt", 3, "text/plain");
      const wrong = createMockFile("image.png", 1, "image/png");
      for (const files of [[big, wrong], [wrong], [big]]) {
        fireEvent.change(input, { target: { files } });
      }
      expect(alert.mock.calls).toEqual([
        ["You can upload up to 1 file."],
        ["Unsupported file type: image.png"],
        ["File size cannot exceed 2 Bytes: 한글.txt"],
      ]);
      expect(change).not.toHaveBeenCalled();
    } finally {
      alert.mockRestore();
    }
  });
});
