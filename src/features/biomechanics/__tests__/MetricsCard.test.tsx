/**
 * MetricsCard component tests
 *
 * Feature: Metrics Display
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MetricsCard } from "../components/MetricsCard";

describe("MetricsCard", () => {
  describe("value display", () => {
    it("renders label and value", () => {
      render(<MetricsCard label="Altura do salto" value={45.6} unit="cm" />);
      expect(screen.getByText("Altura do salto")).toBeInTheDocument();
      // Distances use 2 decimal places
      expect(screen.getByText("45.60")).toBeInTheDocument();
      expect(screen.getByText("cm")).toBeInTheDocument();
    });

    it("shows — when value is null", () => {
      render(<MetricsCard label="Potência" value={null} unit="W" />);
      expect(screen.getAllByText("—").length).toBeGreaterThanOrEqual(1);
    });

    it("shows — when value is undefined", () => {
      render(<MetricsCard label="Cadência" value={undefined} unit="spm" />);
      expect(screen.getAllByText("—").length).toBeGreaterThanOrEqual(1);
    });

    it("shows — when value is NaN", () => {
      render(<MetricsCard label="Rigidez" value={NaN} unit="kN/m" />);
      expect(screen.getAllByText("—").length).toBeGreaterThanOrEqual(1);
    });
  });

  describe("decimal formatting", () => {
    it("formats angle units with 1 decimal place", () => {
      render(<MetricsCard label="Flexão" value={87.456} unit="deg" />);
      expect(screen.getByText("87.5")).toBeInTheDocument();
    });

    it("formats force units (kN/m) with 0 decimal places", () => {
      render(<MetricsCard label="Kvert" value={25.789} unit="kN/m" />);
      expect(screen.getByText("26")).toBeInTheDocument();
    });

    it("formats N with 0 decimal places", () => {
      render(<MetricsCard label="Fmax" value={1234.5} unit="N" />);
      expect(screen.getByText("1235")).toBeInTheDocument();
    });

    it("formats distance (m) with 2 decimal places", () => {
      render(<MetricsCard label="DeltaY" value={0.0456} unit="m" />);
      expect(screen.getByText("0.05")).toBeInTheDocument();
    });

    it("formats other units with 2 decimal places", () => {
      render(<MetricsCard label="Potência" value={3450.1} unit="W" />);
      expect(screen.getByText("3450.10")).toBeInTheDocument();
    });
  });

  describe("provenance badge", () => {
    it("renders provenance badge when provenance is provided", () => {
      render(<MetricsCard label="Ângulo" value={45} unit="deg" provenance="manual" />);
      expect(screen.getByText("Manual")).toBeInTheDocument();
    });

    it("renders Workers AI badge", () => {
      render(<MetricsCard label="Ângulo" value={45} unit="deg" provenance="container_pose" />);
      expect(screen.getByText("Workers AI")).toBeInTheDocument();
    });

    it("renders Demo badge for synthetic_demo", () => {
      render(<MetricsCard label="Teste" value={10} unit="cm" provenance="synthetic_demo" />);
      expect(screen.getByText("Demo")).toBeInTheDocument();
    });

    it("does not render badge when provenance is absent", () => {
      render(<MetricsCard label="Ângulo" value={45} unit="deg" />);
      expect(screen.queryByText("Manual")).not.toBeInTheDocument();
      expect(screen.queryByText("Workers AI")).not.toBeInTheDocument();
    });

    it("badge has accessible aria-label with provenance description", () => {
      render(<MetricsCard label="Ângulo" value={45} unit="deg" provenance="manual" />);
      expect(screen.getByLabelText(/procedência: manual/i)).toBeInTheDocument();
    });
  });

  describe("acknowledged state", () => {
    it("shows 'Aguardando conferência' when acknowledged is false and provenance set", () => {
      render(
        <MetricsCard label="Ângulo" value={45} unit="deg" provenance="manual" acknowledged={false} />,
      );
      expect(screen.getByRole("status")).toHaveTextContent(/aguardando conferência/i);
    });

    it("does not show status when acknowledged is true", () => {
      render(
        <MetricsCard label="Ângulo" value={45} unit="deg" provenance="manual" acknowledged={true} />,
      );
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
    });
  });
});
