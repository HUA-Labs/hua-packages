"use client";

import React from "react";

type OverlayElement = HTMLElement & { inert: boolean };

interface OverlayEntry {
  key: symbol;
  rootRef: React.RefObject<HTMLElement | null>;
  panelRef: React.RefObject<HTMLElement | null>;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
  modal: boolean;
  closeOnEscape: boolean;
  manageFocus: boolean;
  focusOnOpen: boolean;
  onClickAway?: (event: MouseEvent) => void;
  shouldRestoreFocus?: () => boolean;
  onClose: () => void;
  returnTarget: HTMLElement | null;
}

interface IsolatedElement {
  element: OverlayElement;
  ariaHidden: string | null;
  inertAttribute: string | null;
  inert: boolean;
}

export interface AccessibleOverlayOptions {
  active: boolean;
  modal: boolean;
  closeOnEscape: boolean;
  /** Keep a leaf's existing focus owner while joining shared dismissal/isolation. */
  manageFocus?: boolean;
  /** Skip initial focus when an owner opts in only to focus return. */
  focusOnOpen?: boolean;
  onClickAway?: (event: MouseEvent) => void;
  /** Defaults to true; non-modal owners can preserve an outside click target. */
  shouldRestoreFocus?: () => boolean;
  onClose: () => void;
  panelId: string;
  rootRef: React.RefObject<HTMLElement | null>;
  panelRef: React.RefObject<HTMLElement | null>;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  triggerRef?: React.RefObject<HTMLElement | null>;
}

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "iframe",
  "object",
  "embed",
  "summary",
  "[contenteditable='true']",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

const overlayStack: OverlayEntry[] = [];
// Keep the owner selected before caller handlers can close or replace a layer.
const dismissalOwners = new WeakMap<Event, OverlayEntry | undefined>();
let isolatedElements: IsolatedElement[] = [];
let listenersAttached = false;
let bodyLock: { overflow: string; paddingRight: string } | undefined;
const bodyScrollOwners = new Set<symbol>();
let releaseModalScroll: (() => void) | undefined;
let bodyObserver: MutationObserver | undefined;

function isAvailableFocusTarget(element: HTMLElement): boolean {
  if (
    element.matches(":disabled") ||
    element.getAttribute("aria-hidden") === "true" ||
    element.closest("[inert]")
  ) {
    return false;
  }
  const view = element.ownerDocument.defaultView;
  if (!view) return false;
  const visibility = view.getComputedStyle(element).visibility;
  if (visibility === "hidden" || visibility === "collapse") return false;
  for (
    let ancestor: HTMLElement | null = element;
    ancestor;
    ancestor = ancestor.parentElement
  ) {
    if (view.getComputedStyle(ancestor).display === "none") return false;
    if (
      ancestor !== element &&
      ancestor instanceof HTMLDetailsElement &&
      !ancestor.open
    ) {
      const summary = Array.from(ancestor.children).find(
        (child) => child.tagName === "SUMMARY",
      );
      if (!summary?.contains(element)) return false;
    }
  }
  return true;
}

function compareDocumentOrder(a: HTMLElement, b: HTMLElement): number {
  if (a === b) return 0;
  return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING
    ? -1
    : 1;
}

function compareFocusOrder(a: HTMLElement, b: HTMLElement): number {
  const aPriority = a.tabIndex > 0 ? a.tabIndex : Infinity;
  const bPriority = b.tabIndex > 0 ? b.tabIndex : Infinity;
  if (aPriority !== bPriority) return aPriority - bPriority;
  return compareDocumentOrder(a, b);
}

function sameRadioGroup(a: HTMLElement, b: HTMLElement): boolean {
  return (
    a instanceof HTMLInputElement &&
    b instanceof HTMLInputElement &&
    a.type === "radio" &&
    b.type === "radio" &&
    a.name !== "" &&
    a.name === b.name &&
    a.form === b.form &&
    a.getRootNode() === b.getRootNode()
  );
}

function radioGroupStops(elements: HTMLElement[]): HTMLElement[] {
  const groups = new Map<
    Node,
    Map<HTMLFormElement | null, Map<string, HTMLInputElement>>
  >();
  const groupFor = (radio: HTMLInputElement) => {
    const root = radio.getRootNode();
    let forms = groups.get(root);
    if (!forms) groups.set(root, (forms = new Map()));
    let names = forms.get(radio.form);
    if (!names) forms.set(radio.form, (names = new Map()));
    return names;
  };
  for (const element of elements) {
    if (
      !(element instanceof HTMLInputElement) ||
      element.type !== "radio" ||
      !element.name
    )
      continue;
    const names = groupFor(element);
    if (!names.has(element.name) || element.checked)
      names.set(element.name, element);
  }
  return elements.filter(
    (element) =>
      !(element instanceof HTMLInputElement) ||
      element.type !== "radio" ||
      !element.name ||
      groupFor(element).get(element.name) === element,
  );
}

function getFocusableElements(panel: HTMLElement): HTMLElement[] {
  const elements = Array.from(
    panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  )
    .filter(
      (element) =>
        !(element.hasAttribute("tabindex") && element.tabIndex < 0) &&
        // Only the first direct summary is implicitly sequential. An explicit
        // tabindex remains the caller's native focus contract.
        (element.tagName !== "SUMMARY" ||
          element.hasAttribute("tabindex") ||
          (element.parentElement instanceof HTMLDetailsElement &&
            Array.from(element.parentElement.children).find(
              (child) => child.tagName === "SUMMARY",
            ) === element)) &&
        isAvailableFocusTarget(element),
    )
    .sort(compareFocusOrder);
  return radioGroupStops(elements);
}

function restoreIsolation() {
  for (const previous of isolatedElements) {
    previous.element.inert = previous.inert;
    if (previous.inertAttribute === null) {
      previous.element.removeAttribute("inert");
    } else {
      previous.element.setAttribute("inert", previous.inertAttribute);
    }
    if (previous.ariaHidden === null) {
      previous.element.removeAttribute("aria-hidden");
    } else {
      previous.element.setAttribute("aria-hidden", previous.ariaHidden);
    }
  }
  isolatedElements = [];
}

function lockBodyScroll() {
  if (bodyLock || typeof document === "undefined") return;
  bodyLock = {
    overflow: document.body.style.overflow,
    paddingRight: document.body.style.paddingRight,
  };
  const scrollbarWidth =
    window.innerWidth - document.documentElement.clientWidth;
  document.body.style.overflow = "hidden";
  if (scrollbarWidth > 0) {
    document.body.style.paddingRight = `${scrollbarWidth}px`;
  }
}

function unlockBodyScroll() {
  if (!bodyLock || typeof document === "undefined") return;
  document.body.style.overflow = bodyLock.overflow;
  document.body.style.paddingRight = bodyLock.paddingRight;
  bodyLock = undefined;
}

function acquireBodyScroll() {
  const owner = Symbol("body-scroll");
  bodyScrollOwners.add(owner);
  lockBodyScroll();
  return () => {
    if (!bodyScrollOwners.delete(owner)) return;
    if (bodyScrollOwners.size === 0) unlockBodyScroll();
  };
}

/** Scroll ownership alone does not imply modal isolation or focus trapping. */
export function useBodyScrollLock(active: boolean) {
  React.useEffect(() => {
    if (active) return acquireBodyScroll();
  }, [active]);
}

function disconnectBodyObserver() {
  bodyObserver?.disconnect();
  bodyObserver = undefined;
}

function observeBodyChildren() {
  if (bodyObserver || typeof MutationObserver === "undefined") return;
  bodyObserver = new MutationObserver((records) => {
    if (
      records.some((record) =>
        Array.from(record.addedNodes).some(
          (node) => node.nodeType === Node.ELEMENT_NODE,
        ),
      )
    ) {
      syncDocumentState();
    }
  });
  bodyObserver.observe(document.body, { childList: true });
}

function lastModalIndex() {
  for (let index = overlayStack.length - 1; index >= 0; index -= 1) {
    if (overlayStack[index].modal) return index;
  }
  return -1;
}

function syncDocumentState() {
  if (typeof document === "undefined") return;

  restoreIsolation();
  const modalIndex = lastModalIndex();
  if (modalIndex === -1) {
    disconnectBodyObserver();
    releaseModalScroll?.();
    releaseModalScroll = undefined;
    return;
  }

  releaseModalScroll ??= acquireBodyScroll();
  observeBodyChildren();
  const allowedRoots = new Set(
    overlayStack
      .slice(modalIndex)
      .map((entry) => entry.rootRef.current)
      .filter((root): root is HTMLElement => root !== null),
  );

  for (const child of Array.from(document.body.children)) {
    const element = child as OverlayElement;
    if (allowedRoots.has(element)) continue;
    isolatedElements.push({
      element,
      ariaHidden: element.getAttribute("aria-hidden"),
      inertAttribute: element.getAttribute("inert"),
      inert: Boolean(element.inert),
    });
    element.setAttribute("aria-hidden", "true");
    element.inert = true;
  }
}

function topOverlay() {
  return overlayStack[overlayStack.length - 1];
}

/** A non-modal child owns dismissal, but does not suspend its modal ancestor. */
function modalFocusScope() {
  const index = lastModalIndex();
  if (index === -1) return undefined;
  const panel = overlayStack[index].panelRef.current;
  if (!panel) return undefined;
  // Match isolation's allowed stack suffix, including separately portalled children.
  const panels = overlayStack
    .slice(index)
    .map((entry) => entry.panelRef.current)
    .filter((element): element is HTMLElement => element !== null);
  const focusable = radioGroupStops(
    Array.from(new Set(panels.flatMap(getFocusableElements))).sort(
      compareFocusOrder,
    ),
  );
  return {
    panel,
    focusable,
    contains: (node: Node | null) => panels.some((root) => root.contains(node)),
  };
}

function handleDocumentKeyDown(event: KeyboardEvent) {
  const entry = topOverlay();
  const panel = entry?.panelRef.current;
  if (!entry || !panel) return;

  if (event.key === "Escape") {
    dismissalOwners.set(event, entry);
    return;
  }

  if (event.key !== "Tab") return;
  const scope = modalFocusScope();
  if (!scope) return;
  const { focusable } = scope;
  if (focusable.length === 0) {
    event.preventDefault();
    scope.panel.focus();
    return;
  }

  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const active = document.activeElement;
  // Programmatic focus can be inside the scope but outside its sequential list.
  // Re-enter at the adjacent DOM control; a container enters the ordered list.
  if (
    active instanceof HTMLElement &&
    scope.contains(active) &&
    !focusable.includes(active)
  ) {
    const direction = event.shiftKey
      ? Node.DOCUMENT_POSITION_PRECEDING
      : Node.DOCUMENT_POSITION_FOLLOWING;
    // Keep the actual member's DOM position. Its unchecked group already owns
    // this stop, so do not revisit that group's representative as a neighbour.
    // A checked representative remains an adjacent stop for explicit focus.
    const ownUnselectedRadioStop =
      active instanceof HTMLInputElement && !active.checked
        ? focusable.find(
            (element) =>
              element instanceof HTMLInputElement &&
              !element.checked &&
              sameRadioGroup(active, element),
          )
        : undefined;
    const neighbours = focusable.some((element) => active.contains(element))
      ? []
      : focusable
          .filter(
            (element) =>
              element !== ownUnselectedRadioStop &&
              active.compareDocumentPosition(element) & direction,
          )
          .sort(compareDocumentOrder);
    const next = event.shiftKey
      ? neighbours[neighbours.length - 1]
      : neighbours[0];
    event.preventDefault();
    (next ?? (event.shiftKey ? last : first)).focus();
    return;
  }
  if (event.shiftKey && (active === first || !scope.contains(active))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (active === last || !scope.contains(active))) {
    event.preventDefault();
    first.focus();
  }
}

function handleDocumentEscape(event: KeyboardEvent) {
  if (
    event.key !== "Escape" ||
    event.defaultPrevented ||
    event.isComposing ||
    event.keyCode === 229
  )
    return;
  const entry = dismissalOwners.get(event);
  if (!entry?.closeOnEscape || !overlayStack.includes(entry)) return;
  event.preventDefault();
  event.stopPropagation();
  entry.onClose();
}

function handleDocumentFocusIn(event: FocusEvent) {
  const scope = modalFocusScope();
  if (!scope || scope.contains(event.target as Node)) return;
  const target = scope.focusable[0] ?? scope.panel;
  target.focus();
}

function handleDocumentClick(event: MouseEvent) {
  const entry = dismissalOwners.get(event);
  const panel = entry?.panelRef.current;
  const target = event.target;
  if (
    event.defaultPrevented ||
    !entry?.onClickAway ||
    !overlayStack.includes(entry) ||
    !panel ||
    !(target instanceof Node) ||
    event.composedPath().includes(panel) ||
    panel.contains(target)
  ) {
    return;
  }
  entry.onClickAway(event);
}

function captureDocumentClick(event: MouseEvent) {
  dismissalOwners.set(event, topOverlay());
}

function syncDocumentListeners() {
  if (typeof document === "undefined") return;
  if (overlayStack.length > 0 && !listenersAttached) {
    document.addEventListener("keydown", handleDocumentKeyDown, true);
    document.addEventListener("keydown", handleDocumentEscape);
    document.addEventListener("focusin", handleDocumentFocusIn, true);
    document.addEventListener("click", captureDocumentClick, true);
    document.addEventListener("click", handleDocumentClick);
    listenersAttached = true;
  } else if (overlayStack.length === 0 && listenersAttached) {
    document.removeEventListener("keydown", handleDocumentKeyDown, true);
    document.removeEventListener("keydown", handleDocumentEscape);
    document.removeEventListener("focusin", handleDocumentFocusIn, true);
    document.removeEventListener("click", captureDocumentClick, true);
    document.removeEventListener("click", handleDocumentClick);
    listenersAttached = false;
  }
}

function focusInitialTarget(entry: OverlayEntry) {
  if (!entry.manageFocus || !entry.focusOnOpen || topOverlay() !== entry)
    return;
  const panel = entry.panelRef.current;
  if (!panel) return;
  const focusSettled = () =>
    topOverlay() !== entry || panel.contains(panel.ownerDocument.activeElement);
  const requested = entry.initialFocusRef?.current;
  if (
    requested &&
    panel.contains(requested) &&
    isAvailableFocusTarget(requested)
  ) {
    requested.focus();
    if (focusSettled()) return;
  }

  for (const candidate of getFocusableElements(panel)) {
    if (candidate === requested) continue;
    candidate.focus();
    if (focusSettled()) return;
  }
  panel.focus();
}

function restoreFocus(entry: OverlayEntry) {
  const target = entry.returnFocusRef?.current ?? entry.returnTarget;
  if (target?.isConnected) target.focus();
}

/** Shared browser behavior for modal and non-modal overlay surfaces. */
export function useAccessibleOverlay({
  active,
  modal,
  closeOnEscape,
  manageFocus = true,
  focusOnOpen = true,
  onClickAway,
  shouldRestoreFocus,
  onClose,
  panelId,
  rootRef,
  panelRef,
  initialFocusRef,
  triggerRef,
}: AccessibleOverlayOptions) {
  const entryRef = React.useRef<OverlayEntry | null>(null);
  if (!entryRef.current) {
    entryRef.current = {
      key: Symbol("accessible-overlay"),
      rootRef,
      panelRef,
      initialFocusRef,
      returnFocusRef: triggerRef,
      modal,
      closeOnEscape,
      manageFocus,
      focusOnOpen,
      onClickAway,
      onClose,
      returnTarget: null,
    };
  }

  const entry = entryRef.current;
  entry.rootRef = rootRef;
  entry.panelRef = panelRef;
  entry.initialFocusRef = initialFocusRef;
  entry.returnFocusRef = triggerRef;
  entry.modal = modal;
  entry.closeOnEscape = closeOnEscape;
  entry.manageFocus = manageFocus;
  entry.focusOnOpen = focusOnOpen;
  entry.onClickAway = onClickAway;
  entry.shouldRestoreFocus = shouldRestoreFocus;
  entry.onClose = onClose;

  React.useEffect(() => {
    const trigger = triggerRef?.current;
    if (!trigger) return;
    const previousControls = trigger.getAttribute("aria-controls");
    const previousExpanded = trigger.getAttribute("aria-expanded");
    trigger.setAttribute("aria-controls", panelId);
    trigger.setAttribute("aria-expanded", String(active));
    return () => {
      if (previousControls === null) trigger.removeAttribute("aria-controls");
      else trigger.setAttribute("aria-controls", previousControls);
      if (previousExpanded === null) trigger.removeAttribute("aria-expanded");
      else trigger.setAttribute("aria-expanded", previousExpanded);
    };
  }, [active, panelId, triggerRef]);

  React.useEffect(() => {
    if (!active || typeof document === "undefined") return;
    const manageFocusOnClose = entry.manageFocus;
    entry.returnTarget =
      entry.returnFocusRef?.current ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);
    overlayStack.push(entry);
    syncDocumentListeners();
    syncDocumentState();
    focusInitialTarget(entry);

    return () => {
      const index = overlayStack.findIndex(
        (candidate) => candidate.key === entry.key,
      );
      if (index !== -1) overlayStack.splice(index, 1);
      syncDocumentListeners();
      syncDocumentState();
      if (manageFocusOnClose && (entry.shouldRestoreFocus?.() ?? true))
        restoreFocus(entry);
    };
  }, [active, entry]);

  React.useEffect(() => {
    if (active) syncDocumentState();
  }, [active, modal]);

  return {
    isTopOverlay: () => topOverlay() === entry,
    isTopOverlayEvent: (event: Event) =>
      !event.defaultPrevented &&
      dismissalOwners.get(event) === entry &&
      overlayStack.includes(entry),
  };
}
