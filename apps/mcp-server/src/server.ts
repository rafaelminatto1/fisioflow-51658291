import { McpAgent } from "agents/mcp";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { searchEvidence, searchEvidenceSchema } from "./tools/searchEvidence";
import { searchExercises, searchExercisesSchema } from "./tools/searchExercises";
import { getPatientHistory, getPatientHistorySchema } from "./tools/getPatientHistory";
import { scheduleSession, scheduleSessionSchema } from "./tools/scheduleSession";
import { getDashboardKpis, getDashboardKpisSchema } from "./tools/getDashboardKpis";
import { predictChurnRisk, predictChurnRiskSchema } from "./tools/predictChurnRisk";

export interface Env {
  FISIOFLOW_API_URL: string;
  MCP_OBJECT: DurableObjectNamespace;
}

type Props = { token: string };

export class FisioFlowMCP extends McpAgent<Env, unknown, Props> {
  server = new McpServer({ name: "fisioflow", version: "1.1.0" });

  async init() {
    const apiUrl = this.env.FISIOFLOW_API_URL;
    const token = () => this.props?.token ?? "";
    const ok = (data: unknown) => ({
      content: [{ type: "text" as const, text: JSON.stringify(data) }],
    });
    const err = (e: unknown) => ({
      isError: true,
      content: [{ type: "text" as const, text: String((e as Error)?.message ?? e) }],
    });

    this.server.tool(
      "search_evidence",
      "Busca evidência científica (PubMed) no FisioFlow.",
      searchEvidenceSchema.shape,
      async (a) => {
        try {
          return ok(await searchEvidence(apiUrl, token(), a));
        } catch (e) {
          return err(e);
        }
      },
    );

    this.server.tool(
      "search_exercises",
      "Busca exercícios na biblioteca do FisioFlow.",
      searchExercisesSchema.shape,
      async (a) => {
        try {
          return ok(await searchExercises(apiUrl, token(), a));
        } catch (e) {
          return err(e);
        }
      },
    );

    this.server.tool(
      "get_patient_history",
      "Histórico do paciente (dados + sessões).",
      getPatientHistorySchema.shape,
      async (a) => {
        try {
          return ok(await getPatientHistory(apiUrl, token(), a));
        } catch (e) {
          return err(e);
        }
      },
    );

    this.server.tool(
      "schedule_session",
      "Agenda uma sessão/consulta para um paciente.",
      scheduleSessionSchema.shape,
      async (a) => {
        try {
          return ok(await scheduleSession(apiUrl, token(), a));
        } catch (e) {
          return err(e);
        }
      },
    );

    this.server.tool(
      "get_dashboard_kpis",
      "Retorna KPIs do dashboard com métricas operacionais, clínicas e financeiras, incluindo benchmarks de mercado.",
      getDashboardKpisSchema.shape,
      async (a) => {
        try {
          return ok(await getDashboardKpis(apiUrl, token(), a));
        } catch (e) {
          return err(e);
        }
      },
    );

    this.server.tool(
      "predict_churn_risk",
      "Prediz o risco de abandono (churn) de um paciente com base em frequência, faltas e padrões de engajamento. Retorna score 0-100, nível de risco e recomendações acionáveis.",
      predictChurnRiskSchema.shape,
      async (a) => {
        try {
          return ok(await predictChurnRisk(apiUrl, token(), a));
        } catch (e) {
          return err(e);
        }
      },
    );
  }
}

