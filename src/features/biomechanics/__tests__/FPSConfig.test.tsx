/**
 * FPSConfig component tests
 *
 * Feature: FPS Configuration, Component tests
 */
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FPSConfig } from "../components/FPSConfig";

// Mock the assessmentStore so tests are isolated from Zustand persist
vi.mock("../stores/assessmentStore", () => ({
  useAssessmentStore: vi.fn((selector: (s: any) => any) =>
    selector({ setDeclaredFps: vi.fn() }),
  ),
}));

function renderFPSConfig(overrides: Partial<Parameters<typeof FPSConfig>[0]> = {}) {
  const onChange = vi.fn();
  const utils = render(
    <FPSConfig
      detectedFps={null}
      value={30}
      onChange={onChange}
      {...overrides}
    />,
  );
  return { ...utils, onChange };
}

describe("FPSConfig", () => {
  describe("rendering", () => {
    it("renders the label and preset select", () => {
      renderFPSConfig();
      expect(screen.getByText("FPS declarado")).toBeInTheDocument();
      expect(screen.getByRole("combobox", { name: /selecionar fps/i })).toBeInTheDocument();
    });

    it("renders the custom numeric input", () => {
      renderFPSConfig();
      expect(screen.getByRole("spinbutton", { name: /fps personalizado/i })).toBeInTheDocument();
    });

    it("shows detected fps hint when detectedFps differs from value", () => {
      renderFPSConfig({ detectedFps: 60, value: 30 });
      expect(screen.getByText(/detectado: 60 fps/i)).toBeInTheDocument();
    });

    it("does not show detected fps hint when detectedFps equals value", () => {
      renderFPSConfig({ detectedFps: 30, value: 30 });
      expect(screen.queryByText(/detectado:/i)).not.toBeInTheDocument();
    });

    it("is fully disabled when disabled=true", () => {
      renderFPSConfig({ disabled: true });
      expect(screen.getByRole("spinbutton")).toBeDisabled();
    });
  });

  describe("custom numeric input validation", () => {
    it("rejects values below 24", async () => {
      renderFPSConfig();
      const input = screen.getByRole("spinbutton");
      await userEvent.clear(input);
      await userEvent.type(input, "10");
      // Error message should appear
      await waitFor(() => {
        expect(screen.getByRole("alert")).toBeInTheDocument();
      });
    });

    it("rejects values above 480", async () => {
      renderFPSConfig();
      const input = screen.getByRole("spinbutton");
      await userEvent.clear(input);
      await userEvent.type(input, "600");
      await waitFor(() => {
        expect(screen.getByRole("alert")).toBeInTheDocument();
      });
    });

    it("does not call onChange for out-of-range values (empty input)", async () => {
      // For type="number", the browser prevents letters from appearing in the value.
      // An empty value produces NaN which fails Zod's int() check — onChange should NOT fire.
      const { onChange } = renderFPSConfig();
      const input = screen.getByRole("spinbutton");
      // Clear and leave empty — parseInt("") === NaN → Zod rejects
      await userEvent.clear(input);
      // onChange should NOT have been called with an invalid value
      expect(onChange).not.toHaveBeenCalled();
    });

    it("accepts values within [24, 480] and calls onChange", async () => {
      const { onChange } = renderFPSConfig();
      const input = screen.getByRole("spinbutton");
      await userEvent.clear(input);
      await userEvent.type(input, "120");
      // onChange should be called with 120
      await waitFor(() => {
        expect(onChange).toHaveBeenCalledWith(120);
      });
      // No error shown
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("accepts boundary value 24", async () => {
      const { onChange } = renderFPSConfig();
      const input = screen.getByRole("spinbutton");
      await userEvent.clear(input);
      await userEvent.type(input, "24");
      await waitFor(() => {
        expect(onChange).toHaveBeenCalledWith(24);
      });
    });

    it("accepts boundary value 480", async () => {
      const { onChange } = renderFPSConfig();
      const input = screen.getByRole("spinbutton");
      await userEvent.clear(input);
      await userEvent.type(input, "480");
      await waitFor(() => {
        expect(onChange).toHaveBeenCalledWith(480);
      });
    });
  });
});
