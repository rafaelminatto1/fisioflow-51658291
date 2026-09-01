import { request } from "@/api/v2/base";
import { unwrapData } from "@/lib/api/unwrapData";

import type {
  WhatsAppCampaign,
  CampaignWithStats,
  CampaignRecipient,
  CampaignAnalytics,
  CampaignValidation,
  WhatsAppTemplate,
  CampaignProgressUpdate,
  RecipientStatus,
  CampaignStatus,
  CampaignSourceType,
  CreateCampaignRequest,
  SingleSendPayload,
  TemplateMetrics,
} from "@/types/whatsappCampaigns";

export type {
  WhatsAppCampaign,
  CampaignWithStats,
  CampaignRecipient,
  CampaignAnalytics,
  CampaignValidation,
  WhatsAppTemplate,
  CampaignProgressUpdate,
  RecipientStatus,
  CampaignStatus,
  CampaignSourceType,
  CreateCampaignRequest,
  SingleSendPayload,
  TemplateMetrics,
};

export const whatsappCampaignsApi = {
  list: async (status?: string) => {
    const qs = status ? `?status=${encodeURIComponent(status)}` : "";
    const res = await request<WhatsAppCampaign[] | { data: WhatsAppCampaign[] }>(`/api/whatsapp/campaigns${qs}`);
    return unwrapData(res);
  },

  get: async (id: string) => {
    const res = await request<CampaignWithStats | { data: CampaignWithStats }>(`/api/whatsapp/campaigns/${id}`);
    return unwrapData(res);
  },

  create: async (data: CreateCampaignRequest) => {
    const res = await request<WhatsAppCampaign | { data: WhatsAppCampaign }>("/api/whatsapp/campaigns", {
      method: "POST",
      body: JSON.stringify(data),
    });
    return unwrapData(res);
  },

  update: async (id: string, data: Partial<CreateCampaignRequest>) => {
    const res = await request<WhatsAppCampaign | { data: WhatsAppCampaign }>(`/api/whatsapp/campaigns/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
    return unwrapData(res);
  },

  delete: async (id: string) => {
    const res = await request<{ ok: boolean } | { data: { ok: boolean } }>(`/api/whatsapp/campaigns/${id}`, {
      method: "DELETE",
    });
    return unwrapData(res);
  },

  send: async (id: string) => {
    const res = await request<WhatsAppCampaign & { total_recipients: number } | { data: WhatsAppCampaign & { total_recipients: number } }>(
      `/api/whatsapp/campaigns/${id}/send`,
      { method: "POST" },
    );
    return unwrapData(res);
  },

  validate: async (id: string) => {
    const res = await request<CampaignValidation | { data: CampaignValidation }>(
      `/api/whatsapp/campaigns/${id}/validate`,
      { method: "POST" },
    );
    return unwrapData(res);
  },

  getRecipients: async (id: string, params?: { status?: string; limit?: number; offset?: number }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set("status", params.status);
    if (params?.limit) qs.set("limit", String(params.limit));
    if (params?.offset) qs.set("offset", String(params.offset));

    const res = await request<CampaignRecipient[] | { data: CampaignRecipient[] }>(
      `/api/whatsapp/campaigns/${id}/recipients?${qs.toString()}`,
    );
    return unwrapData(res);
  },

  retryFailed: async (id: string) => {
    const res = await request<{ retried: number; campaign_status: string } | { data: { retried: number; campaign_status: string } }>(
      `/api/whatsapp/campaigns/${id}/recipients/retry-failed`,
      { method: "POST" },
    );
    return unwrapData(res);
  },

  analytics: async (id: string) => {
    const res = await request<CampaignAnalytics | { data: CampaignAnalytics }>(
      `/api/whatsapp/campaigns/${id}/analytics`,
    );
    return unwrapData(res);
  },

  /** Otimização C: Preview Streaming - Estatísticas rápidas da campanha */
  getPreviewStats: async (id: string) => {
    const res = await request<{
      valid: number;
      total: number;
      estimatedCost: number;
      estimatedTimeMinutes: number;
      completionPercent: number;
      statusCounts: Record<string, number>;
    } | { data: any }>(
      `/api/whatsapp/campaigns/${id}/preview/stats`,
    );
    return unwrapData(res);
  },

  getTemplates: async () => {
    const res = await request<WhatsAppTemplate[] | { data: WhatsAppTemplate[] }>(
      "/api/whatsapp/campaigns/templates",
    );
    return unwrapData(res);
  },

  getLiveTemplates: async () => {
    const res = await request<WhatsAppTemplate[] | { data: WhatsAppTemplate[] }>(
      "/api/whatsapp/campaigns/templates/live",
    );
    return unwrapData(res);
  },

  getTemplate: async (id: string) => {
    const res = await request<WhatsAppTemplate | { data: WhatsAppTemplate }>(
      `/api/whatsapp/campaigns/templates/${id}`,
    );
    return unwrapData(res);
  },

  sendSingle: async (payload: {
    phone: string;
    template_name: string;
    language?: string;
    variables?: Record<string, string> | string[];
    header_media_id?: string;
    header_media_url?: string;
    header_type?: "video" | "image" | "document";
  }) => {
    const res = await request<{ data: unknown; success: boolean } | { error: string }>(
      "/api/whatsapp/campaigns/send-single",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
    return unwrapData(res);
  },

  getTemplateMetrics: async () => {
    const res = await request<
      | Record<string, {
          total_recipients: number;
          total_sent: number;
          total_delivered: number;
          total_read: number;
          total_failed: number;
          delivery_rate: number;
          read_rate: number;
        }>
      | {
          data: Record<
            string,
            {
              total_recipients: number;
              total_sent: number;
              total_delivered: number;
              total_read: number;
              total_failed: number;
              delivery_rate: number;
              read_rate: number;
            }
          >;
        }
    >("/api/whatsapp/campaigns/templates/metrics");
    return unwrapData(res);
  },

  createMetaTemplate: async (payload: Record<string, unknown>) => {
    const res = await request<{ data: unknown }>("/api/whatsapp/templates", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return unwrapData(res);
  },
};

