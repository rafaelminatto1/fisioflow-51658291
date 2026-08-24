import type { CallModel, CopilotMessage, CopilotTool, ToolCall, ToolCtx } from "./types";

/**
 * Detecta saídas degeneradas (mode collapse / token repetition loop).
 * Exemplos: 'olumn00000000000000000olumn000000.Forms00000000000>orphism000...',
 * repetições de zeros '00000000', repetições de caracteres idênticos ou substrings.
 */
export function isDegenerateResponse(text: string | undefined | null): boolean {
  if (!text || text.trim().length === 0) return false;
  const trimmed = text.trim();
  // Repetição de 8+ caracteres idênticos (ex: '00000000', '.......')
  if (/(.)\1{7,}/.test(trimmed)) return true;
  // Repetição de sequências curtas (ex: 'abcabcabcabc')
  if (/(.{3,20})\1{3,}/.test(trimmed)) return true;
  // Padrões de corrupção vLLM com zeros e fragmentos de palavras técnicas
  if (/(?:olumn|Forms|orphism|00000000)/i.test(trimmed) && trimmed.replace(/[^0-9]/g, "").length > 12) {
    return true;
  }
  return false;
}

/**
 * Constrói uma resposta clínica estruturada caso o modelo de linguagem
 * entre em colapso de amostragem após ter executado ferramentas com sucesso.
 */
export function buildStructuredFallback(
  executed: ToolCall[],
  toolResults: Array<{ name: string; result: unknown }>,
): string {
  const sections: string[] = [];

  for (const { name, result } of toolResults) {
    const res = result as Record<string, unknown> | null;
    if (!res) continue;

    // Fallback para Base de Conhecimento e Protocolos Clínicos
    if (name === "search_clinical_knowledge") {
      const sources = res.sources as Array<{ title?: string; source?: string; content?: string }>;
      if (Array.isArray(sources) && sources.length > 0) {
        const items = sources
          .slice(0, 4)
          .map((s, i) => `${i + 1}. **${s.title ?? "Protocolo Clínico"}** (${s.source ?? "Base Clínica"})\n   > ${s.content ? s.content.replace(/\n+/g, "\n   > ") : ""}`)
          .join("\n\n");
        sections.push(`📖 **Protocolos e Conhecimento Clínico da Clínica**\n\n${items}`);
      }
    }

    // Fallback para Evidências Científicas (PubMed)
    if (name === "search_evidence") {
      const articles = (res.articles ?? (res.data as unknown[])) as Array<{
        pmid?: string;
        title?: string;
        journal?: string | null;
        pub_date?: string | null;
        evidence_level?: string | null;
        summary?: string | null;
      }>;

      if (Array.isArray(articles) && articles.length > 0) {
        const items = articles
          .slice(0, 5)
          .map((a, i) => {
            const year = a.pub_date ? ` (${a.pub_date.slice(0, 4)})` : "";
            const level = a.evidence_level ? ` • *Nível: ${a.evidence_level}*` : "";
            const summary = a.summary ? `\n   > ${a.summary}` : "";
            return `${i + 1}. **${a.title ?? "Estudo PubMed"}**${year}${level}\n   PMID: [${a.pmid}](https://pubmed.ncbi.nlm.nih.gov/${a.pmid}/)${summary}`;
          })
          .join("\n\n");
        sections.push(`📚 **Evidências Científicas Encontradas (PubMed)**\n\n${items}\n\n*Conclusão Clínica:* Foram identificados estudos indexados de alta relevância para a conduta solicitada. Recomenda-se a avaliação individualizada conforme a tolerância e quadro clínico do paciente.`);
      }
    }

    // Fallback para Agenda do Dia
    if (name === "get_daily_appointments") {
      const appointments = res.appointments as Array<{
        start_time?: string | null;
        patient_name?: string | null;
        status?: string | null;
      }>;
      if (Array.isArray(appointments)) {
        if (appointments.length === 0) {
          sections.push(`📅 **Agenda**\n\nNão há atendimentos agendados para a data selecionada.`);
        } else {
          const list = appointments
            .map(
              (r, i) =>
                `${i + 1}. 🕒 ${r.start_time || "--:--"} — **${r.patient_name || "Paciente"}** ${r.status ? `(${r.status})` : ""}`,
            )
            .join("\n");
          sections.push(`📅 **Consultas do Dia (${(res.date as string) || "Hoje"})**\n\n${list}`);
        }
      }
    }
  }

  if (sections.length > 0) {
    return sections.join("\n\n---\n\n");
  }

  return "Consulta processada com sucesso, mas a síntese do modelo foi inconclusiva. Por favor, tente reformular a pergunta ou selecione outro modelo de IA no topo.";
}

export async function runCopilot(opts: {
  callModel: CallModel;
  tools: CopilotTool[];
  ctx: ToolCtx;
  messages: CopilotMessage[];
  maxTurns?: number;
  onStatus?: (status: string) => void | Promise<void>;
  onChunk?: (chunk: string) => void | Promise<void>;
}): Promise<{ answer: string; toolCalls: ToolCall[] }> {
  const { callModel, tools, ctx, maxTurns = 4, onStatus } = opts;
  const messages = [...opts.messages];
  const executed: ToolCall[] = [];
  const toolResults: Array<{ name: string; result: unknown }> = [];
  let lastContent = "";

  const TOOL_STATUS_LABELS: Record<string, string> = {
    search_evidence: "Pesquisando artigos e evidências no PubMed...",
    search_clinical_knowledge: "Consultando base de conhecimento clínico e protocolos...",
    get_daily_appointments: "Consultando agenda e atendimentos...",
    search_patients: "Buscando dados de pacientes...",
    get_patient_history: "Carregando histórico clínico do paciente...",
    search_exercises: "Buscando exercícios na biblioteca...",
    schedule_session: "Criando agendamento no sistema...",
  };

  for (let turn = 0; turn < maxTurns; turn++) {
    const reply = await callModel(messages);
    const hasContent = Boolean(reply.content && reply.content.trim());
    const isDegenerate = isDegenerateResponse(reply.content);

    if (hasContent && !isDegenerate) {
      lastContent = reply.content!;
    }

    if (!reply.toolCalls || reply.toolCalls.length === 0) {
      if (isDegenerate || !hasContent) {
        if (toolResults.length > 0) {
          return { answer: buildStructuredFallback(executed, toolResults), toolCalls: executed };
        }
        return {
          answer: lastContent || "Não foi possível concluir a geração da resposta. Tente novamente.",
          toolCalls: executed,
        };
      }
      return { answer: reply.content ?? lastContent, toolCalls: executed };
    }

    // Append the assistant turn that requested the tools (OpenAI threading).
    messages.push({
      role: "assistant",
      content: reply.content ?? "",
      tool_calls: reply.rawToolCalls,
    });

    for (const call of reply.toolCalls) {
      executed.push(call);
      const statusLabel = TOOL_STATUS_LABELS[call.name] || `Executando ${call.name}...`;
      if (onStatus) {
        try {
          await onStatus(statusLabel);
        } catch {}
      }

      const tool = tools.find((t) => t.name === call.name);
      let result: unknown;
      if (!tool) {
        result = { error: `Ferramenta desconhecida: ${call.name}` };
      } else {
        const parsed = tool.parameters.safeParse(call.arguments);
        if (!parsed.success) {
          result = { error: `Args inválidos: ${parsed.error.message}` };
        } else {
          try {
            result = await tool.execute(ctx, parsed.data as Record<string, unknown>);
          } catch (e) {
            result = { error: String((e as Error)?.message ?? e) };
          }
        }
      }
      toolResults.push({ name: call.name, result });
      messages.push({
        role: "tool",
        name: call.name,
        tool_call_id: call.id,
        content: JSON.stringify(result),
      });
    }

    if (onStatus) {
      try {
        await onStatus("Sintetizando resposta clínica...");
      } catch {}
    }
  }

  if (isDegenerateResponse(lastContent) || !lastContent) {
    if (toolResults.length > 0) {
      return { answer: buildStructuredFallback(executed, toolResults), toolCalls: executed };
    }
  }

  return { answer: lastContent || "Não foi possível concluir.", toolCalls: executed };
}


