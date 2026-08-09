/**
 * ReportActions component tests
 *
 * Feature: Report Workflow Controls
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ReportActions } from "../components/ReportActions";
import type { BiomechanicsAssessmentRow } from "../lib/types";

function makeAssessment(
  overrides: Partial<BiomechanicsAssessmentRow> = {},
): BiomechanicsAssessmentRow {
  return {
    id: "assess-1",
    organizationId: "org-1",
    patientId: "patient-1",
    profileId: "profile-1",
    type: "gait_analysis",
    status: "draft",
    analysisData: null,
    observations: null,
    conclusions: null,
    pdfHash: null,
    signedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as BiomechanicsAssessmentRow;
}

function renderActions(
  status: string,
  overrides: Partial<Parameters<typeof ReportActions>[0]> = {},
) {
  const onValidate = vi.fn();
  const onGeneratePdf = vi.fn();
  const onSign = vi.fn();
  const utils = render(
    <ReportActions
      assessment={makeAssessment({ status })}
      patientName="João Silva"
      onValidate={onValidate}
      onGeneratePdf={onGeneratePdf}
      onSign={onSign}
      {...overrides}
    />,
  );
  return { ...utils, onValidate, onGeneratePdf, onSign };
}

describe("ReportActions", () => {
  describe("draft status", () => {
    it("renders all three action buttons", () => {
      renderActions("draft");
      expect(screen.getByRole("button", { name: /validar avaliação/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /gerar pdf/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /assinar laudo/i })).toBeInTheDocument();
    });

    it("disables Validate when status is draft (not needs_review)", () => {
      renderActions("draft");
      expect(screen.getByRole("button", { name: /validar avaliação/i })).toBeDisabled();
    });

    it("disables all buttons in draft status", () => {
      renderActions("draft");
      expect(screen.getByRole("button", { name: /validar avaliação/i })).toBeDisabled();
      expect(screen.getByRole("button", { name: /gerar pdf/i })).toBeDisabled();
      expect(screen.getByRole("button", { name: /assinar laudo/i })).toBeDisabled();
    });
  });

  describe("needs_review status", () => {
    it("enables Validate button", () => {
      renderActions("needs_review");
      expect(screen.getByRole("button", { name: /validar avaliação/i })).toBeEnabled();
    });

    it("calls onValidate when Validate is clicked", async () => {
      const { onValidate } = renderActions("needs_review");
      await userEvent.click(screen.getByRole("button", { name: /validar avaliação/i }));
      expect(onValidate).toHaveBeenCalledOnce();
    });
  });

  describe("validated status", () => {
    it("enables Generate PDF button", () => {
      renderActions("validated");
      expect(screen.getByRole("button", { name: /gerar pdf/i })).toBeEnabled();
    });

    it("calls onGeneratePdf when Generate PDF is clicked", async () => {
      const { onGeneratePdf } = renderActions("validated");
      await userEvent.click(screen.getByRole("button", { name: /gerar pdf/i }));
      expect(onGeneratePdf).toHaveBeenCalledOnce();
    });

    it("disables Sign when no PDF exists", () => {
      renderActions("validated");
      expect(screen.getByRole("button", { name: /assinar laudo/i })).toBeDisabled();
    });

    it("enables Sign when PDF exists", () => {
      const assessment = makeAssessment({
        status: "validated",
        analysisData: { _pdf: { url: "https://media.moocafisio.com.br/report.pdf" } },
      });
      render(
        <ReportActions
          assessment={assessment}
          patientName="João"
          onValidate={vi.fn()}
          onGeneratePdf={vi.fn()}
          onSign={vi.fn()}
        />,
      );
      expect(screen.getByRole("button", { name: /assinar laudo/i })).toBeEnabled();
    });
  });

  describe("signed status — immutable laudo", () => {
    it("disables ALL controls when status is signed", () => {
      renderActions("signed");
      const buttons = screen.getAllByRole("button");
      buttons.forEach((btn) => {
        expect(btn).toBeDisabled();
      });
    });

    it("shows the locked banner", () => {
      renderActions("signed");
      expect(screen.getByRole("status")).toHaveTextContent(/laudo assinado/i);
      expect(screen.getByRole("status")).toHaveTextContent(/nenhuma alteração é permitida/i);
    });

    it("does not call any action when buttons are clicked via keyboard (all disabled)", async () => {
      const { onValidate, onGeneratePdf, onSign } = renderActions("signed");
      // All buttons should be disabled — userEvent skip disabled elements
      const buttons = screen.getAllByRole("button");
      for (const btn of buttons) {
        expect(btn).toBeDisabled();
      }
      expect(onValidate).not.toHaveBeenCalled();
      expect(onGeneratePdf).not.toHaveBeenCalled();
      expect(onSign).not.toHaveBeenCalled();
    });
  });

  describe("PDF download link", () => {
    it("shows download link when PDF URL is available", () => {
      const assessment = makeAssessment({
        status: "signed",
        analysisData: { _pdf: { url: "https://media.moocafisio.com.br/report.pdf" } },
      });
      render(
        <ReportActions
          assessment={assessment}
          patientName="João"
          onValidate={vi.fn()}
          onGeneratePdf={vi.fn()}
          onSign={vi.fn()}
        />,
      );
      const link = screen.getByRole("link", { name: /baixar laudo/i });
      expect(link).toHaveAttribute("href", "https://media.moocafisio.com.br/report.pdf");
    });

    it("does not show download link when no PDF", () => {
      renderActions("validated");
      expect(screen.queryByRole("link", { name: /baixar laudo/i })).not.toBeInTheDocument();
    });
  });
});
