import React from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { formatCurrency } from "@/lib/utils";
import type { PaidSessionsReportData } from "@/lib/export/paidSessionsPdfExport";

interface PaidSessionsPrintViewProps {
  reportData: PaidSessionsReportData;
}

export const PaidSessionsPrintView: React.FC<PaidSessionsPrintViewProps> = ({ reportData }) => {
  const { clinic, summary, sessions, formattedDate } = reportData;
  const nowFormatted = format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });

  return (
    <div
      id="printable-paid-sessions-report"
      className="hidden print:block bg-white text-slate-900 p-8 max-w-[210mm] mx-auto text-xs leading-normal print:p-4 print:max-w-full"
      style={{ fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" }}
    >
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-paid-sessions-report,
          #printable-paid-sessions-report * {
            visibility: visible;
          }
          #printable-paid-sessions-report {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            margin: 0;
            padding: 12mm 15mm;
            background: white !important;
            color: black !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
        }
      `}</style>

      {/* Header da Clínica */}
      <div className="border-b-2 border-slate-800 pb-4 mb-4 flex justify-between items-start">
        <div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 uppercase">
            {clinic.name || "FisioFlow — Clínica de Fisioterapia"}
          </h1>
          <div className="text-[11px] text-slate-600 mt-1 space-y-0.5">
            {clinic.cnpj && <p>CNPJ: {clinic.cnpj}</p>}
            {(clinic.phone || clinic.email) && (
              <p>
                {clinic.phone && `Telefone: ${clinic.phone}`}
                {clinic.phone && clinic.email && " • "}
                {clinic.email && `E-mail: ${clinic.email}`}
              </p>
            )}
            {clinic.address && <p>{clinic.address}</p>}
          </div>
        </div>
        <div className="text-right">
          <span className="inline-block bg-slate-900 text-white font-bold text-[10px] px-2.5 py-1 rounded uppercase tracking-wider">
            Relatório Gerencial
          </span>
          <p className="text-[10px] text-slate-500 mt-1.5">
            Emissão: {nowFormatted}
          </p>
        </div>
      </div>

      {/* Título do Relatório & Data */}
      <div className="mb-5 flex items-center justify-between bg-slate-100 p-3 rounded-lg border border-slate-300">
        <div>
          <h2 className="text-sm font-black text-slate-900 uppercase tracking-wide">
            Atendimentos com Sessões Pagas
          </h2>
          <p className="text-xs text-slate-700 font-medium">
            Data de Referência: <strong className="text-slate-900">{formattedDate}</strong>
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] text-slate-600 font-bold uppercase">
            Total de Sessões: <span className="text-slate-900 font-black">{summary.totalSessions}</span>
          </p>
        </div>
      </div>

      {/* Cards / Quadro Resumo */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="p-3 rounded-lg border border-emerald-300 bg-emerald-50/60">
          <p className="text-[10px] font-bold uppercase text-emerald-800 tracking-wider">
            Total Arrecadado Hoje
          </p>
          <p className="text-base font-black text-emerald-700 mt-0.5">
            {formatCurrency(summary.totalAmount)}
          </p>
        </div>
        <div className="p-3 rounded-lg border border-slate-300 bg-slate-50">
          <p className="text-[10px] font-bold uppercase text-slate-600 tracking-wider">
            Atendimentos Pagos
          </p>
          <p className="text-base font-black text-slate-900 mt-0.5">
            {summary.totalSessions} paciente(s)
          </p>
        </div>
        <div className="p-3 rounded-lg border border-blue-300 bg-blue-50/60">
          <p className="text-[10px] font-bold uppercase text-blue-800 tracking-wider">
            Debitado de Pacote
          </p>
          <p className="text-base font-black text-blue-700 mt-0.5">
            {summary.totalPackages} sessão(ões)
          </p>
        </div>
      </div>

      {/* Resumo por Formas de Pagamento */}
      {summary.byPaymentMethod.length > 0 && (
        <div className="mb-6">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
            Resumo por Forma de Pagamento
          </h3>
          <div className="grid grid-cols-4 gap-2">
            {summary.byPaymentMethod.map((item) => (
              <div
                key={item.method}
                className="p-2 rounded border border-slate-200 bg-slate-50 flex flex-col justify-between"
              >
                <span className="font-bold text-[10px] text-slate-700 truncate">
                  {item.label}
                </span>
                <div className="flex justify-between items-baseline mt-1 text-[11px]">
                  <span className="text-slate-500 font-medium">{item.count}x</span>
                  <span className="font-bold text-slate-900">{formatCurrency(item.totalAmount)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabela Detalhada de Pacientes */}
      <div className="mb-8">
        <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
          Lista Detalhada de Pacientes
        </h3>
        <table className="w-full border-collapse text-left text-[10px]">
          <thead>
            <tr className="bg-slate-800 text-white font-bold uppercase text-[9px] tracking-wider">
              <th className="p-2 border border-slate-800">Horário</th>
              <th className="p-2 border border-slate-800">Paciente</th>
              <th className="p-2 border border-slate-800">Telefone</th>
              <th className="p-2 border border-slate-800">Profissional</th>
              <th className="p-2 border border-slate-800">Procedimento</th>
              <th className="p-2 border border-slate-800">Forma Pgto</th>
              <th className="p-2 border border-slate-800 text-right">Valor</th>
            </tr>
          </thead>
          <tbody>
            {sessions.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="p-4 text-center italic text-slate-500 border border-slate-200"
                >
                  Nenhuma sessão paga registrada para esta data.
                </td>
              </tr>
            ) : (
              sessions.map((item, idx) => (
                <tr
                  key={item.id || idx}
                  className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}
                >
                  <td className="p-2 border border-slate-200 font-bold whitespace-nowrap">
                    {item.time}
                  </td>
                  <td className="p-2 border border-slate-200 font-bold text-slate-900">
                    {item.patientName}
                  </td>
                  <td className="p-2 border border-slate-200 whitespace-nowrap text-slate-600">
                    {item.patientPhone || "-"}
                  </td>
                  <td className="p-2 border border-slate-200 text-slate-700">
                    {item.therapistName}
                  </td>
                  <td className="p-2 border border-slate-200 text-slate-700">
                    {item.type}
                  </td>
                  <td className="p-2 border border-slate-200 whitespace-nowrap">
                    <span className="font-semibold text-slate-800">
                      {item.paymentMethodLabel}
                      {item.installments && item.installments > 1 && ` (${item.installments}x)`}
                    </span>
                  </td>
                  <td className="p-2 border border-slate-200 font-black text-right whitespace-nowrap text-slate-900">
                    {formatCurrency(item.amount)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {sessions.length > 0 && (
            <tfoot>
              <tr className="bg-slate-100 font-bold text-slate-900 text-[10px]">
                <td colSpan={6} className="p-2 border border-slate-300 text-right uppercase">
                  Total Geral:
                </td>
                <td className="p-2 border border-slate-300 text-right font-black text-emerald-800">
                  {formatCurrency(summary.totalAmount)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Assinatura / Conferência */}
      <div className="mt-12 pt-6 border-t border-slate-300 flex justify-between items-end">
        <div className="text-[10px] text-slate-500">
          <p>Relatório gerado automaticamente pelo FisioFlow</p>
          <p>Documento para conferência interna de caixa e atendimentos</p>
        </div>
        <div className="text-center w-64">
          <div className="border-b border-slate-400 mb-1 pb-6" />
          <p className="text-[10px] font-bold text-slate-700 uppercase">
            Responsável pelo Caixa / Recepção
          </p>
        </div>
      </div>
    </div>
  );
};
