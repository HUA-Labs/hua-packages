"use client";

import { useControlFocus } from "./useControlFocus";
import React, { useMemo } from "react";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { Icon } from "./Icon";
import type { IconName } from "../lib/icons";

/**
 * 업로드된 파일 정보 인터페이스 / Uploaded file information interface
 * @typedef {Object} UploadedFile
 * @property {string} id - 파일 고유 ID / File unique ID
 * @property {File} file - 파일 객체 / File object
 * @property {string} name - 파일 이름 / File name
 * @property {number} size - 파일 크기 (bytes) / File size in bytes
 * @property {string} type - 파일 타입 / File type
 * @property {number} [progress] - 업로드 진행률 (0-100) / Upload progress (0-100)
 * @property {"pending" | "uploading" | "success" | "error"} [status] - 업로드 상태 / Upload status
 * @property {string} [url] - 업로드된 파일 URL / Uploaded file URL
 * @property {string} [error] - 에러 메시지 / Error message
 */
export interface UploadedFile {
  id: string;
  file: File;
  name: string;
  size: number;
  type: string;
  progress?: number;
  status?: "pending" | "uploading" | "success" | "error";
  url?: string;
  error?: string;
}

/** Consumer-owned visual overrides for one rendered Upload slot. */
export interface UploadVisualSlotProps {
  dot?: string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Bounded visual slots rendered by Upload.
 *
 * Native input props, event handlers, refs, children, and protected progress
 * geometry remain component-owned.
 */
export interface UploadSlotProps {
  dropzone?: UploadVisualSlotProps;
  content?: UploadVisualSlotProps;
  icon?: UploadVisualSlotProps;
  primaryText?: UploadVisualSlotProps;
  hintText?: UploadVisualSlotProps;
  fileList?: UploadVisualSlotProps;
  file?: UploadVisualSlotProps;
  fileIcon?: UploadVisualSlotProps;
  fileContent?: UploadVisualSlotProps;
  fileName?: UploadVisualSlotProps;
  fileMeta?: UploadVisualSlotProps;
  fileSize?: UploadVisualSlotProps;
  progressTrack?: UploadVisualSlotProps;
  progressIndicator?: UploadVisualSlotProps;
  progressLabel?: UploadVisualSlotProps;
  status?: UploadVisualSlotProps;
  remove?: UploadVisualSlotProps;
}

/**
 * Upload 컴포넌트의 props / Upload component props
 * @typedef {Object} UploadProps
 * @property {UploadedFile[]} [files] - 업로드된 파일 목록 / Uploaded files list
 * @property {(files: File[]) => void} [onChange] - 파일 선택 핸들러 / File selection handler
 * @property {(file: UploadedFile) => void} [onRemove] - 파일 제거 핸들러 / File removal handler
 * @property {boolean} [multiple=false] - 다중 파일 선택 허용 / Allow multiple file selection
 * @property {string} [accept] - 허용할 파일 타입 (예: "image/*", ".pdf") / Accepted file types
 * @property {number} [maxSize] - 최대 파일 크기 (bytes) / Maximum file size in bytes
 * @property {number} [maxFiles] - 최대 파일 개수 / Maximum number of files
 * @property {boolean} [disabled=false] - 비활성화 상태 / Disabled state
 * @property {boolean} [dragDrop=true] - 드래그 앤 드롭 활성화 / Enable drag and drop
 * @property {string} [locale="ko-KR"] - 기본 문구 / Built-in labels (Korean for ko, English otherwise)
 * @property {string} [placeholder="파일을 선택하거나 여기에 드래그하세요"] - 플레이스홀더 / Placeholder
 * @property {"sm" | "md" | "lg"} [size="md"] - 크기 / Size
 * @property {string} [dot] - dot 스타일 유틸리티 문자열 / Dot style utility string
 * @property {React.CSSProperties} [style] - 인라인 스타일 / Inline style
 * @property {boolean} [unstyled=false] - 시각적 기본값 제거 / Remove visual defaults
 * @property {UploadSlotProps} [slotProps] - 내부 시각 슬롯 오버라이드 / Internal visual slot overrides
 */
export interface UploadProps extends Omit<
  React.HTMLAttributes<HTMLDivElement>,
  "onChange"
> {
  files?: UploadedFile[];
  onChange?: (files: File[]) => void;
  onRemove?: (file: UploadedFile) => void;
  multiple?: boolean;
  accept?: string;
  maxSize?: number;
  maxFiles?: number;
  disabled?: boolean;
  dragDrop?: boolean;
  locale?: string;
  placeholder?: string;
  size?: "sm" | "md" | "lg";
  dot?: string;
  style?: React.CSSProperties;
  unstyled?: boolean;
  slotProps?: UploadSlotProps;
}

const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
};

const getFileIcon = (type: string): IconName => {
  if (type.startsWith("image/")) return "image";
  if (type.startsWith("video/")) return "video";
  if (type.includes("pdf")) return "fileText";
  if (type.includes("word") || type.includes("document")) return "fileText";
  if (type.includes("excel") || type.includes("spreadsheet")) return "fileText";
  return "file";
};

/** Padding by size */
const SIZE_PADDING: Record<"sm" | "md" | "lg", React.CSSProperties> = {
  sm: resolveDot("p-4"),
  md: resolveDot("p-6"),
  lg: resolveDot("p-8"),
};

/**
 * Upload 컴포넌트 / Upload component
 *
 * 파일을 업로드할 수 있는 컴포넌트입니다.
 * 드래그 앤 드롭, 다중 파일 선택, 파일 크기 제한 등을 지원합니다.
 *
 * Component for uploading files.
 * Supports drag and drop, multiple file selection, file size limits, and more.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <Upload
 *   onChange={(files) => console.log(files)}
 * />
 *
 * @example
 * // 이미지만, 다중 선택 / Images only, multiple selection
 * <Upload
 *   accept="image/*"
 *   multiple
 *   maxSize={5 * 1024 * 1024} // 5MB
 *   maxFiles={5}
 *   files={uploadedFiles}
 *   onRemove={(file) => handleRemove(file)}
 * />
 *
 * @param {UploadProps} props - Upload 컴포넌트의 props / Upload component props
 * @returns {JSX.Element} Upload 컴포넌트 / Upload component
 */
export const Upload = React.forwardRef<HTMLDivElement, UploadProps>(
  (
    {
      files = [],
      onChange,
      onRemove,
      multiple = false,
      accept,
      maxSize,
      maxFiles,
      disabled = false,
      dragDrop = true,
      locale = "ko-KR",
      placeholder,
      size = "md",
      dot: dotProp,
      style,
      unstyled = false,
      slotProps,
      ...props
    },
    ref,
  ) => {
    const ko = /^ko(?:-|$)/i.test(locale);
    const choose = ko ? "파일 선택" : "Choose files";
    const prompt =
      placeholder ??
      (dragDrop
        ? ko
          ? "파일을 선택하거나 여기에 드래그하세요"
          : "Choose files or drag them here"
        : choose);
    const count = maxFiles === 1 ? "1 file" : `${maxFiles} files`;
    const hints = [
      accept && (ko ? `지원 형식: ${accept}` : `Accepted formats: ${accept}`),
      maxSize !== undefined &&
        `${ko ? "최대 크기" : "Maximum size"}: ${formatFileSize(maxSize)}`,
      maxFiles !== undefined && (ko ? `최대 ${maxFiles}개` : `Up to ${count}`),
    ]
      .filter(Boolean)
      .join(" • ");

    const fileInputRef = React.useRef<HTMLInputElement>(null);
    const hintId = React.useId();
    const spacePressed = React.useRef(false);
    const focus = useControlFocus();
    const isFocused = focus.visible;
    const [isDragging, setIsDragging] = React.useState(false);
    const [isRemoveHovered, setIsRemoveHovered] = React.useState<string | null>(
      null,
    );

    const handleFileSelect = (selectedFiles: FileList | null) => {
      if (disabled || !selectedFiles || selectedFiles.length === 0) return;

      const candidates = Array.from(selectedFiles);
      const fileArray = multiple ? candidates : candidates.slice(0, 1);

      // 파일 개수 체크
      if (
        maxFiles !== undefined &&
        files.length + fileArray.length > maxFiles
      ) {
        alert(
          ko
            ? `최대 ${maxFiles}개의 파일만 업로드할 수 있습니다.`
            : `You can upload up to ${count}.`,
        );
        return;
      }

      // Picker accept is only a hint; drops and picker overrides use this
      // same metadata check. This is not server-side content validation.
      const accepted = accept
        ?.split(",")
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean);
      const validFiles = fileArray.filter((file) => {
        if (
          accepted?.length &&
          !accepted.some((rule) =>
            rule.startsWith(".")
              ? file.name.toLowerCase().endsWith(rule)
              : rule.endsWith("/*")
                ? file.type.toLowerCase().startsWith(rule.slice(0, -1))
                : file.type.toLowerCase() === rule,
          )
        ) {
          alert(
            ko
              ? `지원하지 않는 파일 형식입니다: ${file.name}`
              : `Unsupported file type: ${file.name}`,
          );
          return false;
        }
        if (maxSize !== undefined && file.size > maxSize) {
          alert(
            ko
              ? `파일 크기는 ${formatFileSize(maxSize)}를 초과할 수 없습니다: ${file.name}`
              : `File size cannot exceed ${formatFileSize(maxSize)}: ${file.name}`,
          );
          return false;
        }
        return true;
      });

      if (validFiles.length > 0) {
        onChange?.(validFiles);
      }
    };

    const handleClick = (event: React.MouseEvent<HTMLDivElement>) => {
      if (!disabled && event.target !== fileInputRef.current) {
        fileInputRef.current?.click();
      }
    };

    const handleDragOver = (e: React.DragEvent) => {
      e.preventDefault();
      if (!disabled && dragDrop) {
        setIsDragging(true);
      }
    };

    const handleDragLeave = (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      if (!disabled && dragDrop) {
        handleFileSelect(e.dataTransfer.files);
      }
    };

    const handleRemove = (file: UploadedFile) => {
      if (!disabled) onRemove?.(file);
    };

    // Container style
    const containerStyle = useMemo(
      () => mergeStyles({ width: "100%" }, resolveDot(dotProp), style),
      [dotProp, style],
    );

    // Drop zone style
    const dropzoneSlot = slotProps?.dropzone;
    const dropZoneStyle = useMemo(
      (): React.CSSProperties =>
        mergeStyles(
          unstyled
            ? undefined
            : {
                border:
                  "2px dashed var(--upload-dropzone-border, var(--color-border))",
                borderRadius: "12px",
                cursor: "pointer",
                backgroundColor:
                  "var(--upload-dropzone-bg, var(--color-background))",
                opacity: 1,
                ...SIZE_PADDING[size],
              },
          unstyled
            ? undefined
            : isDragging
              ? {
                  border:
                    "2px dashed var(--upload-dropzone-drag-border, var(--color-primary))",
                  backgroundColor:
                    "var(--upload-dropzone-drag-bg, var(--color-muted))",
                }
              : undefined,
          unstyled && disabled
            ? undefined
            : disabled
              ? { cursor: "not-allowed", opacity: 0.5 }
              : undefined,
          !unstyled && focus.pointer ? { outline: "none" } : undefined,
          !unstyled && isFocused
            ? {
                outline: "2px solid var(--color-ring, var(--color-primary))",
                outlineOffset: "2px",
              }
            : undefined,
          resolveDot(dropzoneSlot?.dot),
          dropzoneSlot?.style,
          {
            position: "relative",
            transition: "all 200ms ease-in-out",
          },
        ),
      [disabled, dropzoneSlot, isDragging, isFocused, focus.pointer, size, unstyled],
    );

    // Inner layout style
    const contentSlot = slotProps?.content;
    const innerStyle = mergeStyles(
      resolveDot(contentSlot?.dot),
      contentSlot?.style,
      {
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
      },
    );

    // Icon wrapper style
    const iconSlot = slotProps?.icon;
    const iconWrapStyle = useMemo(
      (): React.CSSProperties =>
        mergeStyles(
          unstyled
            ? undefined
            : {
                borderRadius: "50%",
                backgroundColor:
                  "var(--upload-icon-wrap-bg, var(--color-muted))",
                ...resolveDot("p-4"),
                ...resolveDot("mb-4"),
              },
          unstyled || !isDragging
            ? undefined
            : {
                backgroundColor:
                  "var(--upload-icon-wrap-drag-bg, var(--color-muted))",
              },
          resolveDot(iconSlot?.dot),
          iconSlot?.style,
          { transition: "background-color 200ms ease-in-out" },
        ),
      [iconSlot, isDragging, unstyled],
    );

    // Primary text style
    const primaryTextSlot = slotProps?.primaryText;
    const primaryTextStyle = mergeStyles(
      unstyled
        ? undefined
        : {
            fontSize: "0.875rem",
            fontWeight: 500,
            color: "var(--color-foreground)",
            ...resolveDot("mb-1"),
          },
      resolveDot(primaryTextSlot?.dot),
      primaryTextSlot?.style,
    );

    // Hint text style
    const hintTextSlot = slotProps?.hintText;
    const hintTextStyle = mergeStyles(
      unstyled
        ? undefined
        : {
            fontSize: "0.75rem",
            color: "var(--color-muted-foreground)",
          },
      resolveDot(hintTextSlot?.dot),
      hintTextSlot?.style,
    );

    // File list container style
    const fileListSlot = slotProps?.fileList;
    const fileListStyle = mergeStyles(
      unstyled
        ? undefined
        : {
            ...resolveDot("mt-4"),
            ...resolveDot("gap-2"),
          },
      resolveDot(fileListSlot?.dot),
      fileListSlot?.style,
      { display: "flex", flexDirection: "column" },
    );

    return (
      <div {...props} ref={ref} data-slot="root" style={containerStyle}>
        {/* 업로드 영역 */}
        <div
          data-slot="dropzone"
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-label={prompt || choose}
          aria-describedby={hintId}
          aria-disabled={disabled || undefined}
          onFocus={focus.enter}
          onBlur={() => {
            focus.leave();
            spacePressed.current = false;
          }}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget || disabled) return;
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              if (event.repeat) return;
              if (event.key === "Enter") fileInputRef.current?.click();
              else spacePressed.current = true;
            }
          }}
          onKeyUp={(event) => {
            if (event.key !== " " || event.target !== event.currentTarget)
              return;
            event.preventDefault();
            const activate = spacePressed.current;
            spacePressed.current = false;
            if (activate && !disabled) fileInputRef.current?.click();
          }}
          data-state={disabled ? "disabled" : isDragging ? "dragging" : "idle"}
          onClick={handleClick}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          data-dragging={isDragging ? "true" : undefined}
          data-disabled={disabled ? "true" : undefined}
          data-upload-dropzone="true"
          className={dropzoneSlot?.className}
          style={dropZoneStyle}
        >
          <input
            data-slot="input"
            ref={fileInputRef}
            type="file"
            multiple={multiple}
            accept={accept}
            disabled={disabled}
            onChange={(e) => {
              try {
                handleFileSelect(e.currentTarget.files);
              } finally {
                e.currentTarget.value = "";
              }
            }}
            style={{ display: "none" }}
            aria-label={choose}
          />

          <div
            data-slot="content"
            className={contentSlot?.className}
            style={innerStyle}
          >
            <div
              data-slot="icon"
              className={iconSlot?.className}
              style={iconWrapStyle}
            >
              <Icon
                name="upload"
                size={32}
                variant={unstyled ? "inherit" : "primary"}
                dot={isDragging ? "transition-all duration-200" : undefined}
              />
            </div>
            <p
              data-slot="primaryText"
              className={primaryTextSlot?.className}
              style={primaryTextStyle}
            >
              {prompt}
            </p>
            <p
              data-slot="hintText"
              id={hintId}
              className={hintTextSlot?.className}
              style={hintTextStyle}
            >
              {hints}
            </p>
          </div>
        </div>

        {/* 파일 목록 */}
        {files.length > 0 && (
          <div
            data-slot="fileList"
            className={fileListSlot?.className}
            style={fileListStyle}
          >
            {files.map((file) => {
              const progress = Number.isFinite(file.progress)
                ? Math.min(100, Math.max(0, file.progress!))
                : 0;
              const isError = file.status === "error";
              const fileSlot = slotProps?.file;
              const fileRowStyle = mergeStyles(
                unstyled
                  ? undefined
                  : {
                      ...resolveDot("gap-3"),
                      ...resolveDot("p-3"),
                      borderRadius: "8px",
                      border:
                        "1px solid var(--upload-file-border, var(--color-border))",
                      backgroundColor:
                        "var(--upload-file-bg, var(--color-background))",
                    },
                unstyled || !isError
                  ? undefined
                  : {
                      border:
                        "1px solid var(--upload-file-error-border, var(--color-destructive))",
                      backgroundColor:
                        "var(--upload-file-error-bg, var(--color-background))",
                    },
                resolveDot(fileSlot?.dot),
                fileSlot?.style,
                { display: "flex", alignItems: "center" },
              );

              const fileIconSlot = slotProps?.fileIcon;
              const fileIconWrapStyle = mergeStyles(
                unstyled
                  ? undefined
                  : {
                      borderRadius: "8px",
                      backgroundColor:
                        "var(--upload-file-icon-bg, var(--color-muted))",
                      ...resolveDot("p-2"),
                    },
                resolveDot(fileIconSlot?.dot),
                fileIconSlot?.style,
                { flexShrink: 0 },
              );

              const fileContentSlot = slotProps?.fileContent;
              const fileInfoStyle = mergeStyles(
                resolveDot(fileContentSlot?.dot),
                fileContentSlot?.style,
                { flex: 1, minWidth: 0 },
              );

              const fileNameSlot = slotProps?.fileName;
              const fileNameStyle = mergeStyles(
                unstyled
                  ? undefined
                  : {
                      fontSize: "0.875rem",
                      fontWeight: 500,
                      color: "var(--color-foreground)",
                    },
                resolveDot(fileNameSlot?.dot),
                fileNameSlot?.style,
                {
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                },
              );

              const fileMetaSlot = slotProps?.fileMeta;
              const fileMetaStyle = mergeStyles(
                unstyled
                  ? undefined
                  : {
                      ...resolveDot("gap-2"),
                      ...resolveDot("mt-1"),
                    },
                resolveDot(fileMetaSlot?.dot),
                fileMetaSlot?.style,
                { display: "flex", alignItems: "center" },
              );

              const fileSizeSlot = slotProps?.fileSize;
              const fileSizeStyle = mergeStyles(
                unstyled
                  ? undefined
                  : {
                      fontSize: "0.75rem",
                      color: "var(--color-muted-foreground)",
                    },
                resolveDot(fileSizeSlot?.dot),
                fileSizeSlot?.style,
              );

              const removeSlot = slotProps?.remove;
              const removeButtonStyle = mergeStyles(
                unstyled
                  ? undefined
                  : {
                      borderRadius: "8px",
                      ...resolveDot("p-1.5"),
                      border: "none",
                      cursor: "pointer",
                      backgroundColor: "transparent",
                    },
                unstyled || isRemoveHovered !== file.id
                  ? undefined
                  : {
                      backgroundColor:
                        "var(--upload-remove-hover-bg, var(--color-muted))",
                    },
                resolveDot(removeSlot?.dot),
                removeSlot?.style,
                {
                  flexShrink: 0,
                  transition: "background-color 150ms ease-in-out",
                },
              );

              return (
                <div
                  key={file.id}
                  data-slot="file"
                  data-state={file.status}
                  className={fileSlot?.className}
                  style={fileRowStyle}
                >
                  <div
                    data-slot="fileIcon"
                    className={fileIconSlot?.className}
                    style={fileIconWrapStyle}
                  >
                    <Icon
                      name={getFileIcon(file.type)}
                      size={20}
                      variant={unstyled ? "inherit" : "muted"}
                    />
                  </div>

                  <div
                    data-slot="fileContent"
                    className={fileContentSlot?.className}
                    style={fileInfoStyle}
                  >
                    <p
                      data-slot="fileName"
                      className={fileNameSlot?.className}
                      style={fileNameStyle}
                    >
                      {file.name}
                    </p>
                    <div
                      data-slot="fileMeta"
                      className={fileMetaSlot?.className}
                      style={fileMetaStyle}
                    >
                      <p
                        data-slot="fileSize"
                        className={fileSizeSlot?.className}
                        style={fileSizeStyle}
                      >
                        {formatFileSize(file.size)}
                      </p>
                      {file.status === "uploading" &&
                        file.progress !== undefined && (
                          <>
                            <div
                              data-slot="progressTrack"
                              role="progressbar"
                              aria-label={file.name}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-valuenow={progress}
                              className={slotProps?.progressTrack?.className}
                              style={mergeStyles(
                                unstyled
                                  ? undefined
                                  : {
                                      height: "6px",
                                      backgroundColor: "var(--color-muted)",
                                      borderRadius: "9999px",
                                    },
                                resolveDot(slotProps?.progressTrack?.dot),
                                slotProps?.progressTrack?.style,
                                { flex: 1, overflow: "hidden" },
                              )}
                            >
                              <div
                                data-slot="progressIndicator"
                                className={
                                  slotProps?.progressIndicator?.className
                                }
                                style={mergeStyles(
                                  unstyled
                                    ? undefined
                                    : {
                                        backgroundColor: "var(--color-primary)",
                                        borderRadius: "9999px",
                                      },
                                  resolveDot(slotProps?.progressIndicator?.dot),
                                  slotProps?.progressIndicator?.style,
                                  {
                                    height: "100%",
                                    width: `${progress}%`,
                                    transition: "width 300ms ease-out",
                                  },
                                )}
                              />
                            </div>
                            <span
                              data-slot="progressLabel"
                              className={slotProps?.progressLabel?.className}
                              style={mergeStyles(
                                unstyled
                                  ? undefined
                                  : {
                                      fontSize: "0.75rem",
                                      color: "var(--color-muted-foreground)",
                                    },
                                resolveDot(slotProps?.progressLabel?.dot),
                                slotProps?.progressLabel?.style,
                              )}
                            >
                              {progress}%
                            </span>
                          </>
                        )}
                      {file.status === "success" && (
                        <span
                          data-slot="status"
                          data-state="success"
                          className={slotProps?.status?.className}
                          style={mergeStyles(
                            unstyled
                              ? undefined
                              : {
                                  fontSize: "0.75rem",
                                  color:
                                    "var(--progress-success, var(--color-success, var(--color-foreground)))",
                                  ...resolveDot("gap-1"),
                                },
                            resolveDot(slotProps?.status?.dot),
                            slotProps?.status?.style,
                            { display: "flex", alignItems: "center" },
                          )}
                        >
                          <Icon
                            name="check"
                            size={12}
                            variant={unstyled ? "inherit" : "success"}
                          />
                          {ko ? "완료" : "Completed"}
                        </span>
                      )}
                      {file.status === "error" && (
                        <span
                          data-slot="status"
                          data-state="error"
                          className={slotProps?.status?.className}
                          style={mergeStyles(
                            unstyled
                              ? undefined
                              : {
                                  fontSize: "0.75rem",
                                  color: "var(--color-destructive)",
                                },
                            resolveDot(slotProps?.status?.dot),
                            slotProps?.status?.style,
                          )}
                        >
                          {file.error || (ko ? "업로드 실패" : "Upload failed")}
                        </span>
                      )}
                    </div>
                  </div>

                  {onRemove && (
                    <button
                      data-slot="remove"
                      type="button"
                      disabled={disabled}
                      className={removeSlot?.className}
                      onClick={() => handleRemove(file)}
                      onMouseEnter={() => setIsRemoveHovered(file.id)}
                      onMouseLeave={() => setIsRemoveHovered(null)}
                      style={removeButtonStyle}
                      aria-label={ko ? "파일 제거" : "Remove file"}
                    >
                      <Icon
                        name="close"
                        size={16}
                        variant={unstyled ? "inherit" : "muted"}
                      />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  },
);

Upload.displayName = "Upload";
