"use client";

import React from "react";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { joinWebClassNames } from "../lib/web-classname";

/**
 * FormControl 컴포넌트의 props / FormControl component props
 * @typedef {Object} FormControlProps
 * @property {string} [label] - 필드 레이블 / Field label
 * @property {string} [description] - 필드 설명 / Field description
 * @property {string} [error] - 에러 메시지 / Error message
 * @property {boolean} [required=false] - 필수 필드 표시 / Required field indicator
 * @property {string} [htmlFor] - 레이블의 for 속성 / Label's for attribute
 * @property {boolean} [showErrorIcon=true] - 에러 아이콘 표시 / Show error icon
 * @property {boolean} [suppressBrowserValidation=true] - 브라우저 유효성 검사 UI 숨기기 / Hide browser validation UI
 * @property {React.ReactNode} children - 폼 입력 요소 / Form input element
 */
export interface FormControlProps {
  label?: string;
  description?: string;
  error?: string;
  required?: boolean;
  htmlFor?: string;
  showErrorIcon?: boolean;
  suppressBrowserValidation?: boolean;
  /** Opaque Web class bytes applied to the outer control wrapper. */
  className?: string;
  /** Remove only the outer wrapper layout defaults. */
  unstyled?: boolean;
  dot?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

/**
 * FormControl 컴포넌트 / FormControl component
 *
 * 폼 입력 요소를 감싸서 레이블, 설명, 에러 메시지를 표시합니다.
 * 브라우저 기본 유효성 검사 팝업 대신 커스텀 에러 메시지를 사용합니다.
 *
 * Wraps form input elements with label, description, and error messages.
 * Uses custom error messages instead of browser default validation popups.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <FormControl label="Email" required error={errors.email}>
 *   <Input type="email" />
 * </FormControl>
 *
 * @example
 * // 설명 포함 / With description
 * <FormControl
 *   label="Password"
 *   description="Must be at least 8 characters"
 *   error={errors.password}
 * >
 *   <Input type="password" />
 * </FormControl>
 */
function FormControl({
  label,
  description,
  error,
  required = false,
  htmlFor,
  showErrorIcon = true,
  suppressBrowserValidation = true,
  className,
  unstyled = false,
  dot: dotProp,
  style,
  children,
}: FormControlProps) {
  const hasError = !!error;
  const generatedId = React.useId();
  const elements = React.Children.toArray(children).filter(
    (child): child is React.ReactElement<Record<string, unknown>> =>
      React.isValidElement<Record<string, unknown>>(child) &&
      child.type !== React.Fragment,
  );
  // Only a single direct element can own an inferred field identity.
  // Groups/fragments retain consumer-owned labels and child IDs.
  const element = elements.length === 1 ? elements[0] : undefined;
  const singleChild =
    element &&
    (typeof element.type !== "string" ||
      ["input", "select", "textarea"].includes(element.type))
      ? element
      : undefined;
  const childId = singleChild?.props.id;
  const controlId =
    typeof childId === "string" && childId
      ? childId
      : htmlFor || `form-control-${generatedId}`;
  const errorId = `${htmlFor || generatedId}-error`;
  const descriptionId = `${generatedId}-description`;
  const messageId = hasError
    ? errorId
    : description
      ? descriptionId
      : undefined;

  // Preserve caller semantics; wrapper errors add, rather than replace, context.
  const enhancedChildren = React.Children.map(children, (child) => {
    if (
      React.isValidElement<Record<string, unknown>>(child) &&
      child.type !== React.Fragment
    ) {
      const describedBy = [
        ...(typeof child.props["aria-describedby"] === "string"
          ? child.props["aria-describedby"].split(/\s+/).filter(Boolean)
          : []),
        ...(messageId ? [messageId] : []),
      ];
      const childProps: Record<string, unknown> = {
        "aria-invalid": hasError ? true : child.props["aria-invalid"],
        "aria-describedby": describedBy.length
          ? [...new Set(describedBy)].join(" ")
          : undefined,
      };
      if (singleChild) childProps.id = controlId;

      // Suppress browser validation tooltip by handling onInvalid
      if (suppressBrowserValidation) {
        childProps.onInvalid = (e: React.FormEvent) => {
          e.preventDefault();
          // Call original onInvalid if exists
          const originalOnInvalid = (child.props as Record<string, unknown>)
            .onInvalid;
          if (typeof originalOnInvalid === "function") {
            originalOnInvalid(e);
          }
        };
      }

      return React.cloneElement(child, childProps);
    }
    return child;
  });

  return (
    <div
      className={joinWebClassNames(className)}
      style={mergeStyles(
        unstyled ? undefined : resolveDot("space-y-2"),
        resolveDot(dotProp),
        style,
      )}
    >
      {/* Label */}
      {label && (
        <label
          htmlFor={singleChild ? controlId : htmlFor}
          style={mergeStyles(
            resolveDot(
              "text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70",
            ),
            hasError ? resolveDot("text-destructive") : undefined,
          )}
        >
          {label}
          {required && (
            <span
              style={resolveDot("text-destructive ml-1")}
              aria-hidden="true"
            >
              *
            </span>
          )}
        </label>
      )}

      {/* Description */}
      {description && !hasError && (
        <p
          id={descriptionId}
          style={resolveDot("text-sm text-muted-foreground")}
        >
          {description}
        </p>
      )}

      {/* Input - with :invalid styling support */}
      <div
        style={resolveDot(
          "relative [&_input:invalid]:border-destructive/50 [&_select:invalid]:border-destructive/50 [&_textarea:invalid]:border-destructive/50",
        )}
      >
        {enhancedChildren}
      </div>

      {/* Error Message */}
      {hasError && (
        <div
          id={errorId}
          style={resolveDot("flex items-start gap-2 text-sm text-destructive")}
          role="alert"
          aria-live="polite"
        >
          {showErrorIcon && (
            <ErrorIcon style={resolveDot("w-4 h-4 mt-0.5 flex-shrink-0")} />
          )}
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}

/**
 * useFormValidation 훅 / useFormValidation hook
 *
 * 폼 유효성 검사를 위한 훅입니다.
 * 검증 결과만 관리하며 브라우저 유효성 검사 정책은 폼이 소유합니다.
 *
 * Hook for form validation.
 * Manages validation results; the form owns native validation policy.
 *
 * @example
 * const { errors, validate, clearError } = useFormValidation();
 *
 * const handleSubmit = (e) => {
 *   e.preventDefault();
 *   const isValid = validate({
 *     email: { value: email, required: true, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
 *     password: { value: password, required: true, minLength: 8 },
 *   });
 *   if (isValid) { ... }
 * };
 */
/**
 * Validation preset types for common field formats
 */
type ValidationPreset = "email" | "phone" | "url" | "alphanumeric" | "password";

/**
 * Preset validation patterns and error messages
 */
const VALIDATION_PRESETS: Record<
  ValidationPreset,
  { pattern: RegExp; message: string }
> = {
  email: {
    pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    message: "Invalid email format",
  },
  phone: {
    pattern: /^[\d\s\-+()]{10,}$/,
    message: "Invalid phone number format",
  },
  url: {
    pattern: /^https?:\/\/.+\..+/,
    message: "Invalid URL format (must start with http:// or https://)",
  },
  alphanumeric: {
    pattern: /^[a-zA-Z0-9]+$/,
    message: "Only letters and numbers are allowed",
  },
  password: {
    pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/,
    message:
      "Must contain at least 8 characters with uppercase, lowercase, and number",
  },
};

interface ValidationRule {
  value: string | number | boolean;
  type?: ValidationPreset;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: RegExp;
  custom?: (value: string | number | boolean) => string | undefined;
  messages?: {
    required?: string;
    type?: string;
    minLength?: string;
    maxLength?: string;
    min?: string;
    max?: string;
    pattern?: string;
  };
}

type ValidationRules = Record<string, ValidationRule>;
type ValidationErrors = Record<string, string>;

function useFormValidation(initialErrors: ValidationErrors = {}) {
  const [errors, setErrors] = React.useState<ValidationErrors>(initialErrors);

  const validate = React.useCallback((rules: ValidationRules): boolean => {
    const newErrors: ValidationErrors = {};

    for (const [field, rule] of Object.entries(rules)) {
      const {
        value,
        type,
        required,
        minLength,
        maxLength,
        min,
        max,
        pattern,
        custom,
        messages = {},
      } = rule;
      const stringValue = String(value);
      // False retains the existing unchecked-consent semantics; numeric zero
      // is a supplied value and must reach range/custom validation.
      const empty =
        value === false ||
        (typeof value === "number" && Number.isNaN(value)) ||
        stringValue.trim() === "";

      // Required check
      if (required && empty) {
        newErrors[field] = messages.required || "This field is required";
        continue;
      }

      // Skip other validations if empty and not required
      if (empty) continue;

      // Type preset check (email, phone, url, alphanumeric, password)
      if (type) {
        const preset = VALIDATION_PRESETS[type];
        if (preset && !preset.pattern.test(stringValue)) {
          newErrors[field] = messages.type || preset.message;
          continue;
        }
      }

      // MinLength check
      if (minLength !== undefined && stringValue.length < minLength) {
        newErrors[field] =
          messages.minLength || `Must be at least ${minLength} characters`;
        continue;
      }

      // MaxLength check
      if (maxLength !== undefined && stringValue.length > maxLength) {
        newErrors[field] =
          messages.maxLength || `Must be at most ${maxLength} characters`;
        continue;
      }

      // Min check (for numbers)
      if (min !== undefined && typeof value === "number" && value < min) {
        newErrors[field] = messages.min || `Must be at least ${min}`;
        continue;
      }

      // Max check (for numbers)
      if (max !== undefined && typeof value === "number" && value > max) {
        newErrors[field] = messages.max || `Must be at most ${max}`;
        continue;
      }

      // A custom pattern is an additional check after the type preset. A fresh
      // matcher makes global/sticky rules repeatable without mutating callers.
      if (
        pattern &&
        !new RegExp(pattern.source, pattern.flags).test(stringValue)
      ) {
        newErrors[field] = messages.pattern || "Invalid format";
        continue;
      }

      // Custom validation
      if (custom) {
        const customError = custom(value);
        if (customError) {
          newErrors[field] = customError;
        }
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, []);

  const clearError = React.useCallback((field: string) => {
    setErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }, []);

  const clearAllErrors = React.useCallback(() => {
    setErrors({});
  }, []);

  return { errors, validate, clearError, clearAllErrors, setErrors };
}

// Error icon component
function ErrorIcon({ style }: { style?: React.CSSProperties }) {
  return (
    <svg style={style} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  );
}

export { FormControl, useFormValidation, VALIDATION_PRESETS };
export type {
  ValidationRule,
  ValidationRules,
  ValidationErrors,
  ValidationPreset,
};
