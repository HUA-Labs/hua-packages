import { dotCSS } from "@hua-labs/dot/class";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DashboardEmptyState } from "../dashboard/EmptyState";

describe("EmptyState", () => {
  it("retains its generated Dot class alongside a caller class", () => {
    render(
      <DashboardEmptyState
        title="No projects"
        data-testid="empty-state"
        dot="md:pt-[61px]"
        className="consumer-empty-state"
      />,
    );

    const wrapper = screen.getByTestId("empty-state");
    const { className: generatedClass } = dotCSS(
      "text-center py-[3rem] md:pt-[61px]",
    );

    expect(wrapper).toHaveClass("consumer-empty-state", generatedClass);
    expect(wrapper.querySelector("style")).toHaveTextContent(
      `.${generatedClass}`,
    );
  });
});
