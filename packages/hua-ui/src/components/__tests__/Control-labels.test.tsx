import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Alert } from "../Alert";
import { Pagination } from "../Pagination";
import { Carousel } from "../advanced/Carousel";

afterEach(cleanup);

it("updates labels in place and keeps explicit overrides and wrapper names", () => {
  const view = (locale?: string) => (
    <>
      <Alert
        closable
        onClose={() => {}}
        locale={locale}
        labels={{ close: "Dismiss" }}
      >
        Saved
      </Alert>
      <Pagination
        currentPage={2}
        totalPages={3}
        onPageChange={() => {}}
        locale={locale}
        labels={{ page: (n) => "P" + n }}
      />
      <Carousel
        aria-label="Gallery"
        locale={locale}
        labels={{ slide: (n) => "Image " + n }}
      >
        <div>A</div>
        <div>B</div>
      </Carousel>
    </>
  );
  const { rerender } = render(view());
  for (const [locale, prev, next] of [
    [undefined, "이전 페이지로 이동", "다음 슬라이드"],
    ["en-GB", "Go to previous page", "Next slide"],
    ["ko", "이전 페이지로 이동", "다음 슬라이드"],
  ] as const) {
    rerender(view(locale));
    for (const name of [prev, next, "Dismiss", "P2", "Image 1"])
      expect(screen.getByRole("button", { name })).toBeTruthy();
    expect(screen.getByLabelText("Gallery")).toBeTruthy();
  }
});
