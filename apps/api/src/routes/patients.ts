import { Hono } from 'hono';
import { eq, and, sql, desc, or } from 'drizzle-orm';
import { exerciseProtocols, patientProtocols, patients, sessions } from '@fisioflow/db';
import type { Env } from '../types/env';
import { requireAuth, type AuthVariables } from '../lib/auth';
import type { CustomVariables } from '../middleware/requestId';
import { createDb, createPool } from '../lib/db';
import { upsertContact, logContactActivity } from '../lib/contacts';
import { withTenant } from '../lib/db-utils';
import { stripHtml } from '../lib/stripHtml';
import { triggerBackgroundEvent } from '../lib/backgroundEvents';
import { registerPatientClinicalDetailRoutes } from './patients/clinical-details';
import { isUuid } from '../lib/validators';
import {
  JANELA_ATIVO_DIAS,
  PATIENT_PENDING_FILTERS,
  PATIENT_PENDING_FILTER_KEYS,
  STATUS_FUTURO,
  buildPatientPendingCountsSql,
  isPatientPendingFilterKey,
  patientPendingFilterClause,
} from '../lib/clinical/patientPendingFilters';
import {
  type DbRow,
  type PatientPayload,
  trimmedString,
  nullableString,
  nullableBoolean,
  nullableNumber,
  parseJsonObject,
} from './patients/shared';
import { z } from 'zod';

const app = new Hono<{ Bindings: Env; Variables: AuthVariables & CustomVariables }>();

const createPatientProtocolSchema = z.object({
  protocolId: z.string().uuid(),
  // Qual patologia do paciente este protocolo trata. Opcional: nem toda
  // atribuição nasce de um diagnóstico registrado.
  pathologyId: z.string().uuid().optional().nullable(),
  startDate: z.string().date().optional(),
  currentPhase: z.string().trim().max(250).optional().nullable(),
  notes: z.string().trim().max(5000).optional().nullable(),
});

const updatePatientProtocolSchema = z
  .object({
    status: z.enum(['active', 'paused', 'completed', 'cancelled']).optional(),
    progress: z.number().int().min(0).max(100).optional(),
    currentPhase: z.string().trim().max(250).optional().nullable(),
    pathologyId: z.string().uuid().optional().nullable(),
    notes: z.string().trim().max(5000).optional().nullable(),
    endDate: z.string().date().optional().nullable(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Nenhuma alteração informada');

// Removed tableColumnsCache and helpers as we shift to Drizzle ORM

/** Extracts a user-friendly message from Neon/Postgres DB errors. */
function dbErrorResponse(error: unknown): {
  message: string;
  status: 409 | 500;
} {
  const err = error as any;
  // NeonDbError exposes Postgres error code in `err.code`
  if (err?.code === '23505') {
    const constraint: string = err.constraint ?? '';
    if (constraint.includes('email')) {
      return {
        message: 'Já existe um paciente com este e-mail nesta clínica.',
        status: 409,
      };
    }
    if (constraint.includes('cpf')) {
      return { message: 'Já existe um paciente com este CPF.', status: 409 };
    }
    return {
      message: 'Registro duplicado: já existe um paciente com esses dados.',
      status: 409,
    };
  }
  const raw = err instanceof Error ? err.message : 'Erro desconhecido';
  return { message: raw, status: 500 };
}

function normalizeGenderToDb(value: unknown): string | null {
  const normalized = trimmedString(value)?.toLowerCase();
  if (!normalized) return null;
  if (['m', 'masculino', 'male', 'homem'].includes(normalized)) return 'M';
  if (['f', 'feminino', 'female', 'mulher'].includes(normalized)) return 'F';
  if (['o', 'outro', 'other', 'nao informado', 'não informado'].includes(normalized)) return 'O';
  return normalized.toUpperCase();
}

function normalizeGenderFromDb(value: unknown): 'masculino' | 'feminino' | 'outro' | null {
  const normalized = trimmedString(value)?.toLowerCase();
  if (!normalized) return null;
  if (['m', 'masculino', 'male', 'homem'].includes(normalized)) return 'masculino';
  if (['f', 'feminino', 'female', 'mulher'].includes(normalized)) return 'feminino';
  return 'outro';
}

function normalizePatientStatus(value: unknown): string {
  const normalized = trimmedString(value)?.toLowerCase();
  if (!normalized) return 'Inicial';
  if (['active', 'ativo', 'em tratamento', 'em_tratamento', 'in_progress'].includes(normalized)) {
    return 'Em Tratamento';
  }
  if (['initial', 'inicial', 'novo', 'new'].includes(normalized)) {
    return 'Inicial';
  }
  if (['recuperacao', 'recuperação', 'recovery'].includes(normalized)) {
    return 'Recuperação';
  }
  if (['concluido', 'concluído', 'completed', 'complete'].includes(normalized)) {
    return 'Concluído';
  }
  if (['alta', 'discharged'].includes(normalized)) {
    return 'Alta';
  }
  if (['arquivado', 'archived'].includes(normalized)) {
    return 'Arquivado';
  }
  return trimmedString(value) ?? 'Inicial';
}

function _jsonbTextToString(value: unknown): string | undefined {
  if (value == null) return undefined;
  if (typeof value === 'string') return value;
  if (typeof value === 'object') {
    const text = (value as Record<string, unknown>).text;
    return text != null ? String(text) : undefined;
  }
  return undefined;
}

function normalizeTextArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => trimmedString(item)).filter((item): item is string => Boolean(item));
  }

  if (typeof value === 'string') {
    const normalized = value.trim();
    if (!normalized) return [];

    if (normalized.startsWith('[') || normalized.startsWith('{')) {
      try {
        const parsed = JSON.parse(normalized.replace(/^\{/, '[').replace(/\}$/, ']')) as unknown;
        if (Array.isArray(parsed)) {
          return parsed
            .map((item) => trimmedString(item))
            .filter((item): item is string => Boolean(item));
        }
      } catch {
        // Fall through to CSV parsing.
      }
    }

    return normalized
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

function parseStringArrayInput(value: unknown): string[] | null {
  if (value === undefined) return null;
  return normalizeTextArray(value);
}

function deriveIsActive(body: PatientPayload): boolean {
  const explicit = nullableBoolean(body.is_active ?? body.isActive);
  if (explicit !== null) return explicit;

  const status = trimmedString(body.status)?.toLowerCase();
  if (!status) return true;
  if (
    ['inactive', 'inativo', 'archived', 'arquivado', 'deleted', 'excluido', 'excluído'].includes(
      status
    )
  ) {
    return false;
  }
  return true;
}

function buildAddressPayload(body: PatientPayload): Record<string, unknown> | null {
  const address = trimmedString(body.address);
  const city = trimmedString(body.city);
  const state = trimmedString(body.state);
  const zipCode = trimmedString(body.zip_code ?? body.zipCode);
  const number = trimmedString(body.address_number ?? body.number);
  const complement = trimmedString(body.address_complement ?? body.complement);
  const neighborhood = trimmedString(body.neighborhood);

  if (!address && !city && !state && !zipCode && !number && !complement && !neighborhood) {
    return null;
  }

  return {
    street: address ?? null,
    city: city ?? null,
    state: state ?? null,
    cep: zipCode ?? null,
    number: number ?? null,
    complement: complement ?? null,
    neighborhood: neighborhood ?? null,
  };
}

function buildEmergencyContactPayload(body: PatientPayload): Record<string, unknown> | null {
  const name = trimmedString(body.emergency_contact ?? body.emergencyContact);
  const phone = trimmedString(body.emergency_phone ?? body.emergencyPhone);
  const relationship = trimmedString(
    body.emergency_contact_relationship ?? body.emergencyContactRelationship
  );

  if (!name && !phone && !relationship) return null;

  return {
    name: name ?? null,
    phone: phone ?? null,
    relationship: relationship ?? null,
  };
}

function buildInsurancePayload(body: PatientPayload): Record<string, unknown> | null {
  const provider = trimmedString(
    body.health_insurance ?? body.insurance_plan ?? body.insurancePlan
  );
  const plan = trimmedString(body.plan);
  const cardNumber = trimmedString(body.insurance_number ?? body.insuranceNumber);
  const validUntil = trimmedString(body.insurance_validity ?? body.insuranceValidity);

  if (!provider && !plan && !cardNumber && !validUntil) return null;

  return {
    provider: provider ?? null,
    plan: plan ?? null,
    cardNumber: cardNumber ?? null,
    validUntil: validUntil ?? null,
  };
}

function normalizePatientRow(row: DbRow) {
  // Drizzle ORM returns camelCase keys; raw SQL returns snake_case — support both
  const id = row.id ?? row.ID;
  const fullName = row.fullName ?? row.full_name ?? row.name;
  const orgId = row.organizationId ?? row.organization_id;
  const phone = row.phone;
  const phoneSecondary = row.phoneSecondary ?? row.phone_secondary;
  const photoUrl = row.photoUrl ?? row.photo_url;
  const profileId = row.profileId ?? row.profile_id;
  const userId = row.userId ?? row.user_id;
  const referredBy = row.referredBy ?? row.referred_by;
  const professionalId = row.professionalId ?? row.professional_id;
  const professionalName = row.professionalName ?? row.professional_name;
  const isActive = row.isActive ?? row.is_active;
  const mainCondition = row.mainCondition ?? row.main_condition;
  const bloodType = row.bloodType ?? row.blood_type;
  const weightKg = row.weightKg ?? row.weight_kg;
  const heightCm = row.heightCm ?? row.height_cm;
  const maritalStatus = row.maritalStatus ?? row.marital_status;
  const educationLevel = row.educationLevel ?? row.education_level;
  const sessionValue = row.sessionValue ?? row.session_value;
  const consentData = row.consentData ?? row.consent_data;
  const consentImage = row.consentImage ?? row.consent_image;
  const incompleteReg = row.incompleteRegistration ?? row.incomplete_registration;
  const careProfiles = normalizeTextArray(row.careProfiles ?? row.care_profiles);
  const sportsPracticed = normalizeTextArray(row.sportsPracticed ?? row.sports_practiced);
  const therapyFocuses = normalizeTextArray(row.therapyFocuses ?? row.therapy_focuses);
  const allergiesGeneral = normalizeTextArray(row.allergiesGeneral ?? row.allergies_general);
  const allergiesMedicines = normalizeTextArray(row.allergiesMedicines ?? row.allergies_medicines);
  const medicationsInUse = normalizeTextArray(row.medicationsInUse ?? row.medications_in_use);
  const pathologiesActive = normalizeTextArray(row.pathologiesActive ?? row.pathologies_active);
  const alerts = normalizeTextArray(row.alerts);
  const birthDate = row.birthDate ?? row.birth_date ?? row.legacyDateOfBirth ?? row.date_of_birth;
  const createdAt = row.createdAt ?? row.created_at;
  const updatedAt = row.updatedAt ?? row.updated_at;
  const rawEmergencyContact = row.emergencyContact ?? row.emergency_contact;
  const rawInsurance = row.insurance;

  const address = parseJsonObject(row.address);
  const emergencyContact = parseJsonObject(rawEmergencyContact);
  const insurance = parseJsonObject(rawInsurance);

  const name = trimmedString(fullName as string) ?? 'Sem nome';

  return {
    id: id ? String(id) : undefined,
    name,
    full_name: name,
    organization_id: trimmedString(orgId as string) ?? '',
    organizationId: trimmedString(orgId as string) ?? '',
    phone: trimmedString(phone as string) ?? null,
    phone_secondary: trimmedString(phoneSecondary as string) ?? null,
    email: trimmedString(row.email as string) ?? null,
    cpf: trimmedString(row.cpf as string) ?? null,
    rg: trimmedString(row.rg as string) ?? null,
    photo_url: trimmedString(photoUrl as string) ?? null,
    profile_id: trimmedString(profileId as string) ?? null,
    user_id: trimmedString(userId as string) ?? null,
    referred_by: trimmedString(referredBy as string) ?? null,
    professional_id: trimmedString(professionalId as string) ?? null,
    professional_name: trimmedString(professionalName as string) ?? null,
    birth_date: birthDate ? String(birthDate) : null,
    gender: normalizeGenderFromDb(row.gender),
    nickname: trimmedString(row.nickname as string) ?? null,
    social_name: trimmedString((row.social_name ?? row.socialName) as string) ?? null,
    address: trimmedString((address?.street ?? row.address) as string) ?? null,
    city: trimmedString((address?.city ?? row.city) as string) ?? null,
    state: trimmedString((address?.state ?? row.state) as string) ?? null,
    zip_code: trimmedString((address?.cep ?? row.zip_code) as string) ?? null,
    emergency_contact:
      trimmedString((emergencyContact?.name ?? rawEmergencyContact) as string) ?? null,
    emergency_contact_relationship:
      trimmedString(
        (emergencyContact?.relationship ?? row.emergency_contact_relationship) as string
      ) ?? null,
    emergency_phone:
      trimmedString((emergencyContact?.phone ?? row.emergency_phone) as string) ?? null,
    health_insurance:
      trimmedString((insurance?.provider ?? row.health_insurance) as string) ?? null,
    insurance_number:
      trimmedString((insurance?.cardNumber ?? row.insurance_number) as string) ?? null,
    origin: trimmedString(row.origin as string) ?? null,
    referredBy: trimmedString(referredBy as string) ?? null,
    professionalId: trimmedString(professionalId as string) ?? null,
    professionalName: trimmedString(professionalName as string) ?? null,
    care_profiles: careProfiles,
    careProfiles,
    sports_practiced: sportsPracticed,
    sportsPracticed,
    therapy_focuses: therapyFocuses,
    therapyFocuses,
    allergies_general: allergiesGeneral,
    allergiesGeneral,
    allergies_medicines: allergiesMedicines,
    allergiesMedicines,
    medications_in_use: medicationsInUse,
    medicationsInUse,
    pathologies_active: pathologiesActive,
    pathologiesActive,
    alerts,
    payer_model: trimmedString((row.payer_model ?? row.payerModel) as string) ?? null,
    payerModel: trimmedString((row.payer_model ?? row.payerModel) as string) ?? null,
    partner_company_name:
      trimmedString((row.partner_company_name ?? row.partnerCompanyName) as string) ?? null,
    partnerCompanyName:
      trimmedString((row.partner_company_name ?? row.partnerCompanyName) as string) ?? null,
    partnership_id: trimmedString((row.partnership_id ?? row.partnershipId) as string) ?? null,
    partnershipId: trimmedString((row.partnership_id ?? row.partnershipId) as string) ?? null,
    partnership_role:
      trimmedString((row.partnership_role ?? row.partnershipRole) as string) ?? null,
    partnershipRole: trimmedString((row.partnership_role ?? row.partnershipRole) as string) ?? null,
    main_condition: trimmedString(mainCondition as string) ?? null,
    mainCondition: trimmedString(mainCondition as string) ?? null,
    profession: trimmedString(row.profession as string) ?? null,
    observations: trimmedString((row.observations ?? row.notes) as string) ?? null,
    status: trimmedString(row.status as string) ?? 'Inicial',
    progress: nullableNumber(row.progress) ?? 0,
    blood_type: trimmedString(bloodType as string) ?? null,
    weight_kg: nullableNumber(weightKg),
    height_cm: nullableNumber(heightCm),
    marital_status: trimmedString(maritalStatus as string) ?? null,
    education_level: trimmedString(educationLevel as string) ?? null,
    session_value: nullableNumber(sessionValue),
    consent_data: consentData !== false,
    consent_image: Boolean(consentImage),
    incomplete_registration: Boolean(incompleteReg),
    is_active: isActive !== false,
    isActive: isActive !== false,
    created_at: createdAt ? String(createdAt) : new Date().toISOString(),
    updated_at: updatedAt ? String(updatedAt) : new Date().toISOString(),
    createdAt: createdAt ? String(createdAt) : new Date().toISOString(),
    updatedAt: updatedAt ? String(updatedAt) : new Date().toISOString(),
  };
}

function buildPatientWritePayload(
  body: PatientPayload,
  organizationId: string,
  isCreate: boolean
): Partial<typeof patients.$inferInsert> {
  const payload: any = {};

  if (isCreate) {
    payload.organizationId = organizationId;
  }

  if (body.full_name !== undefined || body.name !== undefined) {
    payload.fullName = trimmedString(body.full_name ?? body.name) ?? '';
  }

  if (body.email !== undefined) {
    payload.email = nullableString(body.email);
  }
  if (body.phone !== undefined || isCreate) {
    payload.phone = nullableString(body.phone) ?? (isCreate ? '' : null);
  }
  if (body.phone_secondary !== undefined) {
    payload.phoneSecondary = nullableString(body.phone_secondary);
  }
  if (body.cpf !== undefined) {
    payload.cpf = nullableString(body.cpf);
  }
  if (body.rg !== undefined) {
    payload.rg = nullableString(body.rg);
  }
  if (body.birth_date !== undefined) {
    payload.birthDate = nullableString(body.birth_date);
  }
  if (body.gender !== undefined) {
    payload.gender = normalizeGenderToDb(body.gender) as any;
  }
  if (body.nickname !== undefined) {
    payload.nickname = nullableString(body.nickname);
  }
  if (body.social_name !== undefined || body.socialName !== undefined) {
    payload.socialName = nullableString(body.social_name ?? body.socialName);
  }

  // Address, Emergency Contact, Insurance are stored as JSONB in Drizzle/Postgres
  if (['address', 'city', 'state', 'zip_code'].some((key) => body[key] !== undefined)) {
    payload.address = buildAddressPayload(body);
  }
  if (
    ['emergency_contact', 'emergency_phone', 'emergency_contact_relationship'].some(
      (key) => body[key] !== undefined
    )
  ) {
    payload.emergencyContact = buildEmergencyContactPayload(body);
  }
  if (
    ['health_insurance', 'insurance_plan', 'insurance_number', 'insurance_validity'].some(
      (key) => body[key] !== undefined
    )
  ) {
    payload.insurance = buildInsurancePayload(body);
  }

  if (body.main_condition !== undefined) {
    payload.mainCondition = nullableString(body.main_condition);
  }
  if (body.profession !== undefined) {
    payload.profession = nullableString(body.profession);
  }
  if (body.observations !== undefined) {
    payload.observations = nullableString(body.observations);
    payload.notes = nullableString(body.observations);
  }

  if (body.status !== undefined || isCreate) {
    payload.status = normalizePatientStatus(body.status);
  }
  if (body.is_active !== undefined || body.status !== undefined || isCreate) {
    payload.isActive = deriveIsActive(body);
  }
  if (body.progress !== undefined || isCreate) {
    payload.progress = nullableNumber(body.progress) ?? 0;
  }

  if (body.blood_type !== undefined) {
    payload.bloodType = nullableString(body.blood_type);
  }
  if (body.weight_kg !== undefined) {
    payload.weightKg = nullableNumber(body.weight_kg)?.toString(); // numeric in drizzle is often string
  }
  if (body.height_cm !== undefined) {
    payload.heightCm = nullableNumber(body.height_cm)?.toString();
  }
  if (body.marital_status !== undefined) {
    payload.maritalStatus = nullableString(body.marital_status);
  }
  if (body.education_level !== undefined) {
    payload.educationLevel = nullableString(body.education_level);
  }
  if (body.consent_data !== undefined) {
    payload.consentData = nullableBoolean(body.consent_data);
  }
  if (body.consent_image !== undefined) {
    payload.consentImage = nullableBoolean(body.consent_image);
  }
  if (body.incomplete_registration !== undefined) {
    payload.incompleteRegistration = nullableBoolean(body.incomplete_registration);
  }

  if (body.origin !== undefined) {
    payload.origin = nullableString(body.origin);
  }
  if (body.referred_by !== undefined) {
    payload.referredBy = nullableString(body.referred_by);
  }
  if (body.care_profiles !== undefined || body.careProfiles !== undefined) {
    payload.careProfiles = parseStringArrayInput(body.care_profiles ?? body.careProfiles);
  }
  if (body.sports_practiced !== undefined || body.sportsPracticed !== undefined) {
    payload.sportsPracticed = parseStringArrayInput(body.sports_practiced ?? body.sportsPracticed);
  }
  if (body.therapy_focuses !== undefined || body.therapyFocuses !== undefined) {
    payload.therapyFocuses = parseStringArrayInput(body.therapy_focuses ?? body.therapyFocuses);
  }
  if (body.payer_model !== undefined || body.payerModel !== undefined) {
    payload.payerModel = nullableString(body.payer_model ?? body.payerModel);
  }
  if (body.partner_company_name !== undefined || body.partnerCompanyName !== undefined) {
    payload.partnerCompanyName = nullableString(
      body.partner_company_name ?? body.partnerCompanyName
    );
  }
  if (body.partnership_id !== undefined || body.partnershipId !== undefined) {
    payload.partnershipId = nullableString(body.partnership_id ?? body.partnershipId);
  }
  if (body.partnership_role !== undefined || body.partnershipRole !== undefined) {
    payload.partnershipRole = nullableString(body.partnership_role ?? body.partnershipRole);
  }
  if (body.photo_url !== undefined) {
    payload.photoUrl = nullableString(body.photo_url);
  }
  if (body.session_value !== undefined) {
    payload.sessionValue = nullableNumber(body.session_value)?.toString();
  }

  payload.updatedAt = sql`now()`;
  if (isCreate) {
    payload.createdAt = sql`now()`;
  }

  return payload;
}

function normalizePatientDirectoryRow(row: DbRow) {
  const mainCondition = trimmedString(
    (row.mainCondition ?? row.main_condition ?? row.primaryPathology) as string
  );
  const primaryPathology = trimmedString(
    (row.primaryPathology ?? row.primary_pathology ?? row.mainCondition) as string
  );
  const pathologyNames = normalizeTextArray(row.pathologyNames ?? row.pathology_names);
  const activePathologyNames = normalizeTextArray(
    row.activePathologyNames ?? row.active_pathology_names
  );
  const pathologyStatuses = normalizeTextArray(row.pathologyStatuses ?? row.pathology_statuses);
  const activeProtocolName =
    trimmedString((row.activeProtocolName ?? row.active_protocol_name) as string) ?? null;
  const activeProtocolPhase =
    trimmedString((row.activeProtocolPhase ?? row.active_protocol_phase) as string) ?? null;
  const careProfiles = normalizeTextArray(row.careProfiles ?? row.care_profiles);
  const sportsPracticed = normalizeTextArray(row.sportsPracticed ?? row.sports_practiced);
  const therapyFocuses = normalizeTextArray(row.therapyFocuses ?? row.therapy_focuses);
  const classification = trimmedString(row.classification as string) ?? null;
  const financialStatus =
    trimmedString((row.financialStatus ?? row.financial_status) as string) ?? null;
  const lastAppointmentDate = row.lastAppointmentDate ?? row.last_appointment_date;
  const nextAppointmentDate = row.nextAppointmentDate ?? row.next_appointment_date;
  const sessionsCompleted = nullableNumber(row.sessionsCompleted ?? row.sessions_completed);
  const totalAppointments = nullableNumber(row.totalAppointments ?? row.total_appointments);
  const noShowCount = nullableNumber(row.noShowCount ?? row.no_show_count);
  const upcomingAppointmentsCount = nullableNumber(
    row.upcomingAppointmentsCount ?? row.upcoming_appointments_count
  );
  const openBalance = nullableNumber(row.openBalance ?? row.open_balance);
  const payerModel = trimmedString((row.payerModel ?? row.payer_model) as string) ?? null;
  const partnerCompanyName =
    trimmedString((row.partnerCompanyName ?? row.partner_company_name) as string) ?? null;
  const hasSurgery = Boolean(row.hasSurgery ?? row.has_surgery);
  const recentSurgery = Boolean(row.recentSurgery ?? row.recent_surgery);
  const base = normalizePatientRow({
    ...row,
    mainCondition: mainCondition ?? primaryPathology,
  });

  return {
    ...base,
    main_condition: mainCondition ?? primaryPathology,
    mainCondition: mainCondition ?? primaryPathology,
    primary_pathology: primaryPathology,
    primaryPathology,
    pathology_names: pathologyNames,
    pathologyNames,
    active_pathology_names: activePathologyNames,
    activePathologyNames,
    pathology_statuses: pathologyStatuses,
    pathologyStatuses,
    active_protocol_name: activeProtocolName,
    activeProtocolName,
    active_protocol_phase: activeProtocolPhase,
    activeProtocolPhase,
    care_profiles: careProfiles,
    careProfiles,
    sports_practiced: sportsPracticed,
    sportsPracticed,
    therapy_focuses: therapyFocuses,
    therapyFocuses,
    payer_model: payerModel,
    payerModel,
    partner_company_name: partnerCompanyName,
    partnerCompanyName,
    has_surgery: hasSurgery,
    hasSurgery,
    recent_surgery: recentSurgery,
    recentSurgery,
    classification,
    financial_status: financialStatus,
    financialStatus,
    sessions_completed: sessionsCompleted ?? 0,
    sessionsCompleted: sessionsCompleted ?? 0,
    total_appointments: totalAppointments ?? 0,
    totalAppointments: totalAppointments ?? 0,
    no_show_count: noShowCount ?? 0,
    noShowCount: noShowCount ?? 0,
    upcoming_appointments_count: upcomingAppointmentsCount ?? 0,
    upcomingAppointmentsCount: upcomingAppointmentsCount ?? 0,
    last_appointment_date: lastAppointmentDate ? String(lastAppointmentDate) : null,
    lastAppointmentDate: lastAppointmentDate ? String(lastAppointmentDate) : null,
    next_appointment_date: nextAppointmentDate ? String(nextAppointmentDate) : null,
    nextAppointmentDate: nextAppointmentDate ? String(nextAppointmentDate) : null,
    open_balance: openBalance ?? 0,
    openBalance: openBalance ?? 0,
  };
}

// Removed buildInsertStatement and buildUpdateStatement as we shift to Drizzle ORM

app.use('*', requireAuth);

app.get('/', async (c) => {
  const user = c.get('user');
  const pool = createPool(c.env);

  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    user.organizationId || ''
  );
  if (!user.organizationId || !isUUID) {
    return c.json({ data: [], total: 0 });
  }

  const search = trimmedString(c.req.query('search'));
  const requestedStatus = trimmedString(c.req.query('status'));
  const classification = trimmedString(c.req.query('classification'));
  const sortBy = trimmedString(c.req.query('sortBy'));
  const hasSurgery = c.req.query('hasSurgery') === 'true';
  const mainCondition = trimmedString(c.req.query('condition'));
  const pathologies = normalizeTextArray(c.req.queries('pathologies'));
  const pathologyStatus = trimmedString(c.req.query('pathologyStatus'));
  const careProfiles = normalizeTextArray(c.req.queries('careProfiles'));
  const sports = normalizeTextArray(c.req.queries('sports'));
  const therapyFocuses = normalizeTextArray(c.req.queries('therapyFocuses'));
  const paymentModel = trimmedString(c.req.query('paymentModel'));
  const financialStatus = trimmedString(c.req.query('financialStatus'));
  const origin = trimmedString(c.req.query('origin'));
  const partnerCompany = trimmedString(c.req.query('partnerCompany'));
  const incompleteRegistration = c.req.query('incompleteRegistration') === 'true';
  // Pendência clínica/operacional. O valor inválido é ignorado em vez de virar
  // 400: o parâmetro vem da URL da tela, e um link antigo não pode quebrar a
  // listagem inteira — pior desfecho seria a página em branco.
  const pendingRaw = trimmedString(c.req.query('pending'));
  const pending = isPatientPendingFilterKey(pendingRaw) ? pendingRaw : null;
  const isMinimal = c.req.query('minimal') === 'true';
  const limit = Math.min(
    200,
    Math.max(1, Number.parseInt(c.req.query('limit') ?? '100', 10) || 100)
  );
  const offset = Math.max(0, Number.parseInt(c.req.query('offset') ?? '0', 10) || 0);

  try {
    let cteSql = '';

    if (isMinimal) {
      cteSql = `
				WITH directory_rows AS (
					SELECT
						p.id,
						p.organization_id AS "organizationId",
						p.full_name AS "fullName",
						p.nickname,
						p.social_name AS "socialName",
						p.photo_url AS "photoUrl",
						p.email,
						p.phone,
						p.status,
						p.is_active AS "isActive",
						p.created_at AS "createdAt",
						p.date_of_birth AS "birthDate",
						p.last_appointment_date as "lastAppointmentDate",
						NULL as classification,
						'current' as "financialStatus",
						p.sessions_completed as "sessionsCompleted",
						p.total_appointments as "totalAppointments",
						p.next_appointment_date as "nextAppointmentDate",
						p.open_balance as "openBalance",
						p.cpf,
						NULL as "mainCondition",
						ARRAY[]::text[] as "pathologyNames",
						p.origin,
						p.partner_company_name as "partnerCompanyName",
						p.professional_name as "professionalName",
						0 AS "noShowCount",
						0 AS "upcomingAppointmentsCount"
					FROM patients p
					WHERE p.organization_id = $1::uuid
						AND COALESCE(p.archived, FALSE) = FALSE
				)
			`;
    } else {
      cteSql = `
			WITH pathology_agg AS (
				SELECT
					pp.patient_id,
					ARRAY_REMOVE(ARRAY_AGG(DISTINCT pp.name), NULL) AS pathology_names,
					ARRAY_REMOVE(
						ARRAY_AGG(
							DISTINCT CASE
								WHEN LOWER(COALESCE(pp.status::text, '')) IN ('ativo', 'active', 'em_tratamento', 'em tratamento')
									THEN pp.name
								ELSE NULL
							END
						),
						NULL
					) AS active_pathology_names,
					ARRAY_REMOVE(ARRAY_AGG(DISTINCT LOWER(COALESCE(pp.status::text, ''))), NULL) AS pathology_statuses,
					BOOL_OR(LOWER(COALESCE(pp.status::text, '')) IN ('ativo', 'active', 'em_tratamento', 'em tratamento')) AS has_active_pathology,
					BOOL_OR(LOWER(COALESCE(pp.status::text, '')) IN ('monitoramento', 'monitoring', 'cronico', 'crônico')) AS has_monitor_pathology,
					BOOL_OR(LOWER(COALESCE(pp.status::text, '')) IN ('resolvido', 'treated', 'tratada', 'tratado', 'alta')) AS has_treated_pathology,
					-- A patologia principal é a que o fisio marcou como primária.
					-- O fallback alfabético só existe para a base anterior à 0200,
					-- que nunca marcou nenhuma: sem ele esses pacientes ficariam
					-- com a coluna vazia.
					COALESCE(
						MIN(pp.name) FILTER (
							WHERE pp.is_primary IS TRUE
								AND LOWER(COALESCE(pp.status::text, '')) IN ('ativo', 'active', 'em_tratamento', 'em tratamento')
						),
						MIN(pp.name) FILTER (
							WHERE LOWER(COALESCE(pp.status::text, '')) IN ('ativo', 'active', 'em_tratamento', 'em tratamento')
						)
					) AS primary_pathology
				FROM patient_pathologies pp
				WHERE pp.organization_id = $1::uuid
					AND pp.deleted_at IS NULL
				GROUP BY pp.patient_id
			),
			-- Protocolo em curso. Vários ativos são permitidos (um paciente pode
			-- tratar ombro e lombar ao mesmo tempo); a lista mostra o mais
			-- recente, e o prontuário tem todos.
			protocol_agg AS (
				SELECT DISTINCT ON (pt.patient_id)
					pt.patient_id,
					ep.name AS active_protocol_name,
					NULLIF(TRIM(COALESCE(pt.current_phase, '')), '') AS active_protocol_phase
				FROM patient_protocols pt
				JOIN exercise_protocols ep ON ep.id = pt.protocol_id
				WHERE pt.organization_id = $1::uuid
					AND pt.status = 'active'
					AND pt.deleted_at IS NULL
				ORDER BY pt.patient_id, pt.start_date DESC, pt.created_at DESC
			),
			surgery_agg AS (
				SELECT
					ps.patient_id,
					TRUE AS has_surgery,
					BOOL_OR(ps.surgery_date >= CURRENT_DATE - INTERVAL '90 days') AS recent_surgery
				FROM patient_surgeries ps
				WHERE ps.organization_id = $1::uuid
				GROUP BY ps.patient_id
			),
			-- Atividade real do paciente: a ultima sessao de fato ATENDIDA e se ha
			-- retorno marcado. E a mesma leitura que a pendencia "ativo sem proxima
			-- sessao" faz -- as duas respondem a mesma pergunta e nao podem divergir.
			activity_agg AS (
				SELECT
					a.patient_id,
					MAX(a.date) FILTER (WHERE a.status = 'atendido') AS ultima_sessao,
					BOOL_OR(
						a.date > CURRENT_DATE
						AND a.status::text = ANY(${STATUS_FUTURO})
					) AS tem_retorno_marcado
				FROM appointments a
				WHERE a.organization_id = $1::uuid
					AND a.deleted_at IS NULL
				GROUP BY a.patient_id
			),
			directory_rows AS (
				SELECT
					p.id,
					p.organization_id AS "organizationId",
					p.full_name AS "fullName",
					p.nickname,
					p.social_name AS "socialName",
					p.photo_url AS "photoUrl",
					p.email,
					p.phone,
					p.phone_secondary AS "phoneSecondary",
					p.cpf,
					p.rg,
					p.gender,
					p.status,
					p.is_active AS "isActive",
					p.created_at AS "createdAt",
					p.updated_at AS "updatedAt",
					p.origin,
					p.referred_by AS "referredBy",
					p.profile_id AS "profileId",
					p.user_id AS "userId",
					p.professional_id AS "professionalId",
					p.professional_name AS "professionalName",
					p.progress,
					p.blood_type AS "bloodType",
					p.weight_kg AS "weightKg",
					p.height_cm AS "heightCm",
					p.marital_status AS "maritalStatus",
					p.education_level AS "educationLevel",
					p.session_value AS "sessionValue",
					p.consent_data AS "consentData",
					p.consent_image AS "consentImage",
					p.incomplete_registration AS "incompleteRegistration",
					p.address,
					p.emergency_contact AS "emergencyContact",
					p.insurance,
					p.date_of_birth AS "birthDate",
					p.observations,
					p.notes,
					COALESCE((p.insurance ->> 'provider'), NULL) AS "healthInsurance",
					COALESCE(p.main_condition, pathology_agg.primary_pathology) AS "mainCondition",
					COALESCE(pathology_agg.primary_pathology, p.main_condition) AS "primaryPathology",
					COALESCE(pathology_agg.pathology_names, ARRAY[]::text[]) AS "pathologyNames",
					COALESCE(pathology_agg.active_pathology_names, ARRAY[]::text[]) AS "activePathologyNames",
					COALESCE(pathology_agg.pathology_statuses, ARRAY[]::text[]) AS "pathologyStatuses",
					COALESCE(pathology_agg.has_active_pathology, FALSE) AS "hasActivePathology",
					COALESCE(pathology_agg.has_monitor_pathology, FALSE) AS "hasMonitorPathology",
					COALESCE(pathology_agg.has_treated_pathology, FALSE) AS "hasTreatedPathology",
					protocol_agg.active_protocol_name AS "activeProtocolName",
					protocol_agg.active_protocol_phase AS "activeProtocolPhase",
					COALESCE(p.care_profiles, ARRAY[]::text[]) AS "careProfiles",
					COALESCE(p.sports_practiced, ARRAY[]::text[]) AS "sportsPracticed",
					COALESCE(p.therapy_focuses, ARRAY[]::text[]) AS "therapyFocuses",
					COALESCE(
						p.payer_model,
						CASE
							WHEN COALESCE(p.partner_company_name, '') <> '' THEN 'parceria'
							WHEN COALESCE((p.insurance ->> 'provider'), '') <> '' THEN 'convenio'
							ELSE 'particular'
						END
					) AS "payerModel",
					p.partner_company_name AS "partnerCompanyName",
					p.partnership_id AS "partnershipId",
					p.partnership_role AS "partnershipRole",
					COALESCE(surgery_agg.has_surgery, FALSE) AS "hasSurgery",
					COALESCE(surgery_agg.recent_surgery, FALSE) AS "recentSurgery",
					COALESCE(p.sessions_completed, 0) AS "sessionsCompleted",
					COALESCE(p.total_appointments, 0) AS "totalAppointments",
					0 AS "noShowCount",
					0 AS "upcomingAppointmentsCount",
					p.last_appointment_date AS "lastAppointmentDate",
					p.next_appointment_date AS "nextAppointmentDate",
					COALESCE(p.open_balance, 0::numeric) AS "openBalance",
					CASE
						WHEN COALESCE(p.open_balance, 0::numeric) > 0 THEN 'pending_balance'
						ELSE 'current'
					END AS "financialStatus",
					/*
					 * "Em risco" quer dizer risco de ABANDONO: alguem que esta em
					 * tratamento e pode nao voltar. A regua anterior era so
					 * "ultima sessao < hoje - 30 dias", sem olhar alta nem retorno
					 * marcado -- em producao isso carimbava 818 dos 1.054 pacientes
					 * (78% da base), incluindo quem terminou o tratamento anos atras
					 * e quem ja tem retorno na agenda. Um alerta que vale para quase
					 * todo mundo nao e lido por ninguem.
					 *
					 * Agora risco = atendido na janela ativa E sem retorno marcado,
					 * que e exatamente o predicado da pendencia "ativo sem proxima
					 * sessao" (JANELA_ATIVO_DIAS/STATUS_FUTURO vem de la, nao sao
					 * reescritos aqui). Quem passou da janela nao e risco: e
					 * "inactive" -- nao some da lista, mas para de disputar atencao
					 * com quem ainda da para reter.
					 */
					CASE
						WHEN LOWER(COALESCE(p.status::text, '')) IN ('concluído', 'concluido', 'alta', 'arquivado')
							THEN 'completed'
						WHEN COALESCE(p.total_appointments, 0) = 0
							AND p.created_at >= NOW() - INTERVAL '30 days'
							THEN 'new_patient'
						WHEN activity_agg.ultima_sessao >= CURRENT_DATE - ${JANELA_ATIVO_DIAS}
							THEN CASE
								WHEN COALESCE(activity_agg.tem_retorno_marcado, FALSE) THEN 'active'
								ELSE 'at_risk'
							END
						ELSE 'inactive'
					END AS classification
				FROM patients p
				LEFT JOIN pathology_agg ON pathology_agg.patient_id = p.id
				LEFT JOIN protocol_agg ON protocol_agg.patient_id = p.id
				LEFT JOIN surgery_agg ON surgery_agg.patient_id = p.id
				LEFT JOIN activity_agg ON activity_agg.patient_id = p.id
				WHERE p.organization_id = $1::uuid
					AND COALESCE(p.archived, FALSE) = FALSE
			)
			`;
    }

    const baseConditions: string[] = [];
    const params: Array<string | number | boolean | string[]> = [user.organizationId];
    let paramIndex = 2;
    const pushCondition = (clause: string, value?: string | number | boolean | string[]) => {
      baseConditions.push(clause);
      if (value !== undefined) params.push(value);
    };

    const normalizedStatus = requestedStatus?.toLowerCase();
    if (normalizedStatus && normalizedStatus !== 'all') {
      if (['active', 'ativo'].includes(normalizedStatus)) {
        pushCondition(`directory."isActive" = $${paramIndex++}`, true);
      } else if (['inactive', 'inativo'].includes(normalizedStatus)) {
        pushCondition(`directory."isActive" = $${paramIndex++}`, false);
      } else {
        pushCondition(`directory.status = $${paramIndex++}`, requestedStatus!);
      }
    }

    if (search) {
      const searchValue = `%${search}%`;
      pushCondition(
        `(
					unaccent(directory."fullName") ILIKE unaccent($${paramIndex})
					OR unaccent(COALESCE(directory.nickname, '')) ILIKE unaccent($${paramIndex})
					OR unaccent(COALESCE(directory."socialName", '')) ILIKE unaccent($${paramIndex})
					OR unaccent(COALESCE(directory.email, '')) ILIKE unaccent($${paramIndex})
					OR unaccent(COALESCE(directory.cpf, '')) ILIKE unaccent($${paramIndex})
					OR unaccent(COALESCE(directory.phone, '')) ILIKE unaccent($${paramIndex})
					OR unaccent(COALESCE(directory."mainCondition", '')) ILIKE unaccent($${paramIndex})
					OR unaccent(ARRAY_TO_STRING(directory."pathologyNames", ', ')) ILIKE unaccent($${paramIndex})
					OR unaccent(COALESCE(directory.origin, '')) ILIKE unaccent($${paramIndex})
					OR unaccent(COALESCE(directory."partnerCompanyName", '')) ILIKE unaccent($${paramIndex})
					OR unaccent(COALESCE(directory."professionalName", '')) ILIKE unaccent($${paramIndex})
				)`,
        searchValue
      );
      paramIndex += 1;
    }

    if (mainCondition && mainCondition !== 'all') {
      pushCondition(
        `(
					directory."mainCondition" = $${paramIndex}
					OR directory."primaryPathology" = $${paramIndex}
				)`,
        mainCondition
      );
      paramIndex += 1;
    }

    if (pathologies.length > 0) {
      pushCondition(`directory."pathologyNames" && $${paramIndex}::text[]`, pathologies);
      paramIndex += 1;
    }

    if (pathologyStatus && pathologyStatus !== 'all') {
      if (pathologyStatus === 'active') {
        baseConditions.push(`directory."hasActivePathology" = TRUE`);
      } else if (pathologyStatus === 'monitoring') {
        baseConditions.push(`directory."hasMonitorPathology" = TRUE`);
      } else if (pathologyStatus === 'treated') {
        baseConditions.push(`directory."hasTreatedPathology" = TRUE`);
      } else if (pathologyStatus === 'historical') {
        baseConditions.push(`CARDINALITY(directory."pathologyNames") > 0`);
      }
    }

    if (careProfiles.length > 0) {
      pushCondition(`directory."careProfiles" && $${paramIndex}::text[]`, careProfiles);
      paramIndex += 1;
    }

    if (sports.length > 0) {
      pushCondition(`directory."sportsPracticed" && $${paramIndex}::text[]`, sports);
      paramIndex += 1;
    }

    if (therapyFocuses.length > 0) {
      pushCondition(`directory."therapyFocuses" && $${paramIndex}::text[]`, therapyFocuses);
      paramIndex += 1;
    }

    if (paymentModel && paymentModel !== 'all') {
      pushCondition(`directory."payerModel" = $${paramIndex++}`, paymentModel);
    }

    if (financialStatus && financialStatus !== 'all') {
      pushCondition(`directory."financialStatus" = $${paramIndex++}`, financialStatus);
    }

    if (origin && origin !== 'all') {
      pushCondition(`directory.origin = $${paramIndex++}`, origin);
    }

    if (partnerCompany && partnerCompany !== 'all') {
      pushCondition(`directory."partnerCompanyName" = $${paramIndex++}`, partnerCompany);
    }

    if (incompleteRegistration) {
      baseConditions.push(`directory."incompleteRegistration" = TRUE`);
    }

    if (hasSurgery) {
      baseConditions.push(`directory."hasSurgery" = TRUE`);
    }

    // Mesmo predicado que `/api/patients/pending-counts` usa para contar. Não é
    // "uma consulta equivalente": é a mesma função. Ver patientPendingFilters.ts.
    if (pending) {
      baseConditions.push(patientPendingFilterClause(pending, `directory.id`, `$1`));
    }

    const finalConditions = [...baseConditions];
    if (classification && classification !== 'all') {
      finalConditions.push(`directory.classification = $${paramIndex++}`);
      params.push(classification);
    }

    const baseWhereSql = baseConditions.length > 0 ? `WHERE ${baseConditions.join(' AND ')}` : '';
    const finalWhereSql =
      finalConditions.length > 0 ? `WHERE ${finalConditions.join(' AND ')}` : '';

    let orderBy = `directory."createdAt" DESC`;
    switch (sortBy) {
      case 'created_at_asc':
        orderBy = `directory."createdAt" ASC`;
        break;
      case 'name_asc':
        orderBy = `directory."fullName" ASC`;
        break;
      case 'name_desc':
        orderBy = `directory."fullName" DESC`;
        break;
      case 'main_condition_asc':
        orderBy = `COALESCE(directory."primaryPathology", directory."mainCondition") ASC NULLS LAST, directory."fullName" ASC`;
        break;
      case 'main_condition_desc':
        orderBy = `COALESCE(directory."primaryPathology", directory."mainCondition") DESC NULLS LAST, directory."fullName" ASC`;
        break;
      case 'next_appointment_asc':
        orderBy = `directory."nextAppointmentDate" ASC NULLS LAST, directory."fullName" ASC`;
        break;
      case 'last_activity_desc':
        orderBy = `directory."lastAppointmentDate" DESC NULLS LAST, directory."fullName" ASC`;
        break;
      case 'open_balance_desc':
        orderBy = `directory."openBalance" DESC NULLS LAST, directory."fullName" ASC`;
        break;
      case 'risk_desc':
        orderBy = `
					CASE directory.classification
						WHEN 'at_risk' THEN 0
						WHEN 'new_patient' THEN 1
						WHEN 'active' THEN 2
						WHEN 'inactive' THEN 3
						ELSE 4
					END,
					directory."noShowCount" DESC,
					directory."lastAppointmentDate" ASC NULLS LAST
				`;
        break;
      case 'created_at_desc':
      default:
        orderBy = `directory."createdAt" DESC`;
        break;
    }

    // Tipados como any + defaults: as atribuições agora acontecem dentro de
    // closures (runData/…), então o TS não consegue provar que foram definidas.
    let dataResult: any;
    let summaryResult: any = { rows: [] };
    let facetsResult: any = { rows: [] };
    let totalResult: any = { rows: [] };

    // Otimização: data/summary/facets/total são independentes — rodam em
    // paralelo (Promise.all), 1 roundtrip em vez de 4 seriais ao banco.
    const runData = async () => {
      try {
        const startData = Date.now();
        const safeLimit = isNaN(limit) ? 20 : limit;
        const safeOffset = isNaN(offset) ? 0 : offset;

        // Otimização: Se não houver filtros complexos, poderíamos filtrar pacientes primeiro.
        // Mas como classification e financialStatus são calculados, precisamos da CTE completa.
        // Adicionamos logging para monitorar.

        dataResult = await pool.query(
          `
					${cteSql}
					SELECT *, COUNT(*) OVER()::int AS "__total"
					FROM directory_rows directory
					${finalWhereSql}
					ORDER BY ${orderBy}
					LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
				`,
          [...params, safeLimit, safeOffset]
        );
        const duration = Date.now() - startData;
        console.log(
          `[Patients/List] Data query took ${duration}ms (Limit: ${safeLimit}, Offset: ${safeOffset})`
        );

        if (duration > 5000) {
          console.warn(
            `[Patients/List] SLOW QUERY DETECTED: ${duration}ms for org ${user.organizationId}`
          );
        }
      } catch (e: any) {
        console.error('[Patients/List] Data Query Error:', {
          message: e.message,
          stack: e.stack,
          params: [...params, limit, offset],
          querySnippet: finalWhereSql,
        });
        throw new Error(`Data query failed: ${e.message}`);
      }
    };

    const runSummary = async () => {
      let summaryParams: any[] = [];
      try {
        const startSummary = Date.now();
        summaryParams = params.slice(
          0,
          params.length - (classification && classification !== 'all' ? 1 : 0)
        );
        summaryResult = await pool.query(
          `
					${cteSql}
					SELECT
						COUNT(*)::int AS total,
						COUNT(*) FILTER (WHERE directory.classification = 'active')::int AS active,
						COUNT(*) FILTER (WHERE directory.classification = 'new_patient')::int AS new_patients,
						COUNT(*) FILTER (WHERE directory.classification = 'at_risk')::int AS at_risk,
						COUNT(*) FILTER (WHERE directory.classification = 'completed')::int AS completed,
						COUNT(*) FILTER (WHERE directory.classification = 'inactive')::int AS inactive,
						COUNT(*) FILTER (
							WHERE directory."lastAppointmentDate" < CURRENT_DATE - INTERVAL '7 days'
								AND directory.classification <> 'completed'
						)::int AS inactive_7,
						COUNT(*) FILTER (
							WHERE directory."lastAppointmentDate" < CURRENT_DATE - INTERVAL '30 days'
								AND directory.classification <> 'completed'
						)::int AS inactive_30,
						COUNT(*) FILTER (
							WHERE directory."lastAppointmentDate" < CURRENT_DATE - INTERVAL '60 days'
								AND directory.classification <> 'completed'
						)::int AS inactive_60,
						COUNT(*) FILTER (WHERE directory."noShowCount" > 0)::int AS no_show_risk,
						COUNT(*) FILTER (
							WHERE directory."financialStatus" IN ('pending_balance', 'in_collection')
						)::int AS has_unpaid
					FROM directory_rows directory
					${baseWhereSql}
				`,
          summaryParams
        );
        console.log(`[Patients/List] Summary query took ${Date.now() - startSummary}ms`);
      } catch (e: any) {
        console.error('[Patients/List] Summary Query Error:', {
          message: e.message,
          params: summaryParams,
          baseWhere: baseWhereSql,
        });
        // Do not throw, return partial data
        summaryResult = { rows: [] };
      }
    };

    const runFacets = async () => {
      try {
        const startFacets = Date.now();
        facetsResult = await pool.query(
          `
					SELECT
						ARRAY(
							SELECT DISTINCT pp.name
							FROM patient_pathologies pp
							WHERE pp.organization_id = $1::uuid
								AND pp.name IS NOT NULL
							ORDER BY 1
						) AS pathologies,
						ARRAY(
							SELECT DISTINCT value
							FROM patients p2, LATERAL UNNEST(COALESCE(p2.care_profiles, ARRAY[]::text[])) AS value
							WHERE p2.organization_id = $1::uuid
								AND COALESCE(value, '') <> ''
							ORDER BY 1
						) AS care_profiles,
						ARRAY(
							SELECT DISTINCT value
							FROM patients p3, LATERAL UNNEST(COALESCE(p3.sports_practiced, ARRAY[]::text[])) AS value
							WHERE p3.organization_id = $1::uuid
								AND COALESCE(value, '') <> ''
							ORDER BY 1
						) AS sports,
						ARRAY(
							SELECT DISTINCT value
							FROM patients p4, LATERAL UNNEST(COALESCE(p4.therapy_focuses, ARRAY[]::text[])) AS value
							WHERE p4.organization_id = $1::uuid
								AND COALESCE(value, '') <> ''
							ORDER BY 1
						) AS therapy_focuses,
						ARRAY(
							SELECT DISTINCT p5.origin
							FROM patients p5
							WHERE p5.organization_id = $1::uuid
								AND COALESCE(p5.origin, '') <> ''
							ORDER BY 1
						) AS origins,
						ARRAY(
							SELECT DISTINCT p6.partner_company_name
							FROM patients p6
							WHERE p6.organization_id = $1::uuid
								AND COALESCE(p6.partner_company_name, '') <> ''
							ORDER BY 1
						) AS partners
				`,
          [user.organizationId]
        );
        console.log(`[Patients/List] Facets query took ${Date.now() - startFacets}ms`);
      } catch (e: any) {
        console.error('[Patients/List] Facets Query Error:', e.message, e.stack);
        facetsResult = { rows: [] };
      }
    };

    const runTotal = async () => {
      try {
        const startTotal = Date.now();
        totalResult = await pool.query(
          `
					${cteSql}
					SELECT COUNT(*)::int AS total
					FROM directory_rows directory
					${finalWhereSql}
				`,
          params
        );
        console.log(`[Patients/List] Total query took ${Date.now() - startTotal}ms`);
      } catch (e: any) {
        console.error('[Patients/List] Total Query Error:', e.message, e.stack);
        totalResult = { rows: [] };
      }
    };

    await Promise.all([runData(), runSummary(), runFacets(), runTotal()]);

    const total = Number(totalResult.rows[0]?.total ?? (dataResult.rows[0] as any)?.__total ?? 0);
    const summaryRow = (summaryResult.rows[0] ?? {}) as Record<string, unknown>;
    const facetsRow = (facetsResult.rows[0] ?? {}) as Record<string, unknown>;

    return c.json({
      data: dataResult.rows.map((row: DbRow) => normalizePatientDirectoryRow(row)),
      total,
      page: Math.floor(offset / limit) + 1,
      perPage: limit,
      summary: {
        total: Number(summaryRow.total ?? total),
        active: Number(summaryRow.active ?? 0),
        newPatients: Number(summaryRow.new_patients ?? 0),
        atRisk: Number(summaryRow.at_risk ?? 0),
        completed: Number(summaryRow.completed ?? 0),
        inactive: Number(summaryRow.inactive ?? 0),
        inactive7: Number(summaryRow.inactive_7 ?? 0),
        inactive30: Number(summaryRow.inactive_30 ?? 0),
        inactive60: Number(summaryRow.inactive_60 ?? 0),
        noShowRisk: Number(summaryRow.no_show_risk ?? 0),
        hasUnpaid: Number(summaryRow.has_unpaid ?? 0),
      },
      facets: {
        pathologies: normalizeTextArray(facetsRow.pathologies),
        careProfiles: normalizeTextArray(facetsRow.care_profiles),
        sports: normalizeTextArray(facetsRow.sports),
        therapyFocuses: normalizeTextArray(facetsRow.therapy_focuses),
        origins: normalizeTextArray(facetsRow.origins),
        partners: normalizeTextArray(facetsRow.partners),
      },
    });
  } catch (error) {
    const requestId = c.get('requestId') || 'unknown';
    console.error(`[Patients/List] Critical Error [Req: ${requestId}]:`, error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : undefined;

    return c.json(
      {
        data: [],
        total: 0,
        error: 'Erro ao listar pacientes',
        details: errorMessage,
        requestId,
        stack: c.env.ENVIRONMENT !== 'production' ? errorStack : undefined,
      },
      500
    );
  }
});

/**
 * GET /api/patients/pending-counts
 *
 * Contagem de cada pendência sobre a base de pacientes, para os filtros da
 * listagem. Devolve label e critério junto do número porque um filtro clínico
 * sem critério visível é lido como opinião do sistema — e porque a contagem
 * precisa ser auditável por quem duvida dela.
 *
 * Contagem zero é devolvida como zero, nunca omitida: sumir com a opção faz a
 * pessoa concluir que o dado não existe, quando o que existe é a boa notícia.
 */
app.get('/pending-counts', async (c) => {
  const user = c.get('user');
  const pool = createPool(c.env);

  try {
    const result = await pool.query(buildPatientPendingCountsSql('$1'), [user.organizationId]);
    const row = (result.rows[0] ?? {}) as Record<string, unknown>;

    return c.json({
      data: PATIENT_PENDING_FILTER_KEYS.map((key) => ({
        key,
        label: PATIENT_PENDING_FILTERS[key].label,
        criterio: PATIENT_PENDING_FILTERS[key].criterio,
        count: Number(row[key] ?? 0),
      })),
      meta: {
        // Denominador explícito: "165 sem próxima sessão" só tem sentido contra
        // o tamanho da base.
        total: Number(row.total ?? 0),
        contrato:
          'cada contagem usa exatamente o mesmo predicado SQL que GET /api/patients?pending=<key> aplica na listagem',
      },
    });
  } catch (error) {
    console.error('[Patients/PendingCounts] Error:', error);
    return c.json({ error: 'Erro ao contar pendências' }, 500);
  }
});

/*
 * Contadores de sessao do paciente — FONTE UNICA.
 *
 * Antes, quatro lugares da tela contavam por conta propria e davam quatro
 * numeros diferentes para a mesma paciente: "SESSAO #24" (posicao entre TODOS
 * os agendamentos, faltas incluidas), "10 evolucoes" (o LIMIT 10 da query, nao
 * um total), "22 sessoes" (quantas paginas o infinite scroll tinha carregado) e
 * "Sessao 20" (a coluna `session_number`, vinda da importacao, com nulos e fora
 * de ordem). Contar com LIMIT e paginacao nao e contar.
 *
 * Regra: sessao REALIZADA e a que teve comparecimento, pelo status do
 * agendamento. Nao se conta pela existencia de evolucao — na abertura do
 * atendimento a evolucao ainda nao existe, e ha atendimentos reais sem
 * evolucao escrita (881 no banco) que sumiriam da conta.
 *
 * O numero da sessao ATUAL e "realizadas antes + 1", nao "realizadas ate":
 * assim o cabecalho ja mostra o numero certo enquanto o atendimento esta
 * acontecendo, antes de alguem marcar o status como atendido.
 */
const STATUS_REALIZADA = ['atendido', 'avaliacao'];

app.get('/:patientId/session-stats', async (c) => {
  const user = c.get('user');
  const patientId = c.req.param('patientId');
  const appointmentId = c.req.query('appointmentId');

  if (!isUuid(patientId)) return c.json({ error: 'patientId invalido' }, 400);
  if (appointmentId && !isUuid(appointmentId))
    return c.json({ error: 'appointmentId invalido' }, 400);

  const pool = createPool(c.env);

  // Sem agendamento (ou com um que nao existe), a data-limite vira o infinito e
  // os contadores "ate a data" passam a valer a vida toda do paciente.
  const sql = `
    WITH alvo AS (
      SELECT COALESCE(MAX(a.date), DATE '9999-12-31') AS d,
             COALESCE(MAX(a.start_time), TIME '23:59:59') AS t
        FROM appointments a
       WHERE a.organization_id = $1 AND a.id = $3::uuid
    )
    SELECT
      (SELECT count(*) FROM appointments a, alvo
        WHERE a.organization_id = $1 AND a.patient_id = $2
          AND a.status::text = ANY($4)
          AND (a.date, a.start_time) < (alvo.d, alvo.t))            AS realizadas_antes,
      (SELECT count(*) FROM appointments a, alvo
        WHERE a.organization_id = $1 AND a.patient_id = $2
          AND a.status::text = ANY($4)
          AND (a.date, a.start_time) <= (alvo.d, alvo.t))           AS realizadas_ate,
      (SELECT count(*) FROM appointments a
        WHERE a.organization_id = $1 AND a.patient_id = $2
          AND a.status::text = ANY($4))                             AS realizadas_total,
      (SELECT count(*) FROM appointments a, alvo
        WHERE a.organization_id = $1 AND a.patient_id = $2
          AND a.status::text LIKE 'faltou%'
          AND (a.date, a.start_time) <= (alvo.d, alvo.t))           AS faltas_ate,
      (SELECT count(*) FROM sessions s, alvo
        WHERE s.organization_id = $1 AND s.patient_id = $2
          AND s.status::text = 'finalized'
          AND s.date::date <= alvo.d)                               AS evolucoes_ate,
      (SELECT count(*) FROM sessions s
        WHERE s.organization_id = $1 AND s.patient_id = $2
          AND s.status::text = 'finalized')                         AS evolucoes_total
  `;

  try {
    const { rows } = await pool.query(sql, [
      user.organizationId,
      patientId,
      appointmentId ?? null,
      STATUS_REALIZADA,
    ]);
    const r = (rows[0] ?? {}) as Record<string, unknown>;
    const n = (v: unknown) => Number(v ?? 0);

    return c.json({
      data: {
        // "esta e a Na sessao" — vale mesmo antes de o status virar atendido
        sessionNumber: n(r.realizadas_antes) + 1,
        completedUpTo: n(r.realizadas_ate),
        evolutionsUpTo: n(r.evolucoes_ate),
        absencesUpTo: n(r.faltas_ate),
        totalCompleted: n(r.realizadas_total),
        totalEvolutions: n(r.evolucoes_total),
      },
    });
  } catch (error) {
    console.error('[Patients/SessionStats] Error:', error);
    return c.json({ error: 'Erro ao calcular contadores de sessao' }, 500);
  }
});

app.get('/last-updated', async (c) => {
  const user = c.get('user');
  const db = createDb(c.env, 'read');

  try {
    const result = await db
      .select({ last_updated_at: sql<string>`MAX(${patients.updatedAt})` })
      .from(patients)
      .where(withTenant(patients, user.organizationId));

    const lastUpdated = result[0]?.last_updated_at;
    return c.json({
      data: { last_updated_at: lastUpdated ? String(lastUpdated) : null },
    });
  } catch (error) {
    console.error('[Patients/LastUpdated] Error:', error);
    return c.json({ data: { last_updated_at: null } });
  }
});

app.get('/birthdays', async (c) => {
  const user = c.get('user');
  const db = createDb(c.env, 'read');

  try {
    const result = await db
      .select({
        id: patients.id,
        organizationId: patients.organizationId,
        fullName: patients.fullName,
        email: patients.email,
        phone: patients.phone,
        birthDate: patients.legacyDateOfBirth,
        photoUrl: patients.photoUrl,
        status: patients.status,
        isActive: patients.isActive,
        createdAt: patients.createdAt,
        updatedAt: patients.updatedAt,
      })
      .from(patients)
      .where(
        and(
          withTenant(patients, user.organizationId),
          sql`COALESCE(${patients.archived}, FALSE) = FALSE`,
          sql`EXTRACT(MONTH FROM ${patients.legacyDateOfBirth}) = EXTRACT(MONTH FROM CURRENT_DATE)`,
          sql`EXTRACT(DAY FROM ${patients.legacyDateOfBirth}) = EXTRACT(DAY FROM CURRENT_DATE)`
        )
      );

    c.header('Cache-Control', 'no-cache');
    return c.json({ data: result.map((row) => normalizePatientRow(row as DbRow)) });
  } catch (error: any) {
    console.error('[Patients/Birthdays] Error:', error.message);
    return c.json({ data: [] });
  }
});

app.get('/by-profile/:profileId', async (c) => {
  const user = c.get('user');
  const db = createDb(c.env, 'read');
  const { profileId } = c.req.param();

  try {
    const result = await db
      .select()
      .from(patients)
      .where(withTenant(patients, user.organizationId, eq(patients.profileId, profileId)))
      .limit(1);

    const row = result[0];
    return c.json({ data: row ? normalizePatientRow(row as DbRow) : null });
  } catch (error) {
    console.error('[Patients/ByProfile] Error:', error);
    return c.json({ data: null });
  }
});

app.post('/', async (c) => {
  const user = c.get('user');
  const db = createDb(c.env);

  console.log('[Patients/Create] Request received', {
    organizationId: user.organizationId,
    userId: user.uid,
  });

  const body = (await c.req.json()) as PatientPayload;

  const fullName = trimmedString(body.full_name ?? body.name);
  if (!fullName) {
    return c.json({ error: 'Nome é obrigatório' }, 400);
  }

  try {
    const insertValues = buildPatientWritePayload(body, user.organizationId, true);
    insertValues.fullName = fullName;

    // CRM hub: cria/atualiza contact ANTES do INSERT em patients para que o
    // FK contact_id já vá no insert. Dedup por (org, cpf|phone|email).
    try {
      const pool = createPool(c.env);
      const contact = await upsertContact(pool, {
        organizationId: user.organizationId,
        nome: fullName,
        telefone: insertValues.phone ?? null,
        email: insertValues.email ?? null,
        cpf: insertValues.cpf ?? null,
        lifecycleStage: 'customer',
        ownerId: user.uid,
        origem: insertValues.origin ?? null,
      });
      (insertValues as any).contactId = contact.id;
    } catch (contactErr) {
      console.warn('[Patients/Create] upsertContact falhou (segue sem):', contactErr);
    }

    const [patient] = await db
      .insert(patients)
      .values(insertValues as any)
      .returning();

    if (!patient) {
      console.error('[Patients/Create] Insert failed - no patient returned from DB');
      return c.json({ error: 'Erro ao criar paciente: Nenhum dado retornado do banco.' }, 500);
    }

    // Sincroniza primary_patient_id no contact + activity
    if ((patient as any).contactId) {
      try {
        const pool = createPool(c.env);
        await pool.query(
          `UPDATE contacts SET primary_patient_id = COALESCE(primary_patient_id, $1),
                                updated_at = NOW()
            WHERE id = $2`,
          [patient.id, (patient as any).contactId]
        );
        await logContactActivity(pool, {
          organizationId: user.organizationId,
          contactId: (patient as any).contactId,
          tipo: 'patient_created',
          titulo: 'Paciente cadastrado',
          refPatientId: patient.id,
          createdBy: user.uid,
        });
      } catch (err) {
        console.warn('[Patients/Create] sync contact pós-insert falhou:', err);
      }
    }

    // Background event: Patient Created (Sequência de Boas-vindas)
    triggerBackgroundEvent(
      c.env,
      c.executionCtx,
      'patient.created',
      {
        organizationId: user.organizationId,
        patientId: patient.id,
        name: patient.fullName,
        email: patient.email,
        phone: patient.phone,
      },
      { id: user.uid }
    );

    return c.json({ data: normalizePatientRow(patient as DbRow) }, 201);
  } catch (error) {
    console.error('[Patients/Create] Error:', error);
    console.error('[Patients/Create] Stack:', error instanceof Error ? error.stack : 'N/A');
    const { message, status } = dbErrorResponse(error);
    return c.json(
      {
        error: status === 409 ? message : 'Erro ao criar paciente',
        details: message,
      },
      status
    );
  }
});

app.get('/:id/stats', async (c) => {
  const user = c.get('user');
  const db = createDb(c.env, 'read');
  const { id } = c.req.param();
  if (!isUuid(id)) return c.json({ error: 'ID inválido' }, 400);

  try {
    // Drizzle approach for stats: using sql template literal for complex aggregation
    // or multiple queries if needed. Here we stick to a custom select.
    const result = await db
      .select({
        total_sessions: sql<number>`count(*) filter (
					where status::text in ('atendido', 'avaliacao', 'completed', 'realizado', 'concluido')
				)`,
        upcoming_appointments: sql<number>`count(*) filter (
					where date >= current_date
					and (
						status::text not in (
							'cancelado', 'cancelled',
							'atendido', 'avaliacao', 'completed', 'realizado', 'concluido',
							'faltou', 'faltou_com_aviso', 'faltou_sem_aviso',
							'nao_atendido', 'nao_atendido_sem_cobranca', 'no_show',
							'remarcar', 'remarcado', 'rescheduled'
						)
						or status is null
					)
				)`,
        last_visit: sql<string>`max(date) filter (where date <= current_date)`,
      })
      .from(sql`appointments`) // Fallback to raw table name if not in schema yet
      .where(
        and(
          sql`patient_id = ${id}::uuid`,
          sql`organization_id = ${user.organizationId}::uuid`,
          sql`deleted_at IS NULL`
        )
      );

    const stats = result[0] ?? {
      total_sessions: 0,
      upcoming_appointments: 0,
      last_visit: null,
    };

    return c.json({
      data: {
        totalSessions: Number(stats.total_sessions || 0),
        upcomingAppointments: Number(stats.upcoming_appointments || 0),
        lastVisit: stats.last_visit ? String(stats.last_visit) : null,
      },
    });
  } catch (error) {
    console.error('[Patients/Stats] Error:', error);
    return c.json({
      data: { totalSessions: 0, upcomingAppointments: 0, lastVisit: null },
    });
  }
});

app.get('/:id', async (c) => {
  const user = c.get('user');
  const db = createDb(c.env, 'read');
  const { id } = c.req.param();
  if (!isUuid(id)) return c.json({ error: 'ID inválido' }, 400);

  try {
    const conditions = withTenant(patients, user.organizationId, eq(patients.id, id));
    const result = await db.select().from(patients).where(conditions).limit(1);
    const row = result[0];
    if (!row) return c.json({ error: 'Paciente não encontrado' }, 404);

    return c.json({ data: normalizePatientRow(row as DbRow) });
  } catch (error: any) {
    console.error('[Patients/Get] Error:', error.message);
    return c.json({ error: 'Erro ao buscar paciente' }, 500);
  }
});

const updatePatientHandler = async (c: any) => {
  const user = c.get('user');
  const db = createDb(c.env);
  const { id } = c.req.param();
  if (!isUuid(id)) return c.json({ error: 'ID inválido' }, 400);
  const body = (await c.req.json()) as PatientPayload;

  try {
    const updateValues = buildPatientWritePayload(body, user.organizationId, false);
    if (Object.keys(updateValues).length === 0) {
      return c.json({ error: 'Nenhum campo para atualizar' }, 400);
    }

    if ((body as any).version !== undefined) {
      (updateValues as any).version = sql`${patients.version} + 1`;
    }

    const conditions = [eq(patients.id, id)];
    if ((body as any).version !== undefined) {
      conditions.push(eq(patients.version, Number((body as any).version)));
    }

    const result = await db
      .update(patients)
      .set(updateValues as any)
      .where(withTenant(patients, user.organizationId, ...conditions))
      .returning();

    const row = result[0];
    if (!row) {
      if ((body as any).version !== undefined) {
        const check = await db
          .select({ id: patients.id })
          .from(patients)
          .where(withTenant(patients, user.organizationId, eq(patients.id, id)));
        if (check.length > 0) {
          return c.json(
            { error: 'Conflito de versão. O registro foi atualizado por outro usuário.' },
            409
          );
        }
      }
      return c.json({ error: 'Paciente não encontrado' }, 404);
    }
    return c.json({ data: normalizePatientRow(row as DbRow) });
  } catch (error) {
    console.error('[Patients/Update] Error:', error);
    const { message, status } = dbErrorResponse(error);
    return c.json(
      {
        error: status === 409 ? message : 'Erro ao atualizar paciente',
        details: message,
      },
      status
    );
  }
};

app.put('/:id', updatePatientHandler);
app.patch('/:id', updatePatientHandler);

app.delete('/:id', async (c) => {
  const user = c.get('user');
  const db = createDb(c.env);
  const { id } = c.req.param();
  const mode = c.req.query('mode'); // 'hard' for real deletion, restricted to admin
  if (!isUuid(id)) return c.json({ error: 'ID inválido' }, 400);

  const isAdmin = user.role === 'admin' || user.email === 'REDACTED_EMAIL';

  try {
    if (isAdmin && mode === 'hard') {
      console.log(
        `[Patients/Delete] Hard delete requested by admin ${user.email} for patient ${id}`
      );
      const result = await db
        .delete(patients)
        .where(withTenant(patients, user.organizationId, eq(patients.id, id)))
        .returning({ id: patients.id });

      if (!result.length) return c.json({ error: 'Paciente não encontrado' }, 404);
      return c.json({ success: true, deleted: true });
    }

    // Default behavior: Archive (Soft Delete)
    // preserves all data per healthcare legal requirements (CFisio/LGPD)
    const result = await db
      .update(patients)
      .set({
        isActive: false,
        status: 'Arquivado',
        deletedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(withTenant(patients, user.organizationId, eq(patients.id, id)))
      .returning({ id: patients.id });

    const row = result[0];
    if (!row) return c.json({ error: 'Paciente não encontrado' }, 404);
    return c.json({ success: true, archived: true });
  } catch (error) {
    console.error('[Patients/Delete] Error:', error);
    return c.json(
      {
        error: 'Erro ao processar exclusão/arquivamento',
        details: error instanceof Error ? error.message : 'Erro desconhecido',
      },
      500
    );
  }
});

app.get('/:id/timeline', async (c) => {
  const user = c.get('user');
  const db = createDb(c.env, 'read');
  const { id } = c.req.param();

  try {
    // Drizzle approach for timeline: using multiple queries for different tables
    // In a real refactor, we would use Drizzle's `union` if tables are compatible,
    // but since they have different structures, we keep separate queries.

    // 1. Fetch Communication Logs
    const comms = await db
      .select({
        id: sql`id`,
        entry_type: sql`type`,
        category: sql`'communication'`,
        subject: sql`subject`,
        body: sql`body`,
        status: sql`status`,
        created_at: sql`created_at`,
      })
      .from(sql`communication_logs`)
      .where(
        and(sql`patient_id = ${id}::uuid`, sql`organization_id = ${user.organizationId}::uuid`)
      );

    // 2. Fetch Appointments
    const appointments = await db
      .select({
        id: sql`id`,
        entry_type: sql`'appointment'`,
        category: sql`'clinical'`,
        status: sql`status`,
        created_at: sql`date`,
        start_time: sql`start_time`,
        end_time: sql`end_time`,
      })
      .from(sql`appointments`)
      .where(
        and(sql`patient_id = ${id}::uuid`, sql`organization_id = ${user.organizationId}::uuid`)
      );

    // 3. Fetch Evolutions (SOAP) from real session records so the timeline can
    // expose the complete clinical content instead of only an index preview.
    const sessionRows = await db
      .select()
      .from(sessions)
      .where(withTenant(sessions, user.organizationId, eq(sessions.patientId, id)))
      .orderBy(desc(sessions.createdAt))
      .limit(50);

    const evolutions = sessionRows.map((row) => {
      const observacao = typeof row.observacao === 'string' ? row.observacao : '';
      const preview = stripHtml(observacao);

      return {
        id: row.id,
        entry_type: 'evolution',
        category: 'clinical',
        status: String(row.status ?? 'draft'),
        created_at: new Date(row.createdAt).toISOString(),
        appointment_id: row.appointmentId ?? undefined,
        record_date: row.date ? new Date(row.date).toISOString().split('T')[0] : undefined,
        observacao,
        pain_scale: row.painScale ?? null,
        procedures: Array.isArray(row.procedures) ? row.procedures : [],
        exercises: Array.isArray(row.exercises) ? row.exercises : [],
        measurements: Array.isArray(row.measurements) ? row.measurements : [],
        home_exercises: Array.isArray(row.homeExercises) ? row.homeExercises : [],
        body: preview || undefined,
      };
    });

    // 4. Tarefas vinculadas ao paciente (specs/tarefas-integracoes US-09)
    const taskRows = await db
      .select({
        id: sql`id`,
        entry_type: sql`'task'`,
        category: sql`'task'`,
        subject: sql`titulo`,
        status: sql`status`,
        prioridade: sql`prioridade`,
        responsavel_id: sql`responsavel_id`,
        data_vencimento: sql`data_vencimento`,
        created_at: sql`created_at`,
      })
      .from(sql`tarefas`)
      .where(
        and(
          sql`linked_entity_type = 'patient'`,
          sql`linked_entity_id = ${id}::uuid`,
          sql`organization_id = ${user.organizationId}::uuid`
        )
      );

    // 5. Mensagens WhatsApp — só para admins (fisios/estagiários não acessam CRM)
    let waMessages: Array<Record<string, unknown>> = [];
    if (String(user.role ?? '').toLowerCase() === 'admin') {
      try {
        waMessages = await db
          .select({
            id: sql`m.id`,
            entry_type: sql`'whatsapp_message'`,
            category: sql`'communication'`,
            body: sql`m.content->>'text'`,
            direction: sql`m.direction`,
            status: sql`m.status`,
            created_at: sql`m.created_at`,
          })
          .from(sql`wa_messages m`)
          .where(
            and(
              sql`m.organization_id = ${user.organizationId}::uuid`,
              sql`m.conversation_id IN (SELECT id FROM wa_conversations WHERE patient_id = ${id}::uuid)`
            )
          )
          .orderBy(sql`m.created_at DESC`)
          .limit(30);
      } catch (err) {
        console.error('[Patients/Timeline] wa_messages fetch failed (non-fatal):', err);
      }
    }

    // Combine and Sort
    const timeline = [...comms, ...appointments, ...evolutions, ...taskRows, ...waMessages].sort(
      (a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

    return c.json({ data: timeline });
  } catch (error) {
    console.error('[Patients/Timeline] Error:', error);
    return c.json(
      {
        error: 'Erro ao carregar linha do tempo',
        details: error instanceof Error ? error.message : 'Erro desconhecido',
      },
      500
    );
  }
});

app.get('/:id/export', async (c) => {
  const user = c.get('user');
  const db = createDb(c.env, 'read');
  const { id } = c.req.param();
  if (!isUuid(id)) return c.json({ error: 'ID inválido' }, 400);

  try {
    // 1. Dados Básicos
    const patientResult = await db
      .select()
      .from(patients)
      .where(withTenant(patients, user.organizationId, eq(patients.id, id)))
      .limit(1);

    const patient = patientResult[0];
    if (!patient) return c.json({ error: 'Paciente não encontrado' }, 404);

    // 2. Prontuários (Medical Records) e suas sub-entidades
    const medicalRecords = await db
      .select()
      .from(sql`medical_records`)
      .where(
        and(sql`patient_id = ${id}::uuid`, sql`organization_id = ${user.organizationId}::uuid`)
      );

    // 3. Sessões e Evoluções (SOAP)
    const patientSessions = await db
      .select()
      .from(sessions)
      .where(withTenant(sessions, user.organizationId, eq(sessions.patientId, id)));

    // 4. Agendamentos
    const patientAppointments = await db
      .select()
      .from(sql`appointments`)
      .where(
        and(sql`patient_id = ${id}::uuid`, sql`organization_id = ${user.organizationId}::uuid`)
      );

    // 5. Histórico Financeiro
    const financialHistory = await db
      .select()
      .from(sql`payments`)
      .where(
        and(sql`patient_id = ${id}::uuid`, sql`organization_id = ${user.organizationId}::uuid`)
      );

    const exportData = {
      exportedAt: new Date().toISOString(),
      clinicId: user.organizationId,
      patient: normalizePatientRow(patient as DbRow),
      medicalRecords,
      sessions: patientSessions,
      appointments: patientAppointments,
      financialHistory,
      legalNotice:
        'Este arquivo contém dados sensíveis protegidos pela LGPD. O uso indevido destas informações é de responsabilidade do portador.',
    };

    return c.json({ data: exportData });
  } catch (error) {
    console.error('[Patients/Export] Error:', error);
    return c.json({ error: 'Erro ao exportar dados do paciente' }, 500);
  }
});

// LGPD Direito ao Esquecimento — anonimização irreversível
app.post('/:id/forget', async (c) => {
  const user = c.get('user');
  const db = createDb(c.env, 'write');
  const { id } = c.req.param();
  if (!isUuid(id)) return c.json({ error: 'ID inválido' }, 400);

  const role = (user as any).role;
  if (role !== 'admin' && role !== 'owner') {
    return c.json({ error: 'Apenas administradores podem executar anonimização LGPD' }, 403);
  }

  try {
    const patientResult = await db
      .select()
      .from(patients)
      .where(withTenant(patients, user.organizationId, eq(patients.id, id)))
      .limit(1);

    const patient = patientResult[0];
    if (!patient) return c.json({ error: 'Paciente não encontrado' }, 404);

    // Hash determinístico do ID para permitir referências estatísticas sem reidentificação
    const hashSeed = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(`${user.organizationId}:${id}:forget`)
    );
    const anonSuffix = Array.from(new Uint8Array(hashSeed))
      .slice(0, 4)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    const anonEmail = `anonimizado-${anonSuffix}@lgpd.invalid`;
    const anonName = `Paciente Anonimizado ${anonSuffix}`;

    await db
      .update(patients)
      .set({
        fullName: anonName,
        email: anonEmail,
        phone: null,
        cpf: null,
        rg: null,
        birthDate: null,
        address: null,
        emergencyContact: null,
        emergencyPhone: null,
        healthInsurance: null,
        insuranceNumber: null,
        profession: null,
        isActive: false,
        status: 'Anonimizado',
        deletedAt: new Date(),
        updatedAt: new Date(),
      } as any)
      .where(withTenant(patients, user.organizationId, eq(patients.id, id)));

    // Audit log — imutável para prova de conformidade LGPD
    await db.execute(sql`
			INSERT INTO audit_logs (organization_id, user_id, action, entity_type, entity_id, metadata, created_at)
			VALUES (
				${user.organizationId}::uuid,
				${user.uid},
				'lgpd_forget',
				'patient',
				${id}::uuid,
				${JSON.stringify({ anonSuffix, requestedBy: user.email ?? user.uid })}::jsonb,
				NOW()
			)
		`);

    return c.json({
      success: true,
      anonymized: true,
      anonSuffix,
      message:
        'Dados pessoais anonimizados. Histórico clínico mantido sob pseudônimo para fins estatísticos.',
    });
  } catch (error) {
    console.error('[Patients/Forget] Error:', error);
    return c.json({ error: 'Erro ao anonimizar dados do paciente' }, 500);
  }
});

// ===== ATRIBUIÇÕES DE PROTOCOLO =====
app.get('/:patientId/protocols', requireAuth, async (c) => {
  const user = c.get('user');
  const { patientId } = c.req.param();
  if (!isUuid(patientId)) return c.json({ error: 'Paciente inválido' }, 400);

  const db = createDb(c.env, 'read');
  const [patient] = await db
    .select({ id: patients.id })
    .from(patients)
    .where(withTenant(patients, user.organizationId, eq(patients.id, patientId)))
    .limit(1);
  if (!patient) return c.json({ error: 'Paciente não encontrado' }, 404);

  const data = await db
    .select({
      id: patientProtocols.id,
      organizationId: patientProtocols.organizationId,
      patientId: patientProtocols.patientId,
      protocolId: patientProtocols.protocolId,
      pathologyId: patientProtocols.pathologyId,
      professionalId: patientProtocols.professionalId,
      startDate: patientProtocols.startDate,
      endDate: patientProtocols.endDate,
      status: patientProtocols.status,
      progress: patientProtocols.progress,
      currentPhase: patientProtocols.currentPhase,
      notes: patientProtocols.notes,
      createdAt: patientProtocols.createdAt,
      updatedAt: patientProtocols.updatedAt,
      protocol: {
        id: exerciseProtocols.id,
        name: exerciseProtocols.name,
        conditionName: exerciseProtocols.conditionName,
        weeksTotal: exerciseProtocols.weeksTotal,
        phases: exerciseProtocols.phases,
        evidenceLevel: exerciseProtocols.evidenceLevel,
      },
    })
    .from(patientProtocols)
    .innerJoin(exerciseProtocols, eq(patientProtocols.protocolId, exerciseProtocols.id))
    .where(
      withTenant(patientProtocols, user.organizationId, eq(patientProtocols.patientId, patientId))
    )
    .orderBy(desc(patientProtocols.createdAt));

  return c.json({ data });
});

app.post('/:patientId/protocols', requireAuth, async (c) => {
  const user = c.get('user');
  const { patientId } = c.req.param();
  if (!isUuid(patientId)) return c.json({ error: 'Paciente inválido' }, 400);

  const parsed = createPatientProtocolSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json({ error: 'Dados de protocolo inválidos', issues: parsed.error.flatten() }, 400);
  }

  const db = createDb(c.env);
  const [patient, protocol] = await Promise.all([
    db
      .select({ id: patients.id })
      .from(patients)
      .where(withTenant(patients, user.organizationId, eq(patients.id, patientId)))
      .limit(1)
      .then((rows) => rows[0]),
    db
      .select({
        id: exerciseProtocols.id,
        phases: exerciseProtocols.phases,
      })
      .from(exerciseProtocols)
      .where(
        and(
          eq(exerciseProtocols.id, parsed.data.protocolId),
          eq(exerciseProtocols.isActive, true),
          or(
            eq(exerciseProtocols.isPublic, true),
            eq(exerciseProtocols.organizationId, user.organizationId)
          )
        )
      )
      .limit(1)
      .then((rows) => rows[0]),
  ]);

  if (!patient) return c.json({ error: 'Paciente não encontrado' }, 404);
  if (!protocol) return c.json({ error: 'Protocolo não encontrado' }, 404);

  try {
    const [created] = await db
      .insert(patientProtocols)
      .values({
        organizationId: user.organizationId,
        patientId,
        protocolId: protocol.id,
        professionalId: user.uid,
        startDate: parsed.data.startDate,
        currentPhase: parsed.data.currentPhase ?? protocol.phases?.[0]?.name ?? null,
        pathologyId: parsed.data.pathologyId ?? null,
        notes: parsed.data.notes ?? null,
      })
      .returning();
    return c.json({ data: created }, 201);
  } catch (error) {
    if ((error as { code?: string }).code === '23505') {
      return c.json({ error: 'Este protocolo já está ativo para o paciente' }, 409);
    }
    // 23514 vem do trigger que impede apontar para a patologia de outro
    // paciente. É erro de quem chamou, não falha do servidor.
    if ((error as { code?: string }).code === '23514') {
      return c.json({ error: 'A patologia informada não é deste paciente' }, 400);
    }
    console.error('[Patients/Protocols] create failed', {
      patientId,
      protocolId: parsed.data.protocolId,
      organizationId: user.organizationId,
      error,
    });
    return c.json({ error: 'Não foi possível aplicar o protocolo' }, 500);
  }
});

app.on(['PATCH', 'PUT'], '/:patientId/protocols/:assignmentId', requireAuth, async (c) => {
  const user = c.get('user');
  const { patientId, assignmentId } = c.req.param();
  if (!isUuid(patientId) || !isUuid(assignmentId)) {
    return c.json({ error: 'Identificador inválido' }, 400);
  }

  const parsed = updatePatientProtocolSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json({ error: 'Alterações inválidas', issues: parsed.error.flatten() }, 400);
  }

  const update = {
    ...parsed.data,
    endDate:
      parsed.data.endDate ??
      (parsed.data.status === 'completed' || parsed.data.status === 'cancelled'
        ? new Date().toISOString().slice(0, 10)
        : undefined),
    updatedAt: new Date(),
  };

  const db = createDb(c.env);
  let updated;
  try {
    [updated] = await db
      .update(patientProtocols)
      .set(update)
      .where(
        withTenant(
          patientProtocols,
          user.organizationId,
          eq(patientProtocols.id, assignmentId),
          eq(patientProtocols.patientId, patientId)
        )
      )
      .returning();
  } catch (error) {
    if ((error as { code?: string }).code === '23514') {
      return c.json({ error: 'A patologia informada não é deste paciente' }, 400);
    }
    console.error('[Patients/Protocols] update failed', {
      patientId,
      assignmentId,
      organizationId: user.organizationId,
      error,
    });
    return c.json({ error: 'Não foi possível atualizar o protocolo' }, 500);
  }

  if (!updated) return c.json({ error: 'Atribuição não encontrada' }, 404);
  return c.json({ data: updated });
});

app.delete('/:patientId/protocols/:assignmentId', requireAuth, async (c) => {
  const user = c.get('user');
  const { patientId, assignmentId } = c.req.param();
  if (!isUuid(patientId) || !isUuid(assignmentId)) {
    return c.json({ error: 'Identificador inválido' }, 400);
  }

  const db = createDb(c.env);
  const [removed] = await db
    .update(patientProtocols)
    .set({
      status: 'cancelled',
      endDate: new Date().toISOString().slice(0, 10),
      deletedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(
      withTenant(
        patientProtocols,
        user.organizationId,
        eq(patientProtocols.id, assignmentId),
        eq(patientProtocols.patientId, patientId)
      )
    )
    .returning({ id: patientProtocols.id });

  if (!removed) return c.json({ error: 'Atribuição não encontrada' }, 404);
  return c.json({ data: { id: removed.id, deleted: true } });
});

registerPatientClinicalDetailRoutes(app);

export { app as patientsRoutes };
