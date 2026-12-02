"use client";

import React, { useState, useMemo, useCallback } from "react";
import { dotVariants, dot as dotFn, parse } from "@hua-labs/dot";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { hasLayerRollback, useWebDotStyles } from "./DotStyleContext";
import { webRecipeStyle } from "./web-recipe-style";
import { callerClassName, joinWebClassNames } from "../lib/web-classname";

const s = (input: string) => dotFn(input) as React.CSSProperties;

export const avatarVariantStyles = dotVariants({
  base: "relative flex shrink-0 overflow-hidden rounded-full",
  variants: {
    size: {
      sm: "w-8 h-8 text-xs",
      md: "w-10 h-10 text-sm",
      lg: "w-12 h-12 text-base",
    },
    variant: {
      default: "",
      glass: "backdrop-blur-sm",
    },
  },
  defaultVariants: {
    size: "md",
    variant: "default",
  },
});

/** Glass variant ring effect — not expressible in dot utilities */
const GLASS_EXTRAS: React.CSSProperties = {
  boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.3)",
};

/**
 * Avatar 컴포넌트의 props / Avatar component props
 */
export interface AvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: "sm" | "md" | "lg";
  variant?: "default" | "glass";
  src?: string;
  alt?: string;
  fallbackText?: string;
  dot?: string;
  style?: React.CSSProperties;
}

export interface AvatarImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  dot?: string;
  style?: React.CSSProperties;
}

export interface AvatarFallbackProps extends React.HTMLAttributes<HTMLDivElement> {
  dot?: string;
  style?: React.CSSProperties;
}

/**
 * Avatar 컴포넌트 / Avatar component
 *
 * 사용자 프로필 이미지를 표시하는 컴포넌트입니다.
 *
 * @example
 * <Avatar src="/user.jpg" alt="사용자" />
 * <Avatar alt="홍길동">홍</Avatar>
 * <Avatar variant="glass" size="lg" src="/user.jpg" alt="사용자" />
 */
const Avatar = React.forwardRef<HTMLDivElement, AvatarProps>(
  (
    {
      dot: dotProp,
      size = "md",
      variant = "default",
      src,
      alt,
      fallbackText,
      style,
      children,
      ...props
    },
    ref,
  ) => {
    const [imageState, setImageState] = useState({ src, failed: false });
    // A failure belongs to this source selection, not the lifetime of Avatar.
    if (imageState.src !== src) setImageState({ src, failed: false });
    const handleImageError = useCallback(() => {
      setImageState((previous) =>
        previous.src === src && !previous.failed
          ? { ...previous, failed: true }
          : previous,
      );
    }, [src]);
    const handleImageRef = useCallback(
      (node: HTMLImageElement | null) => {
        // Cached/SSR image failure can precede hydration's error listener.
        if (node?.complete && node.naturalWidth === 0) handleImageError();
      },
      [handleImageError],
    );

    const getFallbackContent = () => {
      if (fallbackText) return fallbackText;
      if (children) return children;
      if (alt) return alt.charAt(0).toUpperCase();
      return "U";
    };

    const showImage = src && (imageState.src !== src || !imageState.failed);

    const computedStyle = useMemo(() => {
      const base = avatarVariantStyles({
        size,
        variant,
      }) as React.CSSProperties;
      return mergeStyles(
        base,
        variant === "glass" ? GLASS_EXTRAS : undefined,
        resolveDot(dotProp),
        style,
      );
    }, [size, variant, dotProp, style]);

    return (
      <div ref={ref} style={computedStyle} {...props}>
        {showImage ? (
          <AvatarImage
            ref={handleImageRef}
            src={src}
            alt={alt ?? "avatar"}
            onError={handleImageError}
          />
        ) : (
          <AvatarFallback>{getFallbackContent()}</AvatarFallback>
        )}
      </div>
    );
  },
);
Avatar.displayName = "Avatar";

function useAvatarPartStyle(
  part: string,
  base: React.CSSProperties,
  { dot, className, style }: Pick<AvatarProps, "dot" | "className" | "style">,
) {
  // Base-only calls keep the original inline cascade, including explicit clears.
  const conditional = useMemo(
    () => dot && parse(dot).some((token) => token.variants.length > 0),
    [dot],
  );
  const web = useWebDotStyles(
    conditional && !hasLayerRollback(style) ? dot : undefined,
    undefined,
    style,
    "style-map",
  );
  if (!web.hasDotRules) {
    return { className, style: mergeStyles(base, resolveDot(dot), style) };
  }
  // Native CSS orders shorthand and longhand rules; React owns only caller style.
  const preset = webRecipeStyle(part, base);
  return {
    className: joinWebClassNames(
      preset.id,
      web.className,
      callerClassName(className),
    ),
    style: mergeStyles(style),
    resources: (
      <>
        {preset.resource}
        {web.resources}
      </>
    ),
  };
}

const AvatarImage = React.forwardRef<HTMLImageElement, AvatarImageProps>(
  ({ dot, className, style, ...props }, ref) => {
    const web = useAvatarPartStyle(
      "avatar-image",
      {
        ...s("h-full w-full"),
        aspectRatio: "1",
        objectFit: "cover",
        objectPosition: "center",
      },
      { dot, className, style },
    );
    return (
      <>
        {web.resources}
        <img ref={ref} {...props} className={web.className} style={web.style} />
      </>
    );
  },
);
AvatarImage.displayName = "AvatarImage";

const AvatarFallback = React.forwardRef<HTMLDivElement, AvatarFallbackProps>(
  ({ dot, className, style, ...props }, ref) => {
    const web = useAvatarPartStyle(
      "avatar-fallback",
      {
        ...s(
          "flex h-full w-full items-center justify-center rounded-full font-semibold",
        ),
        backgroundColor: "var(--color-primary)",
        color: "var(--color-primary-foreground)",
      },
      { dot, className, style },
    );
    return (
      <>
        {web.resources}
        <div ref={ref} {...props} className={web.className} style={web.style} />
      </>
    );
  },
);
AvatarFallback.displayName = "AvatarFallback";

export { Avatar, AvatarImage, AvatarFallback };
