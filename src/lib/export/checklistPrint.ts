import type { ChecklistItem } from "@/api/v2";

interface ChecklistPrintParams {
  eventoNome?: string;
  eventoData?: string;
  eventoLocal?: string;
  eventoHorario?: string;
  items: ChecklistItem[];
}

function formatDataBR(dateStr?: string | null): string {
  if (!dateStr) return "";
  const dateOnly = dateStr.includes("T") ? dateStr.split("T")[0] : dateStr;
  const parts = dateOnly.split("-");
  if (parts.length === 3) {
    const [y, m, d] = parts;
    return `${d}/${m}/${y}`;
  }
  return dateStr;
}

export function printChecklist({
  eventoNome = "Evento",
  eventoData,
  eventoLocal,
  eventoHorario,
  items,
}: ChecklistPrintParams) {
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    alert("Por favor, permita popups neste site para abrir a visualização de impressão.");
    return;
  }

  const dataFormatada = formatDataBR(eventoData);
  const dataEmissao = new Date().toLocaleString("pt-BR");

  const totalItens = items.length;
  const itensOK = items.filter((i) => i.status === "OK").length;
  const itensAbertos = totalItens - itensOK;

  const totalLevar = items.filter((i) => i.tipo === "levar").length;
  const totalAlugar = items.filter((i) => i.tipo === "alugar").length;
  const totalComprar = items.filter((i) => i.tipo === "comprar").length;

  const custoTotal = items.reduce(
    (sum, i) => sum + (Number(i.custo_unitario) || 0) * (Number(i.quantidade) || 1),
    0,
  );

  const rowsHtml = items
    .map((item, idx) => {
      const isOK = item.status === "OK";
      const qtd = item.quantidade || 1;
      const custoUnit = Number(item.custo_unitario) || 0;
      const custoSubtotal = custoUnit * qtd;

      const tipoBadgeClass =
        item.tipo === "comprar"
          ? "badge-comprar"
          : item.tipo === "alugar"
            ? "badge-alugar"
            : "badge-levar";

      return `
        <tr class="${isOK ? "row-ok" : ""}">
          <td class="col-num">${idx + 1}</td>
          <td class="col-check">
            <div class="checkbox-box ${isOK ? "is-ok" : "is-pending"}">
              ${isOK ? "✓" : ""}
            </div>
            ${isOK ? '<span class="ok-label">OK</span>' : ""}
          </td>
          <td class="col-title">
            <span class="item-title ${isOK ? "text-strikethrough" : ""}">${item.titulo}</span>
          </td>
          <td class="col-tipo">
            <span class="badge ${tipoBadgeClass}">${item.tipo.toUpperCase()}</span>
          </td>
          <td class="col-qtd"><strong>${qtd}</strong> <small>un</small></td>
          <td class="col-custo">${custoSubtotal > 0 ? "R$ " + custoSubtotal.toFixed(2) : "—"}</td>
          <td class="col-obs">
            <div class="line-for-notes"></div>
          </td>
        </tr>
      `;
    })
    .join("");

  const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="utf-8" />
      <title>Checklist Operacional - ${eventoNome}</title>
      <style>
        * {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
        }
        body {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
          color: #0f172a;
          background: #fff;
          padding: 24px;
          line-height: 1.4;
          font-size: 13px;
        }

        .header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          padding-bottom: 16px;
          border-bottom: 2px solid #0f172a;
          margin-bottom: 16px;
        }
        .header-title {
          font-size: 20px;
          font-weight: 800;
          color: #0f172a;
          text-transform: uppercase;
          letter-spacing: -0.5px;
        }
        .header-subtitle {
          font-size: 13px;
          color: #475569;
          font-weight: 600;
          margin-top: 4px;
        }
        .meta-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 8px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 12px 16px;
          margin-bottom: 16px;
        }
        .meta-item {
          font-size: 12px;
        }
        .meta-item strong {
          display: block;
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          color: #64748b;
          margin-bottom: 2px;
        }
        .meta-item span {
          font-weight: 700;
          color: #0f172a;
        }

        .summary-bar {
          display: flex;
          gap: 16px;
          padding: 8px 12px;
          background: #f1f5f9;
          border-radius: 6px;
          margin-bottom: 16px;
          font-size: 12px;
          font-weight: 600;
        }
        .summary-pill {
          padding: 2px 8px;
          border-radius: 4px;
          background: #fff;
          border: 1px solid #cbd5e1;
        }

        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 24px;
        }
        thead th {
          background: #0f172a;
          color: #fff;
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          padding: 8px 10px;
          text-align: left;
          font-weight: 700;
        }
        tbody td {
          padding: 8px 10px;
          border-bottom: 1px solid #e2e8f0;
          vertical-align: middle;
        }
        tbody tr:nth-child(even) {
          background-color: #fafafa;
        }
        .col-num {
          width: 32px;
          text-align: center;
          color: #94a3b8;
          font-weight: 600;
          font-size: 11px;
        }
        .col-check {
          width: 65px;
          text-align: center;
        }
        .checkbox-box {
          width: 22px;
          height: 22px;
          border: 2px solid #0f172a;
          border-radius: 4px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 14px;
          font-weight: 900;
          background: #fff;
        }
        .checkbox-box.is-ok {
          background: #10b981;
          border-color: #059669;
          color: #fff;
        }
        .checkbox-box.is-pending {
          border: 2px dashed #475569;
        }
        .ok-label {
          display: block;
          font-size: 9px;
          font-weight: 800;
          color: #059669;
          margin-top: 1px;
        }
        .col-title {
          font-weight: 600;
        }
        .item-title.text-strikethrough {
          color: #64748b;
        }
        .col-tipo {
          width: 80px;
        }
        .badge {
          display: inline-block;
          font-size: 9px;
          font-weight: 800;
          padding: 2px 6px;
          border-radius: 4px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        .badge-levar {
          background: #e0f2fe;
          color: #0369a1;
        }
        .badge-alugar {
          background: #fef3c7;
          color: #b45309;
        }
        .badge-comprar {
          background: #fce7f3;
          color: #be185d;
        }
        .col-qtd {
          width: 65px;
          text-align: center;
        }
        .col-custo {
          width: 85px;
          text-align: right;
          font-size: 12px;
          color: #475569;
        }
        .col-obs {
          width: 140px;
        }
        .line-for-notes {
          border-bottom: 1px dotted #94a3b8;
          height: 16px;
        }

        .signatures {
          margin-top: 32px;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 40px;
          padding-top: 16px;
        }
        .signature-box {
          border-top: 1px solid #64748b;
          text-align: center;
          padding-top: 6px;
          font-size: 11px;
          color: #334155;
          font-weight: 600;
        }

        .footer {
          margin-top: 24px;
          padding-top: 12px;
          border-top: 1px solid #e2e8f0;
          display: flex;
          justify-content: space-between;
          font-size: 10px;
          color: #94a3b8;
        }

        @media print {
          body {
            padding: 10mm;
          }
          .no-print {
            display: none !important;
          }
          tr {
            page-break-inside: avoid;
          }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div>
          <div class="header-title">FisioFlow • Checklist Operacional</div>
          <div class="header-subtitle">${eventoNome}</div>
        </div>
        <div style="text-align: right;">
          <div style="font-size: 11px; font-weight: bold; color: #0f172a;">Emissão: ${dataEmissao}</div>
          <div style="font-size: 10px; color: #64748b;">Conferência de Equipamentos e Insumos</div>
        </div>
      </div>

      <div class="meta-grid">
        <div class="meta-item">
          <strong>Evento</strong>
          <span>${eventoNome}</span>
        </div>
        <div class="meta-item">
          <strong>Data</strong>
          <span>${dataFormatada || "A definir"}</span>
        </div>
        <div class="meta-item">
          <strong>Horário</strong>
          <span>${eventoHorario || "Não informado"}</span>
        </div>
        <div class="meta-item">
          <strong>Local</strong>
          <span>${eventoLocal || "PACAEMBU"}</span>
        </div>
      </div>

      <div class="summary-bar">
        <div>Total de Itens: <span class="summary-pill">${totalItens}</span></div>
        <div>Já Conferidos (OK): <span class="summary-pill" style="color: #059669;">${itensOK}</span></div>
        <div>A Conferir no Local: <span class="summary-pill" style="color: #d97706;">${itensAbertos}</span></div>
        <div style="margin-left: auto;">
          <span>Levar: <strong>${totalLevar}</strong></span> • 
          <span>Alugar: <strong>${totalAlugar}</strong></span> • 
          <span>Comprar: <strong>${totalComprar}</strong></span>
          ${custoTotal > 0 ? ` • <span>Total Estimado: <strong>R$ ${custoTotal.toFixed(2)}</strong></span>` : ""}
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th class="col-num">#</th>
            <th class="col-check">Visto</th>
            <th>Item / Descrição</th>
            <th class="col-tipo">Tipo</th>
            <th class="col-qtd">Qtd</th>
            <th class="col-custo">Subtotal</th>
            <th class="col-obs">Observações / Visto</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>

      <div class="signatures">
        <div class="signature-box">
          Responsável pela Separação / Montagem (Clínica)
        </div>
        <div class="signature-box">
          Responsável pela Conferência no Local (Evento)
        </div>
      </div>

      <div class="footer">
        <span>FisioFlow — Sistema de Gestão e Operações Fisioterapêuticas</span>
        <span>${eventoNome} • Página 1 de 1</span>
      </div>
    </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();

  setTimeout(() => {
    printWindow.print();
  }, 250);
}
