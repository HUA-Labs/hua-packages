import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { ThemeProvider, useTheme } from "../ThemeProvider";

// Helper component to consume theme context
function ThemeConsumer() {
  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();
  return (
    <div>
      <span data-testid="theme">{theme}</span>
      <span data-testid="resolved">{resolvedTheme}</span>
      <button onClick={() => setTheme("dark")}>Set Dark</button>
      <button onClick={() => setTheme("light")}>Set Light</button>
      <button onClick={() => setTheme("system")}>Set System</button>
      <button onClick={toggleTheme}>Toggle</button>
    </div>
  );
}

describe("ThemeProvider", () => {
  afterEach(() => vi.restoreAllMocks());
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove(
      "light",
      "dark",
      "transition-colors",
      "duration-300",
    );
  });

  it("should render children", () => {
    render(
      <ThemeProvider>
        <div>App Content</div>
      </ThemeProvider>,
    );
    expect(screen.getByText("App Content")).toBeInTheDocument();
  });

  it("ignores invalid stored values rather than adding them to root classes", () => {
    localStorage.setItem("hua-ui-theme", "not a theme");
    render(
      <ThemeProvider defaultTheme="dark">
        <ThemeConsumer />
      </ThemeProvider>,
    );
    expect(screen.getByTestId("resolved")).toHaveTextContent("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(localStorage.getItem("hua-ui-theme")).toBe("not a theme");
  });

  it("continues explicit selection and toggle when storage reads and writes throw", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Denied", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Full", "QuotaExceededError");
    });
    render(
      <ThemeProvider>
        <ThemeConsumer />
      </ThemeProvider>,
    );
    fireEvent.click(screen.getByText("Set Dark"));
    expect(screen.getByTestId("resolved")).toHaveTextContent("dark");
    fireEvent.click(screen.getByText("Toggle"));
    expect(screen.getByTestId("resolved")).toHaveTextContent("light");
  });

  it("resolves system to light when system support is disabled", () => {
    render(
      <ThemeProvider defaultTheme="system" enableSystem={false}>
        <ThemeConsumer />
      </ThemeProvider>,
    );
    expect(screen.getByTestId("theme")).toHaveTextContent("system");
    expect(screen.getByTestId("resolved")).toHaveTextContent("light");
    expect(document.documentElement.classList.contains("light")).toBe(true);
    expect(document.documentElement.classList.contains("system")).toBe(false);
  });

  it("never publishes an explicit preference paired with the previous resolved value", () => {
    const frames: Array<{ theme: string; resolvedTheme: string }> = [];
    function Observer() {
      const { theme, resolvedTheme, setTheme } = useTheme();
      frames.push({ theme, resolvedTheme });
      return <button onClick={() => setTheme("light")}>Select light</button>;
    }
    render(
      <ThemeProvider defaultTheme="dark">
        <Observer />
      </ThemeProvider>,
    );
    fireEvent.click(screen.getByText("Select light"));
    expect(frames.some((frame) => frame.theme === "light")).toBe(true);
    expect(frames.every((frame) => frame.theme === frame.resolvedTheme)).toBe(
      true,
    );
  });

  it("removes only provider-added transition classes when disabled or unmounted", () => {
    document.documentElement.classList.add("transition-colors");
    const { rerender, unmount } = render(
      <ThemeProvider>
        <ThemeConsumer />
      </ThemeProvider>,
    );
    expect(document.documentElement.classList.contains("duration-300")).toBe(
      true,
    );
    rerender(
      <ThemeProvider enableTransition={false}>
        <ThemeConsumer />
      </ThemeProvider>,
    );
    expect(document.documentElement.classList.contains("duration-300")).toBe(
      false,
    );
    expect(
      document.documentElement.classList.contains("transition-colors"),
    ).toBe(true);
    rerender(
      <ThemeProvider>
        <ThemeConsumer />
      </ThemeProvider>,
    );
    unmount();
    expect(document.documentElement.classList.contains("duration-300")).toBe(
      false,
    );
    expect(
      document.documentElement.classList.contains("transition-colors"),
    ).toBe(true);
  });

  it("cleans up the exact media listener on selection change and unmount", () => {
    const add = vi.fn();
    const remove = vi.fn();
    let matches = true;
    vi.spyOn(window, "matchMedia").mockImplementation(() => ({
      matches,
      media: "(prefers-color-scheme: dark)",
      onchange: null,
      addEventListener: add,
      removeEventListener: remove,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    const { unmount } = render(
      <ThemeProvider defaultTheme="system">
        <ThemeConsumer />
      </ThemeProvider>,
    );
    expect(screen.getByTestId("resolved")).toHaveTextContent("dark");
    fireEvent.click(screen.getByText("Set Light"));
    expect(remove).toHaveBeenCalledWith("change", add.mock.calls[0][1]);
    matches = false;
    fireEvent.click(screen.getByText("Set System"));
    expect(screen.getByTestId("resolved")).toHaveTextContent("light");
    unmount();
    expect(remove).toHaveBeenCalledWith("change", add.mock.calls[1][1]);
  });

  it("server-renders the explicit dark default without storage or media access", () => {
    const storage = vi.spyOn(Storage.prototype, "getItem");
    const media = vi.spyOn(window, "matchMedia");
    // The shared test setup supplies a vi.fn; isolate this SSR observation
    // from media calls made by preceding mounted consumers.
    storage.mockClear();
    media.mockClear();
    expect(
      renderToString(
        <ThemeProvider defaultTheme="dark">
          <ThemeConsumer />
        </ThemeProvider>,
      ),
    ).toContain('data-testid="resolved">dark');
    expect(storage).not.toHaveBeenCalled();
    expect(media).not.toHaveBeenCalled();
  });

  it("should provide default theme", () => {
    render(
      <ThemeProvider defaultTheme="light">
        <ThemeConsumer />
      </ThemeProvider>,
    );
    expect(screen.getByTestId("theme")).toHaveTextContent("light");
  });

  it("should set theme to dark", () => {
    render(
      <ThemeProvider>
        <ThemeConsumer />
      </ThemeProvider>,
    );
    fireEvent.click(screen.getByText("Set Dark"));
    expect(screen.getByTestId("theme")).toHaveTextContent("dark");
  });

  it("should toggle theme", () => {
    render(
      <ThemeProvider defaultTheme="light">
        <ThemeConsumer />
      </ThemeProvider>,
    );
    expect(screen.getByTestId("resolved")).toHaveTextContent("light");
    fireEvent.click(screen.getByText("Toggle"));
    expect(screen.getByTestId("resolved")).toHaveTextContent("dark");
  });

  it("should persist theme to localStorage", () => {
    render(
      <ThemeProvider storageKey="test-theme">
        <ThemeConsumer />
      </ThemeProvider>,
    );
    fireEvent.click(screen.getByText("Set Dark"));
    expect(localStorage.getItem("test-theme")).toBe("dark");
  });

  it("should restore theme from localStorage", () => {
    localStorage.setItem("hua-ui-theme", "dark");
    render(
      <ThemeProvider>
        <ThemeConsumer />
      </ThemeProvider>,
    );
    // After useEffect reads localStorage
    expect(screen.getByTestId("theme")).toHaveTextContent("dark");
  });

  it("should add class to document root", () => {
    render(
      <ThemeProvider defaultTheme="dark">
        <ThemeConsumer />
      </ThemeProvider>,
    );
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("should add transition classes when enableTransition", () => {
    render(
      <ThemeProvider enableTransition>
        <ThemeConsumer />
      </ThemeProvider>,
    );
    expect(
      document.documentElement.classList.contains("transition-colors"),
    ).toBe(true);
  });
});

describe("useTheme", () => {
  it("should return initial state when used outside ThemeProvider", () => {
    // Context provides initialState when no provider, so useTheme won't throw
    // but the default setTheme/toggleTheme will be no-ops
    render(<ThemeConsumer />);
    expect(screen.getByTestId("theme")).toHaveTextContent("system");
    expect(screen.getByTestId("resolved")).toHaveTextContent("light");
    fireEvent.click(screen.getByText("Set Dark"));
    expect(screen.getByTestId("resolved")).toHaveTextContent("light");
  });
});
