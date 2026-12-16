import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Box } from "../Box";
import { Button } from "../Button";
import { Card } from "../Card";
import { Input } from "../Input";
import { Pressable } from "../Pressable";
import { Stack } from "../Stack";
import { Text } from "../Text";

describe("core dot conformance", () => {
  it("locks Box and Text dot/style order with ref and aria passthrough", () => {
    const boxRef = createRef<HTMLElement>();
    const textRef = createRef<HTMLElement>();

    render(
      <>
        <Box
          ref={boxRef}
          as="section"
          aria-label="Box panel"
          classDot="hover:opacity-100"
          data-testid="box"
          dot="p-4 opacity-50"
          style={{ padding: "32px" }}
        >
          Box
        </Box>
        <Text
          ref={textRef}
          as="h1"
          data-testid="text"
          dot="leading-10 text-lg"
          style={{ lineHeight: "2" }}
        >
          Title
        </Text>
      </>,
    );

    const box = screen.getByTestId("box");
    expect(box.tagName).toBe("SECTION");
    expect(box).toHaveAttribute("aria-label", "Box panel");
    expect(box).toHaveStyle({ opacity: "0.5", padding: "32px" });
    expect(box.className).not.toBe("");
    expect(boxRef.current).toBe(box);

    const text = screen.getByTestId("text");
    expect(text.tagName).toBe("H1");
    expect(text).toHaveStyle({ fontSize: "18px", lineHeight: "2" });
    expect(textRef.current).toBe(text);
  });

  it("locks Pressable dot/style order, classDot output, and asChild merge", () => {
    render(
      <>
        <Pressable
          aria-label="Press"
          classDot="hover:opacity-100"
          dot="opacity-50 px-2"
          style={{ opacity: 0.75 }}
        >
          Press
        </Pressable>
        <Pressable asChild dot="px-4" style={{ paddingLeft: "24px" }}>
          <a href="/docs">Docs</a>
        </Pressable>
      </>,
    );

    const button = screen.getByRole("button", { name: "Press" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveStyle({
      display: "inline-flex",
      opacity: "0.75",
      paddingLeft: "8px",
    });
    expect(button.className).not.toBe("");

    const link = screen.getByRole("link", { name: "Docs" });
    expect(link).toHaveAttribute("href", "/docs");
    expect(link).toHaveStyle({ paddingLeft: "24px" });
  });

  it("locks Button base dot/style order and state override exceptions", () => {
    render(
      <>
        <Button
          classDot="hover:opacity-100"
          dot="bg-blue-500 opacity-50 px-2"
          style={{ backgroundColor: "rgb(1, 2, 3)", opacity: 0.25 }}
          variant="destructive"
          hover="scale"
        >
          Action
        </Button>
        <Button disabled dot="opacity-100" style={{ opacity: 1 }}>
          Disabled
        </Button>
        <Button href="/docs" dot="px-2" style={{ paddingLeft: "12px" }}>
          Link
        </Button>
      </>,
    );

    const action = screen.getByRole("button", { name: "Action" });
    expect(action).toHaveStyle({
      backgroundColor: "rgb(1, 2, 3)",
      opacity: "0.25",
      paddingLeft: "8px",
    });
    expect(action.className).not.toBe("");

    fireEvent.mouseEnter(action);
    expect(action).toHaveStyle({
      opacity: "0.25",
      transform: "scale(1.015)",
    });
    fireEvent.mouseDown(action);
    expect(action).toHaveStyle({ transform: "scale(0.985)" });

    const disabled = screen.getByRole("button", { name: "Disabled" });
    expect(disabled).toBeDisabled();
    expect(disabled).toHaveStyle({ opacity: "0.5", pointerEvents: "none" });

    const link = screen.getByRole("link", { name: "Link" });
    expect(link).toHaveAttribute("href", "/docs");
    expect(link).toHaveStyle({ paddingLeft: "12px" });
  });

  it("locks Card, Stack, and Input dot/style order through stateful surfaces", () => {
    render(
      <>
        <Card
          data-testid="card"
          classDot="hover:opacity-100"
          dot="opacity-50 p-4 rounded-none"
          hoverable
          padding="lg"
          style={{ padding: "40px" }}
        >
          Card
        </Card>
        <Stack
          data-testid="stack"
          dot="gap-2 w-full"
          spacing="lg"
          style={{ gap: "3rem" }}
        >
          <span>Item</span>
        </Stack>
        <Input
          aria-label="Name"
          dot="border-0 opacity-50"
          error
          style={{ borderWidth: "4px" }}
          type="text"
        />
      </>,
    );

    const card = screen.getByTestId("card");
    expect(card).toHaveStyle({
      borderRadius: "0px",
      opacity: "0.5",
      padding: "40px",
    });
    expect(card.className).not.toBe("");
    fireEvent.mouseEnter(card);
    expect(card).toHaveStyle({ opacity: "0.5", padding: "40px" });

    const stack = screen.getByTestId("stack");
    expect(stack).toHaveStyle({
      display: "flex",
      flexDirection: "column",
      gap: "3rem",
      width: "100%",
    });

    const input = screen.getByRole("textbox", { name: "Name" });
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveStyle({
      borderWidth: "4px",
      opacity: "0.5",
      width: "100%",
    });
    fireEvent.focus(input);
    expect(input).toHaveStyle({ borderWidth: "4px", opacity: "0.5" });
  });
});
