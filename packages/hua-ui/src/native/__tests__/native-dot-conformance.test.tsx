import { updates } from "../../../test/style-updates.mjs";
import { boxTextCases, sampleText } from "../../../test/box-text-contract.mjs";
import { pressableCases, validate } from "../../../test/pressable-contract.mjs";
import React from "react";
import { act, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dotNativeMock = vi.hoisted(() => ({
  dot: vi.fn(),
  dotMap: vi.fn(),
  dotText: vi.fn(),
}));

vi.mock("@hua-labs/dot/native", () => dotNativeMock);

import { StyleSheet } from "react-native";
import { nativeMock } from "../../../test/react-native.mock";
import { Box, Pressable, Text, mergeStyles } from "../index";

describe("native dot conformance", () => {
  beforeEach(() => {
    nativeMock.reset();
    dotNativeMock.dot.mockReset();
    dotNativeMock.dotMap.mockReset();
    dotNativeMock.dot.mockReturnValue({});
    dotNativeMock.dotText.mockReset();
    dotNativeMock.dotText.mockImplementation((input: string) => {
      const { numberOfLines, ...style } = dotNativeMock.dot(input);
      return { style, numberOfLines };
    });
    dotNativeMock.dotMap.mockReturnValue({
      base: { opacity: 1 },
      active: { opacity: 0.5 },
      hover: { backgroundColor: "blue" },
      focus: { borderWidth: 2 },
      disabled: { opacity: 0.25 },
    });
  });

  it("preserves nested and falsy React Native style sources", () => {
    const dotStyle = { padding: 4 };
    const consumerStyle = [false, { padding: 8 }, null, { color: "red" }];

    const merged = mergeStyles(dotStyle, consumerStyle);

    expect(merged).toEqual([dotStyle, consumerStyle]);
    expect(StyleSheet.flatten(merged)).toEqual({ padding: 8, color: "red" });
  });

  it("preserves registered React Native style sources", () => {
    const registered = StyleSheet.create({ consumer: { padding: 8 } }).consumer;

    const merged = mergeStyles({ padding: 4 }, registered);

    expect(StyleSheet.flatten(merged)).toEqual({ padding: 8 });
  });

  it("composes Box and Text styles after dot styles and forwards refs", () => {
    dotNativeMock.dot.mockReturnValue({ padding: 4 });
    const boxRef = React.createRef<HTMLElement>();
    const textRef = React.createRef<HTMLElement>();

    render(
      <>
        <Box
          ref={boxRef as never}
          dot="p-1"
          style={[false, { padding: 8 }]}
          accessibilityLabel="box"
        />
        <Text
          ref={textRef as never}
          dot="p-1"
          style={[null, { padding: 12 }]}
          accessibilityLabel="text"
        />
      </>,
    );

    expect(StyleSheet.flatten(nativeMock.viewProps?.style)).toMatchObject({
      padding: 8,
    });
    expect(StyleSheet.flatten(nativeMock.textProps?.style)).toMatchObject({
      padding: 12,
    });
    expect(nativeMock.viewProps?.accessibilityLabel).toBe("box");
    expect(nativeMock.textProps?.accessibilityLabel).toBe("text");
    expect(boxRef.current).toBeInstanceOf(HTMLElement);
    expect(textRef.current).toBeInstanceOf(HTMLElement);
  });

  it("extracts dot numberOfLines while preserving explicit prop precedence", () => {
    dotNativeMock.dot.mockReturnValue({ color: "red", numberOfLines: 3 });
    const { rerender } = render(<Text dot="line-clamp-3" />);

    expect(nativeMock.textProps?.numberOfLines).toBe(3);
    expect(StyleSheet.flatten(nativeMock.textProps?.style)).toEqual({
      color: "red",
    });

    rerender(<Text dot="line-clamp-3" numberOfLines={2} />);
    expect(nativeMock.textProps?.numberOfLines).toBe(2);
  });

  it("delivers tabular figures to native Text with caller style precedence", async () => {
    const actual = await vi.importActual<typeof import("@hua-labs/dot/native")>(
      "@hua-labs/dot/native",
    );
    dotNativeMock.dot.mockImplementation(actual.dot);
    dotNativeMock.dotText.mockImplementation(actual.dotText);
    const { rerender } = render(
      <>
        <Text dot="tabular-nums">111</Text>
        <Box dot="tabular-nums" />
      </>,
    );

    expect(StyleSheet.flatten(nativeMock.textProps?.style)).toEqual({
      fontVariant: ["tabular-nums"],
    });
    expect(StyleSheet.flatten(nativeMock.viewProps?.style)).toEqual({});

    rerender(
      <Text dot="tabular-nums" style={{ fontVariant: ["proportional-nums"] }}>
        111
      </Text>,
    );
    expect(StyleSheet.flatten(nativeMock.textProps?.style)).toEqual({
      fontVariant: ["proportional-nums"],
    });
  });

  it("delivers truncate to native Text while Box stays style-only", async () => {
    const actual = await vi.importActual<typeof import("@hua-labs/dot/native")>(
      "@hua-labs/dot/native",
    );
    dotNativeMock.dot.mockImplementation(actual.dot);
    dotNativeMock.dotText.mockImplementation(actual.dotText);
    const announcement = "A long announcement title that needs ellipsis.";
    const { rerender } = render(
      <>
        <Text dot="text-sm truncate">{announcement}</Text>
        <Box dot="truncate" />
      </>,
    );

    expect(nativeMock.textProps).toMatchObject({
      children: announcement,
      numberOfLines: 1,
      ellipsizeMode: "tail",
    });
    expect(StyleSheet.flatten(nativeMock.textProps?.style)).toEqual({
      fontSize: 14,
      overflow: "hidden",
    });
    expect(nativeMock.viewProps).not.toHaveProperty("numberOfLines");
    expect(nativeMock.viewProps).not.toHaveProperty("ellipsizeMode");
    expect(StyleSheet.flatten(nativeMock.viewProps?.style)).toEqual({
      overflow: "hidden",
    });

    rerender(<Text dot="truncate" numberOfLines={0} ellipsizeMode="clip" />);
    expect(nativeMock.textProps).toMatchObject({
      numberOfLines: 0,
      ellipsizeMode: "clip",
    });

    rerender(<Text dot="truncate line-clamp-2" />);
    expect(nativeMock.textProps?.numberOfLines).toBe(2);

    rerender(<Text dot="truncate whitespace-normal" />);
    expect(nativeMock.textProps?.numberOfLines).toBeUndefined();
  });

  it("composes consumer press handlers without replacing dot active state", () => {
    const onPressIn = vi.fn();

    render(
      <Pressable dot="active:opacity-50" onPressIn={onPressIn}>
        Press
      </Pressable>,
    );

    act(() => {
      const handler = nativeMock.pressableProps?.onPressIn as
        | ((event: { nativeEvent: Record<string, never> }) => void)
        | undefined;
      handler?.({ nativeEvent: {} });
    });

    expect(onPressIn).toHaveBeenCalledTimes(1);
    expect(StyleSheet.flatten(nativeMock.pressableProps?.style)).toMatchObject({
      opacity: 0.5,
    });
  });

  it("preserves the standard Pressable style callback contract", () => {
    const consumerStyle = vi.fn(() => ({ opacity: 0.75 }));

    render(<Pressable dot="opacity-100" style={consumerStyle} />);

    expect(nativeMock.pressableProps?.style).toBeTypeOf("function");
    const style = (
      nativeMock.pressableProps?.style as
        | ((state: { pressed: boolean }) => unknown)
        | undefined
    )?.({ pressed: true });
    expect(consumerStyle).toHaveBeenCalledWith({ pressed: true });
    expect(StyleSheet.flatten(style)).toMatchObject({ opacity: 0.75 });
  });

  it("composes hover, focus, and press callbacks with dot state", () => {
    const callbacks = {
      onHoverIn: vi.fn(),
      onHoverOut: vi.fn(),
      onFocus: vi.fn(),
      onBlur: vi.fn(),
      onPressIn: vi.fn(),
      onPressOut: vi.fn(),
    };
    const event = { nativeEvent: {} };

    render(<Pressable dot="interactive" {...callbacks} />);

    for (const [name, expected] of [
      ["onHoverIn", { backgroundColor: "blue" }],
      ["onFocus", { borderWidth: 2 }],
      ["onPressIn", { opacity: 0.5 }],
    ] as const) {
      act(() => {
        (
          nativeMock.pressableProps?.[name] as
            | ((value: typeof event) => void)
            | undefined
        )?.(event);
      });
      expect(callbacks[name]).toHaveBeenCalledWith(event);
      expect(
        StyleSheet.flatten(nativeMock.pressableProps?.style),
      ).toMatchObject(expected);
    }

    for (const name of ["onHoverOut", "onBlur", "onPressOut"] as const) {
      act(() => {
        (
          nativeMock.pressableProps?.[name] as
            | ((value: typeof event) => void)
            | undefined
        )?.(event);
      });
      expect(callbacks[name]).toHaveBeenCalledWith(event);
    }
  });

  it("merges disabled accessibility state and forwards the native ref", () => {
    const ref = React.createRef<HTMLElement>();

    render(
      <Pressable
        ref={ref as never}
        dot="disabled:opacity-25"
        disabled
        accessibilityState={{ selected: true }}
      />,
    );

    expect(StyleSheet.flatten(nativeMock.pressableProps?.style)).toMatchObject({
      opacity: 0.25,
    });
    expect(nativeMock.pressableProps?.accessibilityState).toEqual({
      selected: true,
      disabled: true,
    });
    expect(ref.current).toBeInstanceOf(HTMLElement);
  });

  it("clears interactive dot state while disabled", () => {
    const { rerender } = render(<Pressable dot="interactive" />);

    act(() => {
      (nativeMock.pressableProps?.onPressIn as (() => void) | undefined)?.();
    });
    expect(StyleSheet.flatten(nativeMock.pressableProps?.style)).toMatchObject({
      opacity: 0.5,
    });

    rerender(<Pressable dot="interactive" disabled />);
    expect(StyleSheet.flatten(nativeMock.pressableProps?.style)).toMatchObject({
      opacity: 0.25,
    });

    act(() => {
      (nativeMock.pressableProps?.onHoverIn as (() => void) | undefined)?.();
      (nativeMock.pressableProps?.onFocus as (() => void) | undefined)?.();
      (nativeMock.pressableProps?.onPressIn as (() => void) | undefined)?.();
    });

    rerender(<Pressable dot="interactive" />);
    expect(StyleSheet.flatten(nativeMock.pressableProps?.style)).toEqual({
      opacity: 1,
    });
  });
  it("rejects unsupported Pressable actions and unchecked expectations", () => {
    const sample = pressableCases[0];
    const step = sample.steps[0];
    for (const invalid of [
      { ...step, action: "unknown" },
      { ...step, expect: { ...step.expect, extra: true } },
    ]) {
      expect(() =>
        validate({ version: 1, cases: [{ ...sample, steps: [invalid] }] }),
      ).toThrow();
    }
  });
  for (const { id, input, steps } of pressableCases) {
    it(id + " adapter state and forwarded events", () => {
      const activate = vi.fn();
      let disabled = input.disabled;
      const view = () => (
        <Pressable
          dot="active:opacity-50 disabled:opacity-25"
          disabled={disabled}
          accessibilityState={{ disabled: false }}
          onPress={activate}
        />
      );
      const { rerender } = render(view());
      function send(name: string) {
        const handler = nativeMock.pressableProps?.[name];
        if (typeof handler !== "function") throw Error(name);
        act(() => {
          handler();
        });
      }
      for (const { action, expect: snapshot } of steps) {
        switch (action) {
          case "press":
            send("onPressIn");
            break;
          case "release":
            // Native responder owns suppression. No release callback is guaranteed after disable.
            if (!disabled) {
              send("onPressOut");
              send("onPress");
            }
            break;
          case "cancel":
            send("onPressOut");
            break;
          case "disable":
          case "enable":
            disabled = action === "disable";
            rerender(view());
            break;
          default:
            throw Error(action);
        }
        const props = nativeMock.pressableProps;
        const opacity = StyleSheet.flatten(props?.style)?.opacity;
        expect([1, 0.5, 0.25]).toContain(opacity);
        expect(
          {
            pressed: opacity === 0.5,
            disabled: props?.disabled,
            accessibleDisabled: (
              props?.accessibilityState as { disabled: boolean }
            ).disabled,
            activations: activate.mock.calls.length,
          },
          action,
        ).toEqual(snapshot);
      }
    });
  }
  it.skip(
    "device only: responder suppression, touch cancellation and assistive technology",
  );

  for (const { id, component, input, expect: expected } of boxTextCases) {
    it(id + " resolves real native Dot tokens into host props", async () => {
      const actual = await vi.importActual<
        typeof import("@hua-labs/dot/native")
      >("@hua-labs/dot/native");
      dotNativeMock.dot.mockImplementation(actual.dot);
      dotNativeMock.dotText.mockImplementation(actual.dotText);
      const { dot, style, rn } = input;
      if (component === "Box") {
        render(<Box dot={dot} style={style} />);
        expect(StyleSheet.flatten(nativeMock.viewProps?.style)).toEqual(
          expected.rn,
        );
      } else {
        render(
          <Text
            dot={dot}
            style={style}
            numberOfLines={input.lines ?? rn?.lines}
            ellipsizeMode={rn?.ellipsis}
          >
            {sampleText}
          </Text>,
        );
        const host = nativeMock.textProps;
        expect(host?.children).toBe(sampleText);
        expect({
          opacity: StyleSheet.flatten(host?.style).opacity,
          lines: host?.numberOfLines,
          ellipsis: host?.ellipsizeMode ?? null,
        }).toEqual(expected.rn);
      }
    });
  }

  for (const { component, id, steps } of updates) {
    it(
      component + " " + id + " restores Dot and removes stale styles",
      async () => {
        const actual = await vi.importActual<
          typeof import("@hua-labs/dot/native")
        >("@hua-labs/dot/native");
        dotNativeMock.dot.mockImplementation(actual.dot);
        dotNativeMock.dotText.mockImplementation(actual.dotText);
        dotNativeMock.dotMap.mockImplementation(actual.dotMap);
        const Target = { Box, Text, Pressable }[
          component as "Box" | "Text" | "Pressable"
        ];
        const { container, rerender } = render(<Target>Sample</Target>);
        const host = container.firstElementChild;
        expect(host).toBeTruthy();
        for (const { input, expect: expected } of steps) {
          rerender(<Target {...input}>Sample</Target>);
          expect(container.firstElementChild).toBe(host);
          const props =
            component === "Box"
              ? nativeMock.viewProps
              : component === "Text"
                ? nativeMock.textProps
                : nativeMock.pressableProps;
          const style = StyleSheet.flatten(props?.style);
          expect({
            opacity: style.opacity ?? null,
            marginLeft: style.marginLeft ?? null,
          }).toEqual({
            opacity: expected.opacity,
            marginLeft: expected.marginLeft.rn,
          });
        }
      },
    );
  }
});
