import React from "react";
import { it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ErrorState } from "../ErrorState";
it("keeps the heading, navigation and root attributes under app control", () => {
  render(
    <ErrorState
      code={404}
      title="찾을 수 없습니다"
      headingAs="h1"
      className="custom"
      aria-label="Missing"
      actions={<a href="/">홈</a>}
    />,
  );
  expect(screen.getByRole("region", { name: "Missing" })).toHaveClass("custom");
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "찾을 수 없습니다",
  );
  expect(screen.getByRole("link")).toHaveAttribute("href", "/");
  expect(screen.getByText("404")).toBeInTheDocument();
});
it("does not reserve a missing visual or retry automatically", () => {
  const retry = vi.fn();
  const props = {
    title: "Unavailable",
    code: 503,
    description: "Try again",
    actions: <button onClick={retry}>Retry</button>,
  } as const;
  const { container, rerender } = render(
    <ErrorState
      {...props}
      layout="split"
      visual={<img src="/offline.svg" alt="Offline" />}
    />,
  );
  expect(screen.getByRole("img")).toHaveAccessibleName("Offline");
  expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
    "Unavailable",
  );
  expect(retry).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button"));
  expect(retry).toHaveBeenCalledTimes(1);
  rerender(<ErrorState {...props} layout="split" />);
  expect(container.querySelector(".hua-error-state__body--split")).toBeNull();
  expect(screen.queryByRole("img")).toBeNull();
});
