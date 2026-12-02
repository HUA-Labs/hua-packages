"use client";

import React from "react";
import { createPortal } from "react-dom";
import { useAccessibleOverlay } from "../lib/accessible-overlay";
import { composeRefs } from "../lib/Slot";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";

/**
 * Command 컴포넌트의 props / Command component props
 * @typedef {Object} CommandProps
 * @property {React.ReactNode} children - CommandList, CommandItem 등 / CommandList, CommandItem, etc.
 * @property {boolean} [open] - 제어 모드에서 열림/닫힘 상태 / Open/close state in controlled mode
 * @property {(open: boolean) => void} [onOpenChange] - 상태 변경 콜백 / State change callback
 * @property {string} [placeholder="명령어를 검색하세요..."] - 검색 입력 플레이스홀더 / Search input placeholder
 * @property {string} [searchValue] - 제어 모드에서 검색 값 / Search value in controlled mode
 * @property {(value: string) => void} [onSearchChange] - 검색 값 변경 콜백 / Search value change callback
 * @property {boolean} [disabled=false] - Command 비활성화 여부 / Disable command
 * @extends {React.HTMLAttributes<HTMLDivElement>}
 */
export interface CommandProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  placeholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  disabled?: boolean;
  dot?: string;
  style?: React.CSSProperties;
}

/**
 * Command 컴포넌트 / Command component
 *
 * 명령 팔레트(Command Palette) 컴포넌트입니다.
 * Cmd+K (Mac) 또는 Ctrl+K (Windows)로 열 수 있습니다.
 * 키보드 네비게이션(Arrow keys, Enter, Escape)을 지원합니다.
 *
 * Command Palette component.
 * Can be opened with Cmd+K (Mac) or Ctrl+K (Windows).
 * Supports keyboard navigation (Arrow keys, Enter, Escape).
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <Command>
 *   <CommandInput placeholder="검색..." />
 *   <CommandList>
 *     <CommandItem>항목 1</CommandItem>
 *     <CommandItem>항목 2</CommandItem>
 *   </CommandList>
 * </Command>
 *
 * @example
 * // 제어 모드 / Controlled mode
 * const [open, setOpen] = useState(false)
 * <Command
 *   open={open}
 *   onOpenChange={setOpen}
 * >
 *   <CommandList>
 *     <CommandGroup heading="파일">
 *       <CommandItem>새 파일</CommandItem>
 *     </CommandGroup>
 *   </CommandList>
 * </Command>
 *
 * @param {CommandProps} props - Command 컴포넌트의 props / Command component props
 * @param {React.Ref<HTMLDivElement>} ref - div 요소 ref / div element ref
 * @returns {JSX.Element} Command 컴포넌트 / Command component
 */

interface CommandContextValue {
  placeholder: string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  close: () => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  listId: string;
  selectedId: string | null;
  select: (id: string) => void;
  disabled: boolean;
}
const CommandContext = React.createContext<CommandContextValue | null>(null);

// Explicit direct/fragment inputs replace the fallback. Custom components stay opaque.
function splitInput(children: React.ReactNode): {
  input: React.ReactElement<CommandInputProps> | null;
  content: React.ReactNode;
} {
  let input: React.ReactElement<CommandInputProps> | null = null;
  const content = React.Children.map(children, (child) => {
    if (!React.isValidElement<{ children?: React.ReactNode }>(child))
      return child;
    if (child.type === CommandInput && !input) {
      input = child as React.ReactElement<CommandInputProps>;
      return null;
    }
    if (child.type === React.Fragment) {
      const nested = splitInput(child.props.children);
      if (!input && nested.input) {
        input = nested.input;
        return React.cloneElement(child, {}, nested.content);
      }
    }
    return child;
  });
  return { input, content };
}

const Command = React.forwardRef<HTMLDivElement, CommandProps>(
  (
    {
      children,
      open: controlledOpen,
      onOpenChange,
      placeholder = "명령어를 검색하세요...",
      searchValue: controlledSearchValue,
      onSearchChange,
      disabled = false,
      dot: dotProp,
      style,
      "aria-label": ariaLabel,
      "aria-labelledby": ariaLabelledBy,
      "aria-describedby": ariaDescribedBy,
      ...props
    },
    ref,
  ) => {
    const [internalOpen, setInternalOpen] = React.useState(false);
    const [internalSearchValue, setInternalSearchValue] = React.useState("");
    const [selectedId, setSelectedId] = React.useState<string | null>(null);
    const [mounted, setMounted] = React.useState(false);
    const rootRef = React.useRef<HTMLDivElement>(null);
    const panelRef = React.useRef<HTMLDivElement>(null);
    const inputRef = React.useRef<HTMLInputElement>(null);
    const listRef = React.useRef<HTMLDivElement>(null);
    const id = React.useId();
    const listId = `command-list-${id}`;
    const panelId = `command-panel-${id}`;
    const isOpen = (controlledOpen ?? internalOpen) && !disabled;
    const searchValue = controlledSearchValue ?? internalSearchValue;
    const { input, content } = splitInput(children);
    const handleOpenChange = React.useCallback(
      (next: boolean) => {
        if (disabled) return;
        if (controlledOpen === undefined) setInternalOpen(next);
        onOpenChange?.(next);
      },
      [disabled, controlledOpen, onOpenChange],
    );
    const close = () => handleOpenChange(false);
    const items = React.useCallback(
      () =>
        Array.from(
          listRef.current?.querySelectorAll<HTMLButtonElement>(
            "[data-command-item]",
          ) ?? [],
        ).filter(
          (item) =>
            !item.disabled && !item.closest('[hidden], [aria-hidden="true"]'),
        ),
      [],
    );
    const syncSelection = React.useCallback(() => {
      const available = items();
      setSelectedId((previous) =>
        available.some((item) => item.id === previous)
          ? previous
          : (available[0]?.id ?? null),
      );
    }, [items]);
    useAccessibleOverlay({
      active: mounted && isOpen,
      modal: true,
      closeOnEscape: true,
      onClose: close,
      panelId,
      rootRef,
      panelRef,
      initialFocusRef: inputRef,
    });
    React.useEffect(() => setMounted(true), []);
    React.useEffect(() => {
      if (!mounted || !isOpen || !listRef.current) return;
      syncSelection();
      const observer = new MutationObserver(syncSelection);
      observer.observe(listRef.current, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["disabled", "hidden", "aria-hidden", "id"],
      });
      return () => observer.disconnect();
    }, [mounted, isOpen, syncSelection]);
    React.useEffect(() => {
      if (!isOpen) setSelectedId(null);
    }, [isOpen]);
    React.useEffect(() => {
      if (selectedId)
        items()
          .find((item) => item.id === selectedId)
          ?.scrollIntoView?.({ block: "nearest" });
    }, [selectedId, items]);
    React.useEffect(() => {
      const toggle = (event: KeyboardEvent) => {
        if (
          disabled ||
          event.defaultPrevented ||
          event.repeat ||
          event.isComposing
        )
          return;
        if (
          event.key.toLowerCase() === "k" &&
          (event.metaKey || event.ctrlKey)
        ) {
          event.preventDefault();
          handleOpenChange(!isOpen);
        }
      };
      document.addEventListener("keydown", toggle);
      return () => document.removeEventListener("keydown", toggle);
    }, [disabled, isOpen, handleOpenChange]);
    const handleSearchChange = (value: string) => {
      if (disabled) return;
      if (controlledSearchValue === undefined) setInternalSearchValue(value);
      onSearchChange?.(value);
      setSelectedId(items()[0]?.id ?? null);
    };
    const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (
        disabled ||
        event.defaultPrevented ||
        event.nativeEvent.isComposing ||
        event.keyCode === 229
      )
        return;
      const available = items();
      const index = available.findIndex((item) => item.id === selectedId);
      if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
        event.preventDefault();
        if (!available.length) {
          setSelectedId(null);
          return;
        }
        const next =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? available.length - 1
              : event.key === "ArrowDown"
                ? (index + 1) % available.length
                : index <= 0
                  ? available.length - 1
                  : index - 1;
        setSelectedId(available[next].id);
      } else if (event.key === "Enter") {
        event.preventDefault();
        if (!event.repeat) available[index]?.click();
      }
    };
    const value: CommandContextValue = {
      placeholder,
      searchValue,
      onSearchChange: handleSearchChange,
      onKeyDown: handleKeyDown,
      close,
      inputRef,
      listId,
      selectedId,
      select: setSelectedId,
      disabled,
    };
    const overlay = (
      <div
        ref={rootRef}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 50,
          backgroundColor: "rgba(0,0,0,0.5)",
          backdropFilter: "blur(4px)",
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "center",
          overflowY: "auto",
          ...resolveDot("pt-16"),
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabelledBy ? undefined : (ariaLabel ?? placeholder)}
          aria-labelledby={ariaLabelledBy}
          aria-describedby={ariaDescribedBy}
          tabIndex={-1}
          style={mergeStyles(resolveDot("rounded-lg"), {
            width: "100%",
            maxWidth: "42rem",
            margin: "0 1rem",
            backgroundColor: "var(--color-popover)",
            color: "var(--color-popover-foreground)",
            overflow: "hidden",
            boxShadow: "0 25px 50px -12px rgba(0,0,0,0.25)",
            border: "none",
          })}
        >
          <CommandContext.Provider value={value}>
            <div
              style={{
                ...resolveDot("p-4"),
                borderBottom: "1px solid var(--color-border)",
              }}
            >
              {input ?? (
                <CommandInput
                  placeholder={placeholder}
                  aria-label={placeholder}
                  style={{ fontSize: "1.125rem", fontWeight: 500 }}
                />
              )}
            </div>
            <div
              ref={listRef}
              id={listId}
              role="listbox"
              aria-label={ariaLabel ?? placeholder}
              style={{
                maxHeight: "24rem",
                overflowY: "auto",
                ...resolveDot("py-2"),
              }}
            >
              {content}
            </div>
          </CommandContext.Provider>
        </div>
      </div>
    );
    return (
      <div
        ref={ref}
        style={mergeStyles(resolveDot("relative"), resolveDot(dotProp), style)}
        {...props}
      >
        {mounted && isOpen ? createPortal(overlay, document.body) : null}
      </div>
    );
  },
);
Command.displayName = "Command";

/**
 * CommandInput 컴포넌트의 props / CommandInput component props
 * @typedef {Object} CommandInputProps
 * @extends {React.InputHTMLAttributes<HTMLInputElement>}
 */
export interface CommandInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  dot?: string;
  style?: React.CSSProperties;
}

const CommandInput = React.forwardRef<HTMLInputElement, CommandInputProps>(
  (
    {
      dot: dotProp,
      style,
      onChange,
      onKeyDown,
      value,
      defaultValue,
      disabled,
      ...props
    },
    ref,
  ) => {
    const context = React.useContext(CommandContext);
    const inputRef = context?.inputRef;
    const mergedRef = React.useMemo(
      () => composeRefs(inputRef, ref),
      [inputRef, ref],
    );
    return (
      <input
        {...props}
        placeholder={props.placeholder ?? context?.placeholder}
        ref={mergedRef}
        type={props.type ?? "text"}
        disabled={disabled || context?.disabled}
        role={context ? "combobox" : props.role}
        aria-label={
          props["aria-label"] ??
          (context && !props["aria-labelledby"]
            ? (props.placeholder ?? context.placeholder)
            : undefined)
        }
        aria-controls={context?.listId ?? props["aria-controls"]}
        aria-expanded={context ? true : props["aria-expanded"]}
        aria-activedescendant={
          context
            ? (context.selectedId ?? undefined)
            : props["aria-activedescendant"]
        }
        aria-autocomplete={context ? "list" : props["aria-autocomplete"]}
        value={context ? context.searchValue : value}
        defaultValue={context ? undefined : defaultValue}
        onChange={(event) => {
          onChange?.(event);
          if (!event.defaultPrevented)
            context?.onSearchChange(event.target.value);
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (!event.defaultPrevented) context?.onKeyDown(event);
        }}
        style={mergeStyles(
          resolveDot("rounded-md py-2 px-3"),
          {
            display: "flex",
            height: "2.5rem",
            width: "100%",
            backgroundColor: "transparent",
            fontSize: "0.875rem",
            outline: "none",
            border: "none",
            color: "var(--color-foreground)",
          },
          resolveDot(dotProp),
          style,
        )}
      />
    );
  },
);
CommandInput.displayName = "CommandInput";

export interface CommandListProps extends React.HTMLAttributes<HTMLDivElement> {
  dot?: string;
  style?: React.CSSProperties;
}

const CommandList = React.forwardRef<HTMLDivElement, CommandListProps>(
  ({ dot: dotProp, style, ...props }, ref) => (
    <div
      ref={ref}
      style={mergeStyles(
        { maxHeight: "24rem", overflowY: "auto", ...resolveDot("py-2") },
        resolveDot(dotProp),
        style,
      )}
      {...props}
    />
  ),
);
CommandList.displayName = "CommandList";

/**
 * CommandItem 컴포넌트의 props / CommandItem component props
 * @typedef {Object} CommandItemProps
 * @property {React.ReactNode} [icon] - 항목 아이콘 / Item icon
 * @property {boolean} [selected=false] - 선택 상태 / Selected state
 * @property {() => void} [onSelect] - 선택 시 콜백 / Selection callback
 * @extends {React.ButtonHTMLAttributes<HTMLButtonElement>}
 */
export interface CommandItemProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: React.ReactNode;
  selected?: boolean;
  onSelect?: () => void;
  dot?: string;
  style?: React.CSSProperties;
}

const CommandItem = React.forwardRef<HTMLButtonElement, CommandItemProps>(
  (
    {
      icon,
      selected = false,
      onSelect,
      onClick,
      onMouseEnter,
      onFocus,
      disabled,
      type = "button",
      id,
      children,
      dot: dotProp,
      style,
      ...props
    },
    ref,
  ) => {
    const context = React.useContext(CommandContext);
    const generatedId = React.useId();
    const itemId = id ?? `command-item-${generatedId}`;
    const isSelected = context ? context.selectedId === itemId : selected;
    const isDisabled = disabled || context?.disabled;
    return (
      <button
        {...props}
        ref={ref}
        id={itemId}
        type={type}
        disabled={isDisabled}
        role={context ? "option" : props.role}
        aria-selected={context ? isSelected : props["aria-selected"]}
        tabIndex={context ? -1 : props.tabIndex}
        data-command-item
        style={mergeStyles(
          {
            position: "relative",
            display: "flex",
            width: "100%",
            alignItems: "center",
            ...resolveDot("gap-3"),
            borderRadius: "0.125rem",
            ...resolveDot("py-3 px-4"),
            fontSize: "0.875rem",
            color: "var(--color-foreground)",
            backgroundColor: isSelected ? "var(--color-muted)" : "transparent",
            border: "none",
            cursor: "pointer",
            transition: "background-color 150ms",
            textAlign: "left",
          },
          resolveDot(dotProp),
          style,
          props.hidden ? { display: "none" } : undefined,
        )}
        onClick={(event) => {
          onClick?.(event);
          if (isDisabled || event.defaultPrevented) return;
          onSelect?.();
          context?.close();
        }}
        onMouseEnter={(event) => {
          onMouseEnter?.(event);
          if (!isDisabled && !event.defaultPrevented) context?.select(itemId);
        }}
        onFocus={(event) => {
          onFocus?.(event);
          if (!isDisabled && !event.defaultPrevented) context?.select(itemId);
        }}
      >
        {icon && (
          <div
            style={{
              flexShrink: 0,
              width: "1rem",
              height: "1rem",
              color: "var(--color-muted-foreground)",
            }}
          >
            {icon}
          </div>
        )}
        <span style={{ flex: 1, textAlign: "left" }}>{children}</span>
      </button>
    );
  },
);
CommandItem.displayName = "CommandItem";

/**
 * CommandGroup 컴포넌트의 props / CommandGroup component props
 * @typedef {Object} CommandGroupProps
 * @property {React.ReactNode} [heading] - 그룹 제목 / Group heading
 * @extends {React.HTMLAttributes<HTMLDivElement>}
 */
export interface CommandGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  heading?: React.ReactNode;
  dot?: string;
  style?: React.CSSProperties;
}

const CommandGroup = React.forwardRef<HTMLDivElement, CommandGroupProps>(
  ({ heading, children, dot: dotProp, style, ...props }, ref) => (
    <div
      ref={ref}
      style={mergeStyles(resolveDot("py-2"), resolveDot(dotProp), style)}
      {...props}
    >
      {heading && (
        <div
          style={{
            ...resolveDot("py-2 px-4"),
            fontSize: "0.75rem",
            fontWeight: 600,
            color: "var(--color-muted-foreground)",
            textTransform: "uppercase",
            letterSpacing: "0.05em",
          }}
        >
          {heading}
        </div>
      )}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          ...resolveDot("gap-1"),
        }}
      >
        {children}
      </div>
    </div>
  ),
);
CommandGroup.displayName = "CommandGroup";

/**
 * CommandSeparator 컴포넌트의 props / CommandSeparator component props
 * @typedef {Object} CommandSeparatorProps
 * @extends {React.HTMLAttributes<HTMLDivElement>}
 */
export interface CommandSeparatorProps extends React.HTMLAttributes<HTMLDivElement> {
  dot?: string;
  style?: React.CSSProperties;
}

const CommandSeparator = React.forwardRef<
  HTMLDivElement,
  CommandSeparatorProps
>(({ dot: dotProp, style, ...props }, ref) => (
  <div
    ref={ref}
    style={mergeStyles(
      {
        height: "1px",
        backgroundColor: "var(--color-border)",
        ...resolveDot("my-2"),
      },
      resolveDot(dotProp),
      style,
    )}
    {...props}
  />
));
CommandSeparator.displayName = "CommandSeparator";

/**
 * CommandEmpty 컴포넌트의 props / CommandEmpty component props
 * @typedef {Object} CommandEmptyProps
 * @extends {React.HTMLAttributes<HTMLDivElement>}
 */
export interface CommandEmptyProps extends React.HTMLAttributes<HTMLDivElement> {
  dot?: string;
  style?: React.CSSProperties;
}

const CommandEmpty = React.forwardRef<HTMLDivElement, CommandEmptyProps>(
  ({ children = "결과가 없습니다.", dot: dotProp, style, ...props }, ref) => (
    <div
      ref={ref}
      style={mergeStyles(
        {
          ...resolveDot("py-8"),
          textAlign: "center",
          fontSize: "0.875rem",
          color: "var(--color-muted-foreground)",
        },
        resolveDot(dotProp),
        style,
      )}
      {...props}
    >
      {children}
    </div>
  ),
);
CommandEmpty.displayName = "CommandEmpty";

// 편의 컴포넌트들
export const CommandDialog = React.forwardRef<HTMLDivElement, CommandProps>(
  ({ dot: dotProp, style, ...props }, ref) => (
    <Command ref={ref} dot={dotProp} style={style} {...props} />
  ),
);
CommandDialog.displayName = "CommandDialog";

export {
  Command,
  CommandInput,
  CommandList,
  CommandItem,
  CommandGroup,
  CommandSeparator,
  CommandEmpty,
};
