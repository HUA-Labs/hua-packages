"use client";

import React, { useState } from "react";
import { Box as PrimitiveBox } from "../components/Box";
import { Text as PrimitiveText } from "../components/Text";
import { Pagination as PrimitivePagination } from "../components/Pagination";
import {
  Tabs as PrimitiveTabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "../components/Tabs";
import { useInlineWebDotStyle } from "../components/useInlineWebDotStyle";
import { resolveDot } from "../hooks/useDotMap";
import {
  alignDot,
  buildCustomStyle,
  buildDot,
  buildTypoStyle,
  justifyDot,
  textAlignDot,
  type TextAlign,
  type TypographyStyleProps,
} from "./host-style";

export { Button } from "../components/Button";

export const Box: React.FC<{
  justify?: "start" | "center" | "end" | "between";
  align?: "start" | "center" | "end" | "stretch";
  backgroundColor?: string;
  padding?: string | number;
  margin?: string | number;
  borderRadius?: string | number;
  border?: string;
  dot?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({
  children,
  justify,
  align,
  style,
  backgroundColor,
  padding,
  margin,
  borderRadius,
  border,
  dot: dotProp,
  ...rest
}) => (
  <PrimitiveBox
    dot={buildDot(
      (justify || align) && "flex",
      justify && justifyDot[justify],
      align && alignDot[align],
      dotProp,
    )}
    style={buildCustomStyle(style, {
      backgroundColor,
      padding,
      margin,
      borderRadius,
      border,
    })}
    {...rest}
  >
    {children}
  </PrimitiveBox>
);

export const Section: React.FC<{
  dot?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({ children, dot: dotProp, ...rest }) => (
  <PrimitiveBox as="section" dot={buildDot("py-10", dotProp)} {...rest}>
    {children}
  </PrimitiveBox>
);

const variantDotMap: Record<string, string> = {
  body: "text-foreground",
  muted: "text-muted-foreground text-sm",
  lead: "text-xl text-muted-foreground",
};

export const Text: React.FC<
  {
    variant?: "body" | "muted" | "lead";
    align?: TextAlign;
    dot?: string;
    style?: React.CSSProperties;
    children?: React.ReactNode;
  } & TypographyStyleProps
> = ({
  children,
  variant = "body",
  align = "center",
  style,
  fontSize,
  lineHeight,
  fontWeight,
  letterSpacing,
  dot: dotProp,
  ...rest
}) => (
  <PrimitiveText
    as="p"
    dot={buildDot(variantDotMap[variant], textAlignDot[align], dotProp)}
    style={buildTypoStyle(style, {
      fontSize,
      lineHeight,
      fontWeight,
      letterSpacing,
    })}
    {...rest}
  >
    {children}
  </PrimitiveText>
);

export type HeadingProps = {
  align?: TextAlign;
  dot?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
} & TypographyStyleProps;

export const H1: React.FC<HeadingProps> = ({
  children,
  align = "center",
  style,
  fontSize,
  lineHeight,
  fontWeight,
  letterSpacing,
  dot: dotProp,
  ...rest
}) => (
  <PrimitiveText
    as="h1"
    dot={buildDot("text-4xl font-bold", textAlignDot[align], dotProp)}
    style={buildTypoStyle(style, {
      fontSize,
      lineHeight,
      fontWeight,
      letterSpacing,
    })}
    {...rest}
  >
    {children}
  </PrimitiveText>
);

// Badge binds only these string fallbacks (plus numeric opacity) to variables.

export const H2: React.FC<HeadingProps> = ({
  children,
  align = "center",
  style,
  fontSize,
  lineHeight,
  fontWeight,
  letterSpacing,
  dot: dotProp,
  ...rest
}) => (
  <PrimitiveText
    as="h2"
    dot={buildDot("text-3xl font-bold", textAlignDot[align], dotProp)}
    style={buildTypoStyle(style, {
      fontSize,
      lineHeight,
      fontWeight,
      letterSpacing,
    })}
    {...rest}
  >
    {children}
  </PrimitiveText>
);

export const Link: React.FC<
  React.AnchorHTMLAttributes<HTMLAnchorElement> & { dot?: string }
> = ({ children, href = "#", dot, className, style, ...rest }) => {
  const isExternal = href.startsWith("http://") || href.startsWith("https://");
  const { resources, ...host } = useInlineWebDotStyle(
    resolveDot("text-primary"),
    typeof dot === "string" ? dot : undefined,
    className,
    style,
  );
  return (
    <>
      {resources}
      <a
        href={href}
        {...host}
        {...(isExternal
          ? { target: "_blank", rel: "noopener noreferrer" }
          : {})}
        {...rest}
      >
        {children}
      </a>
    </>
  );
};

export const Image: React.FC<
  React.ImgHTMLAttributes<HTMLImageElement> & { dot?: string }
> = ({ alt = "", dot: dotProp, className, style, ...rest }) => {
  const { resources, ...host } = useInlineWebDotStyle(
    { maxWidth: "100%", height: "auto" },
    dotProp,
    className,
    style,
  );
  return (
    <>
      {resources}
      <img alt={alt} {...host} {...rest} />
    </>
  );
};

/**
 * SDUI용 간단한 Tabs - 데이터 기반
 */
interface SimpleTabItem {
  label: string;
  content: string;
  value?: string;
}

export const Tabs: React.FC<{
  dot?: unknown;
  tabs?: SimpleTabItem[];
  defaultValue?: string;
  variant?: "default" | "pills" | "underline" | "cards";
}> = ({ dot, tabs = [], defaultValue, variant = "default" }) => {
  const firstValue = tabs[0]?.value || "tab-0";

  return (
    <PrimitiveTabs
      dot={typeof dot === "string" ? dot : undefined}
      defaultValue={defaultValue || firstValue}
      variant={variant}
    >
      <TabsList>
        {tabs.map((tab, index) => {
          const value = tab.value || `tab-${index}`;
          return (
            <TabsTrigger key={value} value={value}>
              {tab.label}
            </TabsTrigger>
          );
        })}
      </TabsList>
      {tabs.map((tab, index) => {
        const value = tab.value || `tab-${index}`;
        return (
          <TabsContent key={value} value={value}>
            {tab.content}
          </TabsContent>
        );
      })}
    </PrimitiveTabs>
  );
};

export const Pagination: React.FC<{
  totalPages?: number;
  variant?: "default" | "outlined" | "minimal";
  size?: "sm" | "md" | "lg";
  shape?: "square" | "circle";
  dot?: string;
  [key: string]: unknown;
}> = ({
  totalPages = 10,
  variant = "default",
  size = "md",
  shape = "square",
  dot: dotProp,
  ...rest
}) => {
  const [currentPage, setCurrentPage] = useState(1);
  return (
    <PrimitivePagination
      currentPage={currentPage}
      totalPages={totalPages}
      onPageChange={setCurrentPage}
      variant={variant}
      size={size}
      shape={shape}
      dot={dotProp}
      {...(rest as React.HTMLAttributes<HTMLDivElement>)}
    />
  );
};
