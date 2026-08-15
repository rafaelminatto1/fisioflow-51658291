/**
 * Gerador do texto descritivo da NFS-e (DEC-021)
 *
 * Gera o texto descritivo padronizado para cópia e colagem no sistema contábil (Contabilizei),
 * contendo paciente, CPF, procedimento, código(s) TUSS, datas realizadas, valores e dados da clínica.
 */

export interface SessionItem {
  date: string; // ISO string ou YYYY-MM-DD
  tussCode: string;
  tussDescription?: string;
  priceCents: number;
}

export interface ClinicCompanyInfo {
  tradeName?: string;
  legalName: string; // Razão Social
  cnpj: string;
  address?: string;
  councilName: string; // Ex: CREFITO
  responsibleProfessionalName: string;
  councilNumber: string; // Ex: 000000
  councilType?: string; // Ex: F
  councilUf?: string; // Ex: SP
  phone?: string;
}

export interface PatientInfo {
  fullName: string;
  cpf: string;
}

export interface GenerateNfseTextOptions {
  patient: PatientInfo;
  procedureName: string;
  sessions: SessionItem[];
  company: ClinicCompanyInfo;
  includeLei12741?: boolean; // Padrão: false (o sistema contábil adiciona)
  detailedSingleSessionMode?: boolean; // Para sessão única com justificativa clínica
  clinicalJustification?: string;
}

function formatDateBr(dateStr: string): string {
  if (!dateStr) return "";
  const cleanDate = dateStr.slice(0, 10);
  const parts = cleanDate.split("-");
  if (parts.length === 3) {
    const [year, month, day] = parts;
    return `${day}/${month}/${year}`;
  }
  return dateStr;
}

function formatCurrencyBrl(cents: number): string {
  const value = cents / 100;
  return value.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatCpf(cpf: string): string {
  const digits = (cpf || "").replace(/\D/g, "");
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
  }
  return cpf;
}

function formatCnpj(cnpj: string): string {
  const digits = (cnpj || "").replace(/\D/g, "");
  if (digits.length === 14) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
  }
  return cnpj;
}

/**
 * Junta lista de datas formatadas com TUSS no padrão:
 * "01/01/2026 (realizou o código TUSS: 12345678), 03/01/2026 (realizou o código TUSS: 12345678) e 05/01/2026 (realizou o código TUSS: 12345678)"
 */
export function formatDatesWithTuss(sessions: SessionItem[]): string {
  if (!sessions || sessions.length === 0) return "";

  const items = sessions.map((s) => {
    const dateBr = formatDateBr(s.date);
    const tussClean = (s.tussCode || "").trim();
    return `${dateBr} (realizou o código TUSS: ${tussClean} )`;
  });

  if (items.length === 1) {
    return items[0];
  }

  const allExceptLast = items.slice(0, -1).join(", ");
  const last = items[items.length - 1];
  return `${allExceptLast} e ${last}`;
}

/**
 * Gera o texto canônico da NFS-e
 */
export function generateNfseServiceText(options: GenerateNfseTextOptions): string {
  const {
    patient,
    procedureName,
    sessions,
    company,
    includeLei12741 = false,
    detailedSingleSessionMode = false,
    clinicalJustification,
  } = options;

  const sessionCount = sessions.length;
  const totalCents = sessions.reduce((acc, curr) => acc + (curr.priceCents || 0), 0);
  const avgCentsPerSession = sessionCount > 0 ? Math.round(totalCents / sessionCount) : 0;

  const formattedCpf = formatCpf(patient.cpf);
  const formattedCnpj = formatCnpj(company.cnpj);
  const totalFormatted = formatCurrencyBrl(totalCents);
  const perSessionFormatted = formatCurrencyBrl(avgCentsPerSession);

  let text = "";

  if (detailedSingleSessionMode && sessionCount === 1) {
    const session = sessions[0];
    const dateBr = formatDateBr(session.date);
    const tussDesc = session.tussDescription ? ` — ${session.tussDescription}` : "";
    const justification = clinicalJustification ? ` ${clinicalJustification.trim()}.` : "";
    const councilInfo = `${company.councilNumber}${company.councilType ? `-${company.councilType}` : ""}${company.councilUf ? `/${company.councilUf}` : ""}`;

    text = `Paciente ${patient.fullName}, CPF de número ${formattedCpf}, realizou 1 sessão de ${procedureName} no dia ${dateBr}, utilizando o código TUSS ${session.tussCode}${tussDesc}.${justification} Efetuou o pagamento no valor R$ ${totalFormatted} para a empresa ${company.legalName}, CNPJ ${formattedCnpj}${company.address ? `, localizada à ${company.address}` : ""}. Conselho: ${company.councilName} Fisioterapeuta responsável: ${company.responsibleProfessionalName} Número do Conselho: ${councilInfo}${company.phone ? ` Telefone: ${company.phone}` : ""}.`;
  } else {
    // Modelo canônico (múltiplas sessões)
    const datesWithTuss = formatDatesWithTuss(sessions);
    const councilTypeUf = `${company.councilType ? `– ${company.councilType} ` : ""}${company.councilUf || "SP"}`.trim();
    const phoneStr = company.phone ? ` Telefone ${company.phone}` : "";

    text = `${patient.fullName}, CPF de número ${formattedCpf} realizou ${sessionCount} sessões de ${procedureName} nos dias ${datesWithTuss} . E efetuou o pagamento no valor R$ ${totalFormatted} correspondentes a R$ ${perSessionFormatted} de cada sessão para a empresa ${company.legalName}, CNPJ: ${formattedCnpj} Conselho: ${company.councilName} - Nome: ${company.responsibleProfessionalName} Número do conselho/ ${company.councilNumber} ${councilTypeUf}${phoneStr}`;
  }

  if (includeLei12741) {
    text +=
      "\n\nConforme Lei 12.741/2012, o percentual total de impostos incidentes neste serviço prestado é de aproximadamente 9,05%.";
  }

  return text;
}
