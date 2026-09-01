export type CampaignStatus =
  | "draft"
  | "queued"
  | "processing"
  | "completed"
  | "failed"
  | "paused"
  | "cancelled";

export type CampaignSourceType = "csv" | "filtered" | "manual";

export interface CampaignFilterConfig {
  filters?: Array<{
    id: string;
    field: string;
    operator: string;
    value: string;
  }>;
}

export type RecipientStatus =
  | "pending"
  | "queued"
  | "sent"
  | "delivered"
  | "read"
  | "failed"
  | "skipped_opt_out";

export interface TemplateVariable {
  key: string;
  label: string;
  required?: boolean;
  source?: "patient" | "manual" | "custom";
}

export interface WhatsAppTemplate {
  id: string;
  name: string;
  template_key: string;
  content: string;
  variables: string[];
  category: string;
  status: string;
  language: string;
  is_local?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface WhatsAppCampaign {
  id: string;
  name: string;
  description: string | null;
  template_key: string;
  template_name: string;
  template_variables: Record<string, unknown>;
  source_type: CampaignSourceType;
  source_config: Record<string, unknown>;
  status: CampaignStatus;
  total_recipients: number;
  sent_count: number;
  failed_count: number;
  pending_count: number;
  rate_limit_per_second: number;
  batch_size: number;
  scheduled_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  paused_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CampaignWithStats extends WhatsAppCampaign {
  status_counts: Record<string, number>;
  error_samples: CampaignRecipientError[];
}

export interface CampaignRecipient {
  id: string;
  campaign_id: string;
  organization_id: string;
  patient_id: string | null;
  phone_e164: string;
  variables: Record<string, unknown>;
  status: RecipientStatus;
  meta_message_id: string | null;
  meta_status_code: number | null;
  error_message: string | null;
  queued_at: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  failed_at: string | null;
  batch_index: number;
  retry_count: number;
}

export interface CampaignRecipientError {
  id: string;
  phone_e164: string;
  status: RecipientStatus;
  error_message: string | null;
  failed_at: string | null;
}

export interface CampaignAnalytics {
  total: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  skipped: number;
  pending: number;
  avg_send_delay_seconds: number | null;
  avg_delivery_seconds: number | null;
}

export interface CampaignValidation {
  valid: boolean;
  opted_out_count: number;
  missing_variables_count: number;
  missing_variables_sample: Array<{
    id: string;
    phone_e164: string;
    variables: Record<string, unknown>;
  }>;
}

export interface CreateCampaignRequest {
  name: string;
  description?: string;
  template_key: string;
  template_variables?: Record<string, unknown>;
  source_type: CampaignSourceType;
  source_config: Record<string, unknown>;
  rate_limit_per_second?: number;
  batch_size?: number;
  scheduled_at?: string;
}

export interface CampaignProgressUpdate {
  type: "whatsapp_campaign_progress";
  campaignId: string;
  status: CampaignStatus;
  total?: number;
  sent?: number;
  failed?: number;
  pending?: number;
  batch_sent?: number;
  batch_failed?: number;
}

export interface CsvColumnMapping {
  phone: string;
  name?: string;
  patientId?: string;
  extraFields?: Record<string, string>;
}

export interface CsvParseResult {
  total_rows: number;
  valid_rows: number;
  skipped_rows: number;
  columns: string[];
  preview: Array<Record<string, string>>;
  errors: Array<{ row: number; message: string }>;
}

export type MetaTemplateCategory = "MARKETING" | "UTILITY" | "AUTHENTICATION";
export type MetaTemplateType = "STANDARD" | "CATALOG" | "FLOWS" | "ORDER_DETAILS" | "CALL_PERMISSIONS";
export type MetaHeaderType = "NONE" | "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT" | "LOCATION";
export type MetaButtonType = "QUICK_REPLY" | "URL" | "PHONE_NUMBER" | "COPY_CODE" | "FLOW";

export interface MetaTemplateButton {
  type: MetaButtonType;
  text: string;
  url?: string;
  phone_number?: string;
  example?: string[];
  coupon_code?: string;
}

export interface MetaTemplateCreatePayload {
  name: string;
  category: MetaTemplateCategory;
  template_type?: MetaTemplateType;
  language: string;
  variable_type?: "NUMBER" | "NAME";
  header?: {
    type: "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT" | "LOCATION";
    text?: string;
    exampleText?: string[];
    exampleHandle?: string[];
  };
  headerText?: string;
  body: string;
  bodyExample?: string[];
  footer?: string;
  buttons?: MetaTemplateButton[];
  message_send_ttl_seconds?: number;
}

export interface TemplateMetrics {
  total_recipients: number;
  total_sent: number;
  total_delivered: number;
  total_read: number;
  total_failed: number;
  delivery_rate: number;
  read_rate: number;
}

export interface SingleSendPayload {
  phone: string;
  template_name: string;
  language?: string;
  variables?: Record<string, string> | string[];
  header_media_id?: string;
  header_media_url?: string;
  header_type?: "video" | "image" | "document";
  name?: string;
  template_text?: string;
  buttons?: Array<{ type?: string; title?: string; text?: string }>;
}