import jsPDF from "jspdf";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { formatCurrency } from "@/lib/utils";

export interface PaidSessionItem {
  id: string;
  time: string;
  patientName: string;
  patientPhone?: string | null;
  patientId?: string | null;
  patientCpf?: string | null;
  therapistName: string;
  type: string;
  paymentMethod: string;
  paymentMethodLabel: string;
  amount: number;
  status: string;
  installments?: number;
}

export interface PaidSessionsReportData {
  date: string;
  formattedDate: string;
  clinic: {
    name: string;
    address?: string;
    phone?: string;
    cnpj?: string;
    email?: string;
  };
  summary: {
    totalSessions: number;
    totalAmount: number;
    totalPackages: number;
    byPaymentMethod: {
      method: string;
      label: string;
      count: number;
      totalAmount: number;
    }[];
  };
  sessions: PaidSessionItem[];
}

export async function exportPaidSessionsPdf(
  fileName: string,
  data: PaidSessionsReportData,
): Promise<void> {
  const doc = new jsPDF({
    unit: "mm",
    format: "a4",
    orientation: "portrait",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 14;

  const checkPageBreak = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - margin) {
      doc.addPage();
      y = margin;
      drawHeader(true);
    }
  };

  const drawHeader = (isContinuation = false) => {
    doc.setFillColor(30, 41, 59); // Slate-800
    doc.rect(margin, y, contentWidth, 12, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(255, 255, 255);
    doc.text(
      isContinuation
        ? `RELATÓRIO DE SESSÕES PAGAS (CONTINUAÇÃO) — ${data.formattedDate}`
        : "RELATÓRIO DIÁRIO DE ATENDIMENTOS E SESSÕES PAGAS",
      margin + 4,
      y + 7.5,
    );

    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    const emissionStr = `Emissão: ${format(new Date(), "dd/MM/yyyy HH:mm", { locale: ptBR })}`;
    doc.text(emissionStr, pageWidth - margin - 4, y + 7.5, { align: "right" });

    y += 16;
    doc.setTextColor(30, 41, 59);
  };

  // Header principal
  drawHeader();

  // Dados da Clínica e Período
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(data.clinic.name || "FisioFlow — Clínica de Fisioterapia", margin, y);
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);

  const clinicInfoParts = [
    data.clinic.cnpj ? `CNPJ: ${data.clinic.cnpj}` : "",
    data.clinic.phone ? `Tel: ${data.clinic.phone}` : "",
    data.clinic.email ? `E-mail: ${data.clinic.email}` : "",
    data.clinic.address || "",
  ].filter(Boolean);

  if (clinicInfoParts.length > 0) {
    const clinicInfoText = clinicInfoParts.join(" • ");
    const lines = doc.splitTextToSize(clinicInfoText, contentWidth);
    doc.text(lines, margin, y);
    y += lines.length * 4 + 2;
  }

  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.text(`Data de Referência: ${data.formattedDate}`, margin, y);
  y += 6;

  // Linha divisória
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // Quadro de Resumo Financeiro
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, contentWidth, 22, 2, 2, "F");
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, contentWidth, 22, 2, 2, "S");

  // Coluna 1: Total Arrecadado
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("TOTAL ARRECADADO HOJE", margin + 6, y + 6);
  doc.setFontSize(14);
  doc.setTextColor(16, 185, 129); // Emerald-600
  doc.text(formatCurrency(data.summary.totalAmount), margin + 6, y + 14);

  // Coluna 2: Total de Sessões Pagas
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("TOTAL DE SESSÕES PAGAS", margin + 70, y + 6);
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(`${data.summary.totalSessions} atendimento(s)`, margin + 70, y + 14);

  // Coluna 3: Pacotes de Sessões
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("DEBITADOS DE PACOTE", margin + 130, y + 6);
  doc.setFontSize(14);
  doc.setTextColor(59, 130, 246); // Blue-500
  doc.text(`${data.summary.totalPackages} sessão(ões)`, margin + 130, y + 14);

  y += 28;

  // Resumo por Forma de Pagamento
  if (data.summary.byPaymentMethod.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text("Detalhamento por Forma de Pagamento:", margin, y);
    y += 4;

    const methodCols = data.summary.byPaymentMethod;
    const colW = contentWidth / Math.min(methodCols.length, 5);

    methodCols.forEach((m, idx) => {
      const colX = margin + idx * colW;
      doc.setFillColor(241, 245, 249);
      doc.rect(colX, y, colW - 2, 10, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(51, 65, 85);
      doc.text(m.label, colX + 2, y + 4);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text(`${m.count}x — ${formatCurrency(m.totalAmount)}`, colX + 2, y + 8);
    });

    y += 15;
  }

  // Tabela de Pacientes
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("Lista de Pacientes com Sessões Pagas", margin, y);
  y += 4;

  // Cabeçalho da Tabela
  const tableHeaderY = y;
  doc.setFillColor(226, 232, 240);
  doc.rect(margin, tableHeaderY, contentWidth, 7, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);

  const colWidths = {
    time: 18,
    patient: 46,
    phone: 24,
    therapist: 34,
    type: 28,
    paymentMethod: 22,
    amount: 20,
  };

  let colX = margin + 2;
  doc.text("HORÁRIO", colX, tableHeaderY + 4.8);
  colX += colWidths.time;
  doc.text("PACIENTE", colX, tableHeaderY + 4.8);
  colX += colWidths.patient;
  doc.text("TELEFONE", colX, tableHeaderY + 4.8);
  colX += colWidths.phone;
  doc.text("PROFISSIONAL", colX, tableHeaderY + 4.8);
  colX += colWidths.therapist;
  doc.text("TIPO", colX, tableHeaderY + 4.8);
  colX += colWidths.type;
  doc.text("PAGAMENTO", colX, tableHeaderY + 4.8);
  colX += colWidths.paymentMethod;
  doc.text("VALOR", colX, tableHeaderY + 4.8);

  y += 8;

  if (data.sessions.length === 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text("Nenhuma sessão paga registrada para esta data.", margin + 2, y + 4);
    y += 10;
  } else {
    data.sessions.forEach((session, index) => {
      checkPageBreak(8);

      const isEven = index % 2 === 0;
      if (isEven) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y - 1, contentWidth, 6.5, "F");
      }

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);

      let currX = margin + 2;

      // Horário
      doc.text(session.time || "--:--", currX, y + 3.5);
      currX += colWidths.time;

      // Paciente
      doc.setFont("helvetica", "bold");
      const pName = doc.splitTextToSize(session.patientName || "Sem nome", colWidths.patient - 2);
      doc.text(pName[0] || "", currX, y + 3.5);
      doc.setFont("helvetica", "normal");
      currX += colWidths.patient;

      // Telefone
      doc.text(session.patientPhone || "-", currX, y + 3.5);
      currX += colWidths.phone;

      // Profissional
      const tName = doc.splitTextToSize(session.therapistName || "-", colWidths.therapist - 2);
      doc.text(tName[0] || "", currX, y + 3.5);
      currX += colWidths.therapist;

      // Tipo
      const typeText = doc.splitTextToSize(session.type || "Sessão", colWidths.type - 2);
      doc.text(typeText[0] || "", currX, y + 3.5);
      currX += colWidths.type;

      // Pagamento
      let payLabel = session.paymentMethodLabel;
      if (session.installments && session.installments > 1) {
        payLabel += ` (${session.installments}x)`;
      }
      doc.text(payLabel || "-", currX, y + 3.5);
      currX += colWidths.paymentMethod;

      // Valor
      doc.setFont("helvetica", "bold");
      doc.text(formatCurrency(session.amount), currX, y + 3.5);

      y += 6.5;
    });
  }

  // Linha de Assinatura no Rodapé
  checkPageBreak(25);
  y += 10;
  doc.setDrawColor(148, 163, 184);
  doc.line(margin + 40, y + 10, pageWidth - margin - 40, y + 10);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text("Responsável / Recepção", pageWidth / 2, y + 14, { align: "center" });

  doc.save(fileName);
}
