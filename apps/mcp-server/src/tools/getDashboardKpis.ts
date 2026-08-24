import { z } from "zod";
import { fetchApi } from "../apiClient";

export const getDashboardKpisSchema = z.object({
  period: z.enum(["today", "week", "month", "quarter"]).optional(),
});
export type GetDashboardKpisArgs = z.infer<typeof getDashboardKpisSchema>;

export async function getDashboardKpis(apiUrl: string, token: string, args: GetDashboardKpisArgs) {
  const qs = new URLSearchParams();
  if (args.period) qs.set("period", args.period);
  const metrics = await fetchApi<Record<string, unknown>>(apiUrl, token, `/api/analytics/dashboard?${qs.toString()}`);
  const pendingCounts = await fetchApi<Record<string, number>>(apiUrl, token, `/api/patients/pending-counts`);
  return {
    metrics,
    pendingCounts,
    benchmarks: {
      visitsPerEpisode: { value: 7.4, source: "Industry average" },
      rebookingRate: { value: 0.80, source: "hmdg.co.uk median" },
      treatmentCompletionRate: { value: 0.70, source: "68-72% benchmark" },
      sustainableProductivity: { range: [0.75, 0.85], source: "proactivechart.com" },
      sameDayDocumentation: { value: 0.95, source: "High-performance benchmark" },
    },
  };
}
