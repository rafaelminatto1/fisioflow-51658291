--
-- PostgreSQL database dump
--

\restrict 4WKttrdPZwya33PtNqGlnUMmkgIqcDczyb9NsrGuQRu2bXX0EBSjfJBi0dwUt6U

-- Dumped from database version 17.10 (29ad1b7)
-- Dumped by pg_dump version 17.10 (Ubuntu 17.10-1.pgdg24.04+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: pg_session_jwt; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pg_session_jwt WITH SCHEMA public;


--
-- Name: EXTENSION pg_session_jwt; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pg_session_jwt IS 'pg_session_jwt: manage authentication sessions using JWTs';


--
-- Name: drizzle; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA drizzle;


--
-- Name: neon_auth; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA neon_auth;


--
-- Name: pgrst; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA pgrst;


--
-- Name: btree_gist; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;


--
-- Name: EXTENSION btree_gist; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION btree_gist IS 'support for indexing common datatypes in GiST';


--
-- Name: online_advisor; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS online_advisor WITH SCHEMA public;


--
-- Name: EXTENSION online_advisor; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION online_advisor IS 'Online index advisor';


--
-- Name: pg_prewarm; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pg_prewarm WITH SCHEMA public;


--
-- Name: EXTENSION pg_prewarm; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pg_prewarm IS 'prewarm relation data';


--
-- Name: pg_stat_statements; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pg_stat_statements WITH SCHEMA public;


--
-- Name: EXTENSION pg_stat_statements; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pg_stat_statements IS 'track planning and execution statistics of all SQL statements executed';


--
-- Name: pg_trgm; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;


--
-- Name: EXTENSION pg_trgm; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pg_trgm IS 'text similarity measurement and index searching based on trigrams';


--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;


--
-- Name: EXTENSION pgcrypto; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';


--
-- Name: unaccent; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA public;


--
-- Name: EXTENSION unaccent; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION unaccent IS 'text search dictionary that removes accents';


--
-- Name: vector; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA public;


--
-- Name: EXTENSION vector; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION vector IS 'vector data type and ivfflat and hnsw access methods';


--
-- Name: appointment_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.appointment_status AS ENUM (
    'scheduled',
    'confirmed',
    'in_progress',
    'completed',
    'cancelled',
    'no_show',
    'rescheduled',
    'agendado',
    'atendido',
    'avaliacao',
    'faltou',
    'faltou_com_aviso',
    'faltou_sem_aviso',
    'nao_atendido',
    'nao_atendido_sem_cobranca',
    'presenca_confirmada',
    'remarcar'
);


--
-- Name: appointment_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.appointment_type AS ENUM (
    'evaluation',
    'session',
    'reassessment',
    'group',
    'return'
);


--
-- Name: biomechanics_assessment_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.biomechanics_assessment_type AS ENUM (
    'static_posture',
    'gait_analysis',
    'running_analysis',
    'functional_movement'
);


--
-- Name: biomechanics_metric_provenance; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.biomechanics_metric_provenance AS ENUM (
    'device_pose',
    'container_pose',
    'manual',
    'patient_reported',
    'derived',
    'synthetic_demo'
);


--
-- Name: checkin_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.checkin_status AS ENUM (
    'present',
    'absent',
    'late'
);


--
-- Name: contact_lifecycle_stage; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.contact_lifecycle_stage AS ENUM (
    'lead',
    'mql',
    'sql',
    'opportunity',
    'customer',
    'churned'
);


--
-- Name: enrollment_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enrollment_status AS ENUM (
    'confirmed',
    'waitlist',
    'cancelled'
);


--
-- Name: evidence_level; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.evidence_level AS ENUM (
    'A',
    'B',
    'C',
    'D'
);


--
-- Name: exercise_difficulty; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.exercise_difficulty AS ENUM (
    'iniciante',
    'intermediario',
    'avancado'
);


--
-- Name: exercise_protocol_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.exercise_protocol_type AS ENUM (
    'pos_operatorio',
    'patologia',
    'preventivo',
    'esportivo',
    'funcional'
);


--
-- Name: file_category; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.file_category AS ENUM (
    'exam',
    'imaging',
    'document',
    'before_after',
    'other'
);


--
-- Name: file_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.file_type AS ENUM (
    'pdf',
    'jpg',
    'png',
    'docx',
    'other'
);


--
-- Name: gender; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.gender AS ENUM (
    'M',
    'F',
    'O'
);


--
-- Name: goal_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.goal_status AS ENUM (
    'pending',
    'in_progress',
    'achieved',
    'abandoned'
);


--
-- Name: group_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.group_status AS ENUM (
    'active',
    'inactive',
    'full'
);


--
-- Name: media_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.media_type AS ENUM (
    'image',
    'video',
    'youtube'
);


--
-- Name: note_access_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.note_access_role AS ENUM (
    'owner',
    'editor',
    'commenter',
    'viewer',
    'no_access'
);


--
-- Name: note_attachment_storage; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.note_attachment_storage AS ENUM (
    'r2'
);


--
-- Name: note_audit_outcome; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.note_audit_outcome AS ENUM (
    'allowed',
    'denied'
);


--
-- Name: note_capability; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.note_capability AS ENUM (
    'view',
    'comment',
    'edit_content',
    'edit_properties',
    'share',
    'export',
    'publish',
    'manage_permissions',
    'delete'
);


--
-- Name: note_classification; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.note_classification AS ENUM (
    'private',
    'team',
    'operational',
    'clinical'
);


--
-- Name: note_comment_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.note_comment_status AS ENUM (
    'open',
    'resolved'
);


--
-- Name: note_mention_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.note_mention_type AS ENUM (
    'patient',
    'profile',
    'team',
    'task',
    'appointment',
    'session',
    'note',
    'document',
    'protocol',
    'exercise'
);


--
-- Name: note_permission_subject; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.note_permission_subject AS ENUM (
    'user',
    'team',
    'role',
    'organization',
    'patient_portal',
    'share_link'
);


--
-- Name: note_relation_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.note_relation_type AS ENUM (
    'mentions',
    'references',
    'relates_to',
    'created_from',
    'derived_from',
    'blocks',
    'follows_up'
);


--
-- Name: note_sensitivity; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.note_sensitivity AS ENUM (
    'internal',
    'patient_personal',
    'clinical_sensitive',
    'restricted'
);


--
-- Name: note_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.note_status AS ENUM (
    'draft',
    'active',
    'under_review',
    'archived'
);


--
-- Name: note_task_sync_mode; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.note_task_sync_mode AS ENUM (
    'one_way',
    'two_way'
);


--
-- Name: note_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.note_type AS ENUM (
    'personal',
    'team',
    'patient_context',
    'appointment',
    'meeting',
    'clinical_protocol',
    'operational',
    'template'
);


--
-- Name: package_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.package_status AS ENUM (
    'active',
    'expired',
    'used',
    'cancelled',
    'depleted'
);


--
-- Name: pathology_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.pathology_status AS ENUM (
    'active',
    'treated',
    'monitoring'
);


--
-- Name: patient_protocol_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.patient_protocol_status AS ENUM (
    'active',
    'paused',
    'completed',
    'cancelled'
);


--
-- Name: payment_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.payment_status AS ENUM (
    'pending',
    'paid',
    'partial',
    'refunded'
);


--
-- Name: protocol_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.protocol_type AS ENUM (
    'pos_operatorio',
    'patologia',
    'preventivo',
    'esportivo',
    'funcional',
    'neurologico',
    'respiratorio',
    'conservador',
    'geriatria'
);


--
-- Name: role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.role AS ENUM (
    'admin',
    'fisioterapeuta',
    'recepcionista',
    'estagiario',
    'paciente',
    'parceiro',
    'pending'
);


--
-- Name: session_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.session_status AS ENUM (
    'draft',
    'under_review',
    'finalized',
    'cancelled'
);


--
-- Name: task_priority; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.task_priority AS ENUM (
    'low',
    'medium',
    'high',
    'urgent'
);


--
-- Name: user_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.user_role AS ENUM (
    'admin',
    'fisioterapeuta',
    'recepcionista',
    'estagiario',
    'paciente'
);


--
-- Name: pre_config(); Type: FUNCTION; Schema: pgrst; Owner: -
--

CREATE FUNCTION pgrst.pre_config() RETURNS void
    LANGUAGE sql
    SET search_path TO ''
    AS $$
  SELECT
      set_config('pgrst.db_schemas', 'public', true)
    , set_config('pgrst.db_aggregates_enabled', 'true', true)
    , set_config('pgrst.db_anon_role', 'anonymous', true)
    , set_config('pgrst.jwt_role_claim_key', '.role', true)
    , set_config('pgrst.db_max_rows', '1000', true)
    , set_config('pgrst.openapi_mode', 'disabled', true)
    , set_config('pgrst.server_cors_allowed_origins', 'https://fisioflow.pages.dev,https://moocafisio.com.br,https://www.moocafisio.com.br', true)
$$;


--
-- Name: bio_block_metric_mutation_when_signed(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.bio_block_metric_mutation_when_signed() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM biomechanics_assessments a
     WHERE a.id = COALESCE(NEW.assessment_id, OLD.assessment_id)
       AND a.signed_at IS NOT NULL)
  THEN
    RAISE EXCEPTION 'BIO_SIGNED_ASSESSMENT_IMMUTABLE assessment=%',
      COALESCE(NEW.assessment_id, OLD.assessment_id);
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;


--
-- Name: bio_block_synthetic_on_signed(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.bio_block_synthetic_on_signed() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.status = 'signed' AND EXISTS (
    SELECT 1 FROM biomechanics_metrics m
     WHERE m.assessment_id = NEW.id
       AND m.superseded_at IS NULL
       AND m.provenance = 'synthetic_demo')
  THEN
    RAISE EXCEPTION 'BIO_SYNTHETIC_METRIC_IN_SIGNED_REPORT assessment=%', NEW.id;
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: calculate_patient_risk(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.calculate_patient_risk(target_patient_id uuid) RETURNS TABLE(id uuid, patient_id uuid, calculated_at timestamp with time zone, dropout_risk_score numeric, no_show_risk_score numeric, poor_outcome_risk_score numeric, overall_risk_score numeric, risk_level text, risk_factors jsonb, protective_factors jsonb, recommended_actions text[], days_since_last_session integer, upcoming_appointments integer, session_attendance_rate numeric, created_at timestamp with time zone)
    LANGUAGE sql
    AS $$
  WITH appointment_stats AS (
    SELECT
      COUNT(*) FILTER (WHERE status::text IN ('completed', 'no_show', 'atendido', 'faltou', 'faltou_sem_aviso', 'faltou_com_aviso'))::INT AS relevant_appointments,
      COUNT(*) FILTER (WHERE status::text IN ('no_show', 'faltou', 'faltou_sem_aviso', 'faltou_com_aviso'))::INT AS no_show_count,
      COUNT(*) FILTER (
        WHERE status::text IN ('scheduled', 'confirmed', 'agendado', 'presenca_confirmada')
          AND ((date)::timestamp + start_time) > NOW()
      )::INT AS upcoming_appointments
    FROM appointments
    WHERE patient_id = target_patient_id
  ),
  metrics AS (
    SELECT
      MAX(session_date)::date AS last_session_date,
      AVG(COALESCE(pain_reduction, 0))::NUMERIC AS avg_pain_reduction,
      AVG(COALESCE(functional_improvement, 0))::NUMERIC AS avg_functional_improvement
    FROM patient_session_metrics
    WHERE patient_id = target_patient_id
  ),
  goals AS (
    SELECT
      COUNT(*)::INT AS total_goals,
      COUNT(*) FILTER (WHERE status = 'achieved')::INT AS achieved_goals
    FROM patient_goal_tracking
    WHERE patient_id = target_patient_id
  ),
  derived AS (
    SELECT
      COALESCE((CURRENT_DATE - m.last_session_date), 30)::INT AS days_since_last_session,
      a.upcoming_appointments,
      CASE
        WHEN a.relevant_appointments > 0
          THEN ROUND(((a.relevant_appointments - a.no_show_count)::NUMERIC / a.relevant_appointments::NUMERIC) * 100, 2)
        ELSE 70::NUMERIC
      END AS session_attendance_rate,
      ROUND(
        LEAST(
          100,
          GREATEST(
            0,
            COALESCE((CURRENT_DATE - m.last_session_date), 30) * 1.8
            + CASE WHEN a.upcoming_appointments = 0 THEN 18 ELSE 0 END
            + CASE
                WHEN a.relevant_appointments > 0
                  THEN (a.no_show_count::NUMERIC / a.relevant_appointments::NUMERIC) * 35
                ELSE 12
              END
          )
        ),
        2
      ) AS dropout_risk_score,
      ROUND(
        LEAST(
          100,
          GREATEST(
            0,
            CASE
              WHEN a.relevant_appointments > 0
                THEN (a.no_show_count::NUMERIC / a.relevant_appointments::NUMERIC) * 100
              ELSE 10
            END
          )
        ),
        2
      ) AS no_show_risk_score,
      ROUND(
        LEAST(
          100,
          GREATEST(
            0,
            (CASE WHEN m.avg_functional_improvement IS NULL THEN 38 ELSE 55 - m.avg_functional_improvement END)
            + (CASE WHEN m.avg_pain_reduction IS NULL THEN 22 ELSE 45 - m.avg_pain_reduction END)
            + (CASE
                WHEN g.total_goals > 0 AND g.achieved_goals = 0 THEN 10
                WHEN g.total_goals = 0 THEN 6
                ELSE 0
              END)
          )
        ),
        2
      ) AS poor_outcome_risk_score,
      m.avg_pain_reduction,
      m.avg_functional_improvement,
      g.total_goals,
      g.achieved_goals,
      a.no_show_count
    FROM appointment_stats a
    CROSS JOIN metrics m
    CROSS JOIN goals g
  )
  SELECT
    gen_random_uuid() AS id,
    target_patient_id AS patient_id,
    NOW() AS calculated_at,
    d.dropout_risk_score,
    d.no_show_risk_score,
    d.poor_outcome_risk_score,
    ROUND((d.dropout_risk_score * 0.45) + (d.no_show_risk_score * 0.25) + (d.poor_outcome_risk_score * 0.30), 2) AS overall_risk_score,
    CASE
      WHEN ((d.dropout_risk_score * 0.45) + (d.no_show_risk_score * 0.25) + (d.poor_outcome_risk_score * 0.30)) >= 75 THEN 'critical'
      WHEN ((d.dropout_risk_score * 0.45) + (d.no_show_risk_score * 0.25) + (d.poor_outcome_risk_score * 0.30)) >= 60 THEN 'high'
      WHEN ((d.dropout_risk_score * 0.45) + (d.no_show_risk_score * 0.25) + (d.poor_outcome_risk_score * 0.30)) >= 35 THEN 'medium'
      ELSE 'low'
    END AS risk_level,
    jsonb_build_object(
      'attendance_rate', d.session_attendance_rate,
      'days_since_last_session', d.days_since_last_session,
      'no_show_count', d.no_show_count,
      'upcoming_appointments', d.upcoming_appointments,
      'avg_pain_reduction', COALESCE(d.avg_pain_reduction, 0),
      'avg_functional_improvement', COALESCE(d.avg_functional_improvement, 0),
      'goals_total', d.total_goals,
      'goals_achieved', d.achieved_goals
    ) AS risk_factors,
    jsonb_build_object(
      'has_upcoming_appointments', d.upcoming_appointments > 0,
      'goal_completion_ratio', CASE WHEN d.total_goals > 0 THEN ROUND((d.achieved_goals::NUMERIC / d.total_goals::NUMERIC) * 100, 2) ELSE 0 END,
      'recent_sessions', CASE WHEN d.days_since_last_session <= 14 THEN true ELSE false END
    ) AS protective_factors,
    ARRAY_REMOVE(ARRAY[
      CASE WHEN d.upcoming_appointments = 0 THEN 'Agendar contato ativo e próxima sessão.' END,
      CASE WHEN d.session_attendance_rate < 75 THEN 'Reforçar adesão e confirmar presença com antecedência.' END,
      CASE WHEN COALESCE(d.avg_functional_improvement, 0) < 10 THEN 'Reavaliar progressão funcional e ajustar o plano terapêutico.' END,
      CASE WHEN COALESCE(d.avg_pain_reduction, 0) < 10 THEN 'Investigar barreiras clínicas para redução de dor.' END
    ]::TEXT[], NULL) AS recommended_actions,
    d.days_since_last_session,
    d.upcoming_appointments,
    d.session_attendance_rate,
    NOW() AS created_at
  FROM derived d
$$;


--
-- Name: contacts_set_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.contacts_set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$ BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;


--
-- Name: crm_automation_rules_touch(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.crm_automation_rules_touch() RETURNS trigger
    LANGUAGE plpgsql
    AS $$ BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;


--
-- Name: lead_efetivado_to_patient(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lead_efetivado_to_patient() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  v_contact RECORD;
  v_patient_id UUID;
  v_auto_convert BOOLEAN := true;
BEGIN
  IF NEW.estagio IS DISTINCT FROM 'efetivado' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.estagio = 'efetivado' THEN RETURN NEW; END IF;
  IF NEW.contact_id IS NULL THEN
    RAISE WARNING 'Lead % efetivado sem contact_id', NEW.id;
    RETURN NEW;
  END IF;
  SELECT * INTO v_contact FROM contacts WHERE id = NEW.contact_id FOR UPDATE;
  IF NOT FOUND THEN RETURN NEW; END IF;
  SELECT COALESCE((metadata->>'auto_convert_on_efetivado')::boolean, true) INTO v_auto_convert FROM organizations WHERE id = NEW.organization_id;
  IF v_contact.primary_patient_id IS NULL AND v_auto_convert THEN
    INSERT INTO patients (organization_id, full_name, phone, email, origin, referred_by, contact_id, is_active, created_at, updated_at)
    VALUES (NEW.organization_id, NEW.nome, NEW.telefone, NEW.email, COALESCE(NEW.origem, v_contact.origem_first_touch), NEW.responsavel_id, v_contact.id, true, NOW(), NOW())
    RETURNING id INTO v_patient_id;
    UPDATE contacts SET primary_patient_id = v_patient_id, lifecycle_stage = 'customer', updated_at = NOW() WHERE id = v_contact.id;
  ELSE
    UPDATE contacts SET lifecycle_stage = 'customer', updated_at = NOW() WHERE id = v_contact.id AND lifecycle_stage IS DISTINCT FROM 'customer';
  END IF;
  INSERT INTO contact_activities (organization_id, contact_id, tipo, titulo, descricao, ref_lead_id, ref_patient_id, payload, created_by)
  VALUES (NEW.organization_id, v_contact.id, 'conversion', 'Lead efetivado', 'Lead movido para estágio efetivado — paciente criado automaticamente.', NEW.id, COALESCE(v_patient_id, v_contact.primary_patient_id), jsonb_build_object('auto_convert', v_auto_convert, 'previous_stage', CASE WHEN TG_OP='UPDATE' THEN OLD.estagio ELSE NULL END), NEW.responsavel_id);
  RETURN NEW;
END;
$$;


--
-- Name: lead_stage_to_contact_lifecycle(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lead_stage_to_contact_lifecycle() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  v_new_stage contact_lifecycle_stage;
BEGIN
  IF NEW.contact_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.estagio = OLD.estagio THEN RETURN NEW; END IF;
  v_new_stage := CASE NEW.estagio
    WHEN 'aguardando' THEN 'lead'::contact_lifecycle_stage
    WHEN 'em_contato' THEN 'mql'::contact_lifecycle_stage
    WHEN 'avaliacao_agendada' THEN 'sql'::contact_lifecycle_stage
    WHEN 'avaliacao_realizada' THEN 'opportunity'::contact_lifecycle_stage
    WHEN 'efetivado' THEN 'customer'::contact_lifecycle_stage
    WHEN 'nao_efetivado' THEN 'churned'::contact_lifecycle_stage
    ELSE NULL END;
  IF v_new_stage IS NOT NULL THEN
    UPDATE contacts SET lifecycle_stage = v_new_stage, updated_at = NOW() WHERE id = NEW.contact_id AND lifecycle_stage IS DISTINCT FROM v_new_stage;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    INSERT INTO contact_activities (organization_id, contact_id, tipo, titulo, ref_lead_id, payload, created_by)
    VALUES (NEW.organization_id, NEW.contact_id, 'stage_change', 'Estágio: ' || NEW.estagio, NEW.id, jsonb_build_object('from', OLD.estagio, 'to', NEW.estagio), NEW.responsavel_id);
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: normalize_phone(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.normalize_phone(p text) RETURNS text
    LANGUAGE sql IMMUTABLE
    AS $$ SELECT NULLIF(regexp_replace(COALESCE(p,''), '[^0-9]', '', 'g'), '') $$;


--
-- Name: nps_on_response(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.nps_on_response() RETURNS trigger
    LANGUAGE plpgsql
    AS $$ BEGIN IF NEW.score IS NULL THEN RETURN NEW; END IF; NEW.responded_at := COALESCE(NEW.responded_at, NOW()); NEW.classification := CASE WHEN NEW.score >= 9 THEN 'promoter' WHEN NEW.score >= 7 THEN 'passive' ELSE 'detractor' END; INSERT INTO contact_activities (organization_id, contact_id, tipo, titulo, descricao, ref_campaign_id, ref_automation_id, payload) VALUES (NEW.organization_id, NEW.contact_id, 'nps', 'NPS respondido: ' || NEW.score::text || ' (' || NEW.classification || ')', LEFT(COALESCE(NEW.comentario, ''), 500), NEW.campaign_id, NEW.rule_id, jsonb_build_object('score', NEW.score, 'classification', NEW.classification)); RETURN NEW; END; $$;


--
-- Name: nps_surveys_touch(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.nps_surveys_touch() RETURNS trigger
    LANGUAGE plpgsql
    AS $$ BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;


--
-- Name: reset_ai_spend(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.reset_ai_spend() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
BEGIN
  UPDATE ai_config
  SET current_spend_usd = 0, spend_reset_at = now(), updated_at = now()
  WHERE spend_reset_at < now() - INTERVAL '1 month';
END;
$$;


--
-- Name: show_db_tree(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.show_db_tree() RETURNS TABLE(tree_structure text)
    LANGUAGE plpgsql
    AS $$
BEGIN
    -- First show all databases
    RETURN QUERY
    SELECT ':file_folder: ' || datname || ' (DATABASE)'
    FROM pg_database 
    WHERE datistemplate = false;

    -- Then show current database structure
    RETURN QUERY
    WITH RECURSIVE 
    -- Get schemas
    schemas AS (
        SELECT 
            n.nspname AS object_name,
            1 AS level,
            n.nspname AS path,
            'SCHEMA' AS object_type
        FROM pg_namespace n
        WHERE n.nspname NOT LIKE 'pg_%' 
        AND n.nspname != 'information_schema'
    ),

    -- Get all objects (tables, views, functions, etc.)
    objects AS (
        SELECT 
            c.relname AS object_name,
            2 AS level,
            s.path || ' → ' || c.relname AS path,
            CASE c.relkind
                WHEN 'r' THEN 'TABLE'
                WHEN 'v' THEN 'VIEW'
                WHEN 'm' THEN 'MATERIALIZED VIEW'
                WHEN 'i' THEN 'INDEX'
                WHEN 'S' THEN 'SEQUENCE'
                WHEN 'f' THEN 'FOREIGN TABLE'
            END AS object_type
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        JOIN schemas s ON n.nspname = s.object_name
        WHERE c.relkind IN ('r','v','m','i','S','f')

        UNION ALL

        SELECT 
            p.proname AS object_name,
            2 AS level,
            s.path || ' → ' || p.proname AS path,
            'FUNCTION' AS object_type
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        JOIN schemas s ON n.nspname = s.object_name
    ),

    -- Combine schemas and objects
    combined AS (
        SELECT * FROM schemas
        UNION ALL
        SELECT * FROM objects
    )

    -- Final output with tree-like formatting
    SELECT 
        REPEAT('    ', level) || 
        CASE 
            WHEN level = 1 THEN '└── :open_file_folder: '
            ELSE '    └── ' || 
                CASE object_type
                    WHEN 'TABLE' THEN ':bar_chart: '
                    WHEN 'VIEW' THEN ':eye: '
                    WHEN 'MATERIALIZED VIEW' THEN ':newspaper: '
                    WHEN 'FUNCTION' THEN ':zap: '
                    WHEN 'INDEX' THEN ':mag: '
                    WHEN 'SEQUENCE' THEN ':1234: '
                    WHEN 'FOREIGN TABLE' THEN ':globe_with_meridians: '
                    ELSE ''
                END
        END || object_name || ' (' || object_type || ')'
    FROM combined
    ORDER BY path;
END;
$$;


--
-- Name: update_updated_at_column(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_updated_at_column() RETURNS trigger
    LANGUAGE plpgsql
    AS $$ BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: __drizzle_migrations; Type: TABLE; Schema: drizzle; Owner: -
--

CREATE TABLE drizzle.__drizzle_migrations (
    id integer NOT NULL,
    hash text NOT NULL,
    created_at bigint
);


--
-- Name: __drizzle_migrations_id_seq; Type: SEQUENCE; Schema: drizzle; Owner: -
--

CREATE SEQUENCE drizzle.__drizzle_migrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: __drizzle_migrations_id_seq; Type: SEQUENCE OWNED BY; Schema: drizzle; Owner: -
--

ALTER SEQUENCE drizzle.__drizzle_migrations_id_seq OWNED BY drizzle.__drizzle_migrations.id;


--
-- Name: account; Type: TABLE; Schema: neon_auth; Owner: -
--

CREATE TABLE neon_auth.account (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    "accountId" text NOT NULL,
    "providerId" text NOT NULL,
    "userId" uuid NOT NULL,
    "accessToken" text,
    "refreshToken" text,
    "idToken" text,
    "accessTokenExpiresAt" timestamp with time zone,
    "refreshTokenExpiresAt" timestamp with time zone,
    scope text,
    password text,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL
);


--
-- Name: invitation; Type: TABLE; Schema: neon_auth; Owner: -
--

CREATE TABLE neon_auth.invitation (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    "organizationId" uuid NOT NULL,
    email text NOT NULL,
    role text,
    status text NOT NULL,
    "expiresAt" timestamp with time zone NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "inviterId" uuid NOT NULL
);


--
-- Name: jwks; Type: TABLE; Schema: neon_auth; Owner: -
--

CREATE TABLE neon_auth.jwks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    "publicKey" text NOT NULL,
    "privateKey" text NOT NULL,
    "createdAt" timestamp with time zone NOT NULL,
    "expiresAt" timestamp with time zone
);


--
-- Name: member; Type: TABLE; Schema: neon_auth; Owner: -
--

CREATE TABLE neon_auth.member (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    "organizationId" uuid NOT NULL,
    "userId" uuid NOT NULL,
    role text NOT NULL,
    "createdAt" timestamp with time zone NOT NULL
);


--
-- Name: organization; Type: TABLE; Schema: neon_auth; Owner: -
--

CREATE TABLE neon_auth.organization (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    logo text,
    "createdAt" timestamp with time zone NOT NULL,
    metadata text
);


--
-- Name: project_config; Type: TABLE; Schema: neon_auth; Owner: -
--

CREATE TABLE neon_auth.project_config (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    endpoint_id text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    trusted_origins jsonb NOT NULL,
    social_providers jsonb NOT NULL,
    email_provider jsonb,
    email_and_password jsonb,
    allow_localhost boolean NOT NULL,
    plugin_configs jsonb,
    webhook_config jsonb
);


--
-- Name: session; Type: TABLE; Schema: neon_auth; Owner: -
--

CREATE TABLE neon_auth.session (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    "expiresAt" timestamp with time zone NOT NULL,
    token text NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    "ipAddress" text,
    "userAgent" text,
    "userId" uuid NOT NULL,
    "impersonatedBy" text,
    "activeOrganizationId" text
);


--
-- Name: user; Type: TABLE; Schema: neon_auth; Owner: -
--

CREATE TABLE neon_auth."user" (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    "emailVerified" boolean NOT NULL,
    image text,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    role text,
    banned boolean,
    "banReason" text,
    "banExpires" timestamp with time zone
);


--
-- Name: verification; Type: TABLE; Schema: neon_auth; Owner: -
--

CREATE TABLE neon_auth.verification (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    identifier text NOT NULL,
    value text NOT NULL,
    "expiresAt" timestamp with time zone NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: achievements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.achievements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code text NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    xp_reward integer DEFAULT 50,
    icon text,
    category text DEFAULT 'general'::text,
    requirements jsonb,
    created_at timestamp with time zone DEFAULT now(),
    organization_id uuid,
    updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE ONLY public.achievements FORCE ROW LEVEL SECURITY;


--
-- Name: achievements_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.achievements_log (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    achievement_id uuid NOT NULL,
    achievement_title text NOT NULL,
    unlocked_at timestamp with time zone,
    xp_reward integer,
    organization_id uuid
);

ALTER TABLE ONLY public.achievements_log FORCE ROW LEVEL SECURITY;


--
-- Name: activity_lab_clinic_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.activity_lab_clinic_profiles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    clinic_name character varying(150) NOT NULL,
    professional_name character varying(150),
    registration_number character varying(80),
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.activity_lab_clinic_profiles FORCE ROW LEVEL SECURITY;


--
-- Name: activity_lab_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.activity_lab_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    protocol_name character varying(160) NOT NULL,
    body_part character varying(120) NOT NULL,
    side character varying(10) DEFAULT 'LEFT'::character varying NOT NULL,
    test_type character varying(40) DEFAULT 'isometric'::character varying NOT NULL,
    peak_force numeric(10,2) DEFAULT 0 NOT NULL,
    avg_force numeric(10,2) DEFAULT 0 NOT NULL,
    duration integer DEFAULT 0 NOT NULL,
    rfd numeric(10,2) DEFAULT 0 NOT NULL,
    sensitivity integer DEFAULT 3 NOT NULL,
    raw_force_data jsonb DEFAULT '[]'::jsonb NOT NULL,
    sample_rate integer DEFAULT 80 NOT NULL,
    device_model character varying(120) DEFAULT 'Tindeq'::character varying NOT NULL,
    device_firmware character varying(120) DEFAULT ''::character varying NOT NULL,
    device_battery integer DEFAULT 0 NOT NULL,
    measurement_mode character varying(40) DEFAULT 'isometric'::character varying NOT NULL,
    is_simulated boolean DEFAULT false NOT NULL,
    notes text DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.activity_lab_sessions FORCE ROW LEVEL SECURITY;


--
-- Name: agent_memories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.agent_memories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid,
    therapist_id text,
    session_id text,
    profile_types text[] DEFAULT '{organization}'::text[] NOT NULL,
    content text NOT NULL,
    embedding public.vector(1024),
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.agent_memories FORCE ROW LEVEL SECURITY;


--
-- Name: ai_config; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_config (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    default_chat_model text DEFAULT 'glm-4.7-flash'::text,
    default_analysis_model text DEFAULT 'glm-4.7-flash'::text,
    default_vision_model text DEFAULT 'glm-5v-turbo'::text,
    default_transcription_model text DEFAULT 'glm-asr-2512'::text,
    default_embedding_model text DEFAULT '@cf/baai/bge-base-en-v1.5'::text,
    thinking_enabled boolean DEFAULT false,
    thinking_budget text DEFAULT 'MEDIUM'::text,
    monthly_budget_usd numeric DEFAULT 50.00,
    current_spend_usd numeric DEFAULT 0.00,
    spend_reset_at timestamp with time zone DEFAULT now(),
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT ai_config_thinking_budget_check CHECK ((thinking_budget = ANY (ARRAY['MINIMAL'::text, 'LOW'::text, 'MEDIUM'::text, 'HIGH'::text])))
);


--
-- Name: ai_models; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_models (
    id text NOT NULL,
    provider text NOT NULL,
    display_name text NOT NULL,
    description text,
    capabilities text[] DEFAULT '{}'::text[],
    input_cost_per_1m numeric DEFAULT 0,
    output_cost_per_1m numeric DEFAULT 0,
    cached_cost_per_1m numeric DEFAULT 0,
    context_length integer,
    is_free boolean DEFAULT false,
    is_default boolean DEFAULT false,
    is_available boolean DEFAULT true,
    sort_order integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT ai_models_provider_check CHECK ((provider = ANY (ARRAY['zai'::text, 'workers-ai'::text, 'openai'::text, 'anthropic'::text, 'gemini'::text])))
);


--
-- Name: ai_peer_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_peer_reviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    session_id uuid,
    therapist_id text,
    quality_score numeric,
    insights jsonb DEFAULT '[]'::jsonb,
    missing_tests jsonb DEFAULT '[]'::jsonb,
    suggestions jsonb DEFAULT '[]'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: ai_usage; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_usage (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    user_id uuid,
    model character varying(100) NOT NULL,
    provider character varying(50) NOT NULL,
    prompt_tokens integer DEFAULT 0,
    completion_tokens integer DEFAULT 0,
    total_tokens integer DEFAULT 0,
    latency_ms integer,
    status integer DEFAULT 200,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.ai_usage FORCE ROW LEVEL SECURITY;


--
-- Name: ai_usage_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_usage_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    user_id uuid,
    patient_id uuid,
    task_type character varying(50) NOT NULL,
    model character varying(100) NOT NULL,
    provider character varying(50) NOT NULL,
    input_tokens integer DEFAULT 0 NOT NULL,
    output_tokens integer DEFAULT 0 NOT NULL,
    total_tokens integer DEFAULT 0 NOT NULL,
    estimated_cost_usd double precision DEFAULT 0 NOT NULL,
    estimated_cost_brl double precision DEFAULT 0 NOT NULL,
    latency_ms integer,
    status character varying(32) DEFAULT 'completed'::character varying NOT NULL,
    gateway_used boolean DEFAULT false NOT NULL,
    cache_hit boolean DEFAULT false NOT NULL,
    error_message text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ai_usage_events_status_check CHECK (((status)::text = ANY ((ARRAY['completed'::character varying, 'failed'::character varying, 'blocked_by_budget'::character varying, 'fallback'::character varying])::text[])))
);

ALTER TABLE ONLY public.ai_usage_events FORCE ROW LEVEL SECURITY;


--
-- Name: ai_usage_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_usage_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    user_id uuid,
    model_id text NOT NULL,
    task_type text NOT NULL,
    input_tokens integer DEFAULT 0,
    output_tokens integer DEFAULT 0,
    cached_tokens integer DEFAULT 0,
    cost_usd numeric DEFAULT 0,
    latency_ms integer,
    was_cache_hit boolean DEFAULT false,
    was_fallback boolean DEFAULT false,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: announcement_reads; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.announcement_reads (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    announcement_id uuid NOT NULL,
    user_id uuid NOT NULL,
    read_at timestamp without time zone DEFAULT now() NOT NULL,
    organization_id uuid
);

ALTER TABLE ONLY public.announcement_reads FORCE ROW LEVEL SECURITY;


--
-- Name: announcements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.announcements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    title character varying(255) NOT NULL,
    content text NOT NULL,
    is_mandatory boolean DEFAULT false,
    type character varying(50) DEFAULT 'announcement'::character varying NOT NULL,
    media_url text,
    created_by uuid NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.announcements FORCE ROW LEVEL SECURITY;


--
-- Name: appointment_reminder_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.appointment_reminder_log (
    appointment_id uuid NOT NULL,
    kind text DEFAULT 'session'::text NOT NULL,
    sent_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: appointment_status_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.appointment_status_settings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    key character varying(80) NOT NULL,
    label character varying(120) NOT NULL,
    color character varying(20) DEFAULT '#3b82f6'::character varying NOT NULL,
    bg_color character varying(20) DEFAULT '#dbeafe'::character varying NOT NULL,
    border_color character varying(20) DEFAULT '#3b82f6'::character varying NOT NULL,
    is_default boolean DEFAULT false NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    allowed_actions jsonb DEFAULT '[]'::jsonb NOT NULL,
    counts_toward_capacity boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    CONSTRAINT appointment_status_settings_bg_color_format CHECK (((bg_color)::text ~ '^#[0-9A-Fa-f]{6}$'::text)),
    CONSTRAINT appointment_status_settings_border_color_format CHECK (((border_color)::text ~ '^#[0-9A-Fa-f]{6}$'::text)),
    CONSTRAINT appointment_status_settings_color_format CHECK (((color)::text ~ '^#[0-9A-Fa-f]{6}$'::text)),
    CONSTRAINT appointment_status_settings_key_format CHECK (((key)::text ~ '^[a-z0-9_]{2,80}$'::text))
);

ALTER TABLE ONLY public.appointment_status_settings FORCE ROW LEVEL SECURITY;


--
-- Name: appointment_types; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.appointment_types (
    id text DEFAULT md5(((random())::text || (clock_timestamp())::text)) NOT NULL,
    organization_id text NOT NULL,
    name text NOT NULL,
    duration_minutes integer DEFAULT 30 NOT NULL,
    buffer_before_minutes integer DEFAULT 0 NOT NULL,
    buffer_after_minutes integer DEFAULT 0 NOT NULL,
    color text DEFAULT '#195de6'::text NOT NULL,
    max_per_day integer,
    is_active boolean DEFAULT true NOT NULL,
    is_default boolean DEFAULT false NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.appointment_types FORCE ROW LEVEL SECURITY;


--
-- Name: appointment_waitlist; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.appointment_waitlist (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    contact_id uuid,
    patient_id uuid,
    patient_phone character varying(64) NOT NULL,
    patient_name character varying(255),
    target_date date NOT NULL,
    target_slot character varying(10) NOT NULL,
    type character varying(32) DEFAULT 'session'::character varying,
    status character varying(32) DEFAULT 'waiting'::character varying,
    notified_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: appointments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.appointments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    therapist_id uuid NOT NULL,
    organization_id uuid,
    date date NOT NULL,
    start_time time without time zone NOT NULL,
    end_time time without time zone,
    duration_minutes integer DEFAULT 60,
    status character varying(80) DEFAULT 'agendado'::character varying,
    type public.appointment_type DEFAULT 'session'::public.appointment_type,
    is_group boolean DEFAULT false,
    max_participants integer DEFAULT 1,
    current_participants integer DEFAULT 1,
    group_id uuid,
    room_id uuid,
    confirmed_at timestamp without time zone,
    confirmed_via character varying(50),
    reminder_sent_at timestamp without time zone,
    payment_status public.payment_status DEFAULT 'pending'::public.payment_status,
    payment_amount numeric(10,2),
    paid_at timestamp without time zone,
    package_id uuid,
    notes text,
    cancellation_reason text,
    cancelled_at timestamp without time zone,
    cancelled_by uuid,
    rescheduled_from uuid,
    rescheduled_to uuid,
    is_recurring boolean DEFAULT false,
    recurrence_pattern character varying(50),
    recurrence_group_id uuid,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    created_by uuid,
    additional_names text,
    is_unlimited boolean DEFAULT false,
    deleted_at timestamp without time zone,
    billing_status character varying(50) DEFAULT 'pending'::character varying,
    invoice_id uuid,
    checkin_token text,
    checkin_token_expires_at timestamp with time zone,
    checked_in_at timestamp with time zone,
    checked_in_via text,
    contact_id uuid
);

ALTER TABLE ONLY public.appointments FORCE ROW LEVEL SECURITY;


--
-- Name: articles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.articles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    title text NOT NULL,
    authors text DEFAULT ''::text NOT NULL,
    summary text DEFAULT ''::text NOT NULL,
    category text DEFAULT 'Geral'::text NOT NULL,
    tags jsonb DEFAULT '[]'::jsonb NOT NULL,
    external_url text,
    file_url text,
    is_favorite boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.articles FORCE ROW LEVEL SECURITY;


--
-- Name: asset_annotations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.asset_annotations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    asset_id text NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    data jsonb DEFAULT '[]'::jsonb NOT NULL,
    author_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: atestado_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.atestado_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    nome text NOT NULL,
    descricao text,
    conteudo text NOT NULL,
    variaveis_disponiveis jsonb DEFAULT '[]'::jsonb NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.atestado_templates FORCE ROW LEVEL SECURITY;


--
-- Name: audio_transcription_budgets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audio_transcription_budgets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    professional_user_id text,
    monthly_limit_minutes integer DEFAULT 0 NOT NULL,
    warn_at_percent integer DEFAULT 80 NOT NULL,
    hard_stop boolean DEFAULT true NOT NULL,
    effective_from date DEFAULT CURRENT_DATE NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT audio_transcription_budgets_limit_check CHECK ((monthly_limit_minutes >= 0)),
    CONSTRAINT audio_transcription_budgets_warn_check CHECK (((warn_at_percent >= 1) AND (warn_at_percent <= 100)))
);


--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    user_id text,
    action text NOT NULL,
    entity_type text,
    entity_id text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    changes jsonb DEFAULT '{}'::jsonb NOT NULL,
    ip_address text,
    user_agent text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.audit_logs FORCE ROW LEVEL SECURITY;


--
-- Name: autocomplete_catalog; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.autocomplete_catalog (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    type character varying(50) NOT NULL,
    name character varying(255) NOT NULL,
    is_approved boolean DEFAULT true NOT NULL,
    organization_id uuid,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: automation_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.automation_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    automation_id text,
    automation_name text,
    event_type text DEFAULT 'execution'::text NOT NULL,
    status text DEFAULT 'queued'::text NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    duration_ms integer,
    error text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.automation_logs FORCE ROW LEVEL SECURITY;


--
-- Name: automations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.automations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    org_id uuid NOT NULL,
    name text NOT NULL,
    description text,
    trigger_event text,
    enabled boolean DEFAULT false NOT NULL,
    definition jsonb NOT NULL,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: backup_appointments_therapist_20260730; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.backup_appointments_therapist_20260730 (
    appointment_id uuid,
    therapist_id_antigo uuid,
    backup_em timestamp with time zone
);


--
-- Name: backup_sessions_therapist_20260730; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.backup_sessions_therapist_20260730 (
    session_id uuid,
    therapist_id_antigo uuid,
    backup_em timestamp with time zone
);


--
-- Name: biomechanics_annotations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.biomechanics_annotations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    assessment_id uuid NOT NULL,
    media_id uuid,
    frame_index integer,
    time_ms integer,
    tool character varying(50) NOT NULL,
    geometry jsonb DEFAULT '{}'::jsonb,
    label text,
    created_by uuid,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: TABLE biomechanics_annotations; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.biomechanics_annotations IS 'Manual and assisted clinical annotations saved from the biomechanics workbench.';


--
-- Name: biomechanics_assessments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.biomechanics_assessments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    organization_id uuid,
    professional_id uuid,
    type public.biomechanics_assessment_type NOT NULL,
    status character varying(50) DEFAULT 'completed'::character varying,
    media_url text NOT NULL,
    thumbnail_url text,
    analysis_data jsonb,
    observations text,
    conclusions text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    symmetry_score numeric,
    trajectory_data jsonb DEFAULT '[]'::jsonb,
    ai_validation_status text DEFAULT 'pending'::text,
    protocol_id uuid,
    primary_media_id uuid,
    job_id uuid,
    quality_score numeric(5,2),
    capture_context jsonb DEFAULT '{}'::jsonb,
    algorithm_version character varying(50),
    validated_by uuid,
    validated_at timestamp without time zone,
    report_hash character varying(128),
    signed_at timestamp without time zone,
    signature_metadata jsonb DEFAULT '{}'::jsonb,
    pose_provenance public.biomechanics_metric_provenance,
    amends_assessment_id uuid,
    superseded_by_assessment_id uuid,
    locked_at timestamp with time zone,
    CONSTRAINT chk_bio_assessment_status CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'uploaded'::character varying, 'awaiting_landmarks'::character varying, 'queued'::character varying, 'processing'::character varying, 'needs_review'::character varying, 'validated'::character varying, 'signed'::character varying, 'failed'::character varying, 'amended'::character varying, 'superseded'::character varying, 'completed'::character varying])::text[])))
);


--
-- Name: COLUMN biomechanics_assessments.trajectory_data; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.biomechanics_assessments.trajectory_data IS 'Store articular coordinates frame-by-frame for motion curve generation.';


--
-- Name: biomechanics_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.biomechanics_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    assessment_id uuid NOT NULL,
    media_id uuid,
    event_type character varying(80) NOT NULL,
    time_ms integer NOT NULL,
    frame_index integer,
    confidence numeric(5,2),
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    provenance public.biomechanics_metric_provenance DEFAULT 'synthetic_demo'::public.biomechanics_metric_provenance NOT NULL,
    job_id uuid,
    superseded_at timestamp with time zone
);


--
-- Name: biomechanics_frames; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.biomechanics_frames (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    assessment_id uuid NOT NULL,
    media_id uuid,
    frame_index integer NOT NULL,
    time_ms integer NOT NULL,
    thumbnail_key text,
    landmarks jsonb DEFAULT '[]'::jsonb,
    confidence numeric(5,2),
    events jsonb DEFAULT '[]'::jsonb,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    provenance public.biomechanics_metric_provenance DEFAULT 'synthetic_demo'::public.biomechanics_metric_provenance NOT NULL,
    attempt integer,
    view character varying(50)
);


--
-- Name: biomechanics_jobs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.biomechanics_jobs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    assessment_id uuid NOT NULL,
    media_id uuid,
    status character varying(50) DEFAULT 'queued'::character varying NOT NULL,
    stage character varying(80) DEFAULT 'ingest'::character varying NOT NULL,
    progress integer DEFAULT 0 NOT NULL,
    error_code character varying(80),
    error_message text,
    model_provider character varying(80) DEFAULT 'fisioflow'::character varying,
    model_name character varying(120) DEFAULT 'deterministic-v1'::character varying,
    model_version character varying(50) DEFAULT '1.0.0'::character varying,
    algorithm_version character varying(50) DEFAULT 'bio-pipeline-1.0.0'::character varying,
    started_at timestamp without time zone,
    completed_at timestamp without time zone,
    created_by uuid,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    phase character varying(20) DEFAULT 'device'::character varying NOT NULL,
    input_digest character varying(64),
    supersedes_job_id uuid
);


--
-- Name: TABLE biomechanics_jobs; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.biomechanics_jobs IS 'Durable processing jobs for biomechanics media analysis.';


--
-- Name: biomechanics_media; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.biomechanics_media (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    assessment_id uuid NOT NULL,
    r2_key text,
    stream_uid character varying(160),
    media_type character varying(40) DEFAULT 'video'::character varying NOT NULL,
    view character varying(50) DEFAULT 'sagittal'::character varying NOT NULL,
    duration_ms integer,
    fps numeric(8,2),
    width integer,
    height integer,
    content_type character varying(120),
    size_bytes integer,
    quality_score numeric(5,2),
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    landmarks_r2_key text,
    landmarks_schema character varying(32),
    landmarks_sha256 character varying(64),
    landmarks_bytes integer,
    frame_count integer,
    attempt integer DEFAULT 1,
    pose_engine character varying(80),
    coordinate_space jsonb DEFAULT '{}'::jsonb
);


--
-- Name: biomechanics_metrics; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.biomechanics_metrics (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    assessment_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    metric_key character varying(100) NOT NULL,
    metric_value numeric(10,2) NOT NULL,
    unit character varying(20),
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    side character varying(20),
    phase character varying(50),
    view character varying(50),
    confidence numeric(5,2),
    source character varying(50) DEFAULT 'algorithm'::character varying,
    normal_range jsonb DEFAULT '{}'::jsonb,
    severity character varying(30),
    algorithm_version character varying(50),
    provenance public.biomechanics_metric_provenance DEFAULT 'synthetic_demo'::public.biomechanics_metric_provenance NOT NULL,
    pose_engine character varying(80),
    job_id uuid,
    media_id uuid,
    attempt integer,
    sample_count integer,
    superseded_by uuid,
    superseded_at timestamp with time zone,
    acknowledged_by uuid,
    acknowledged_at timestamp with time zone,
    computed_at timestamp with time zone DEFAULT now()
);


--
-- Name: biomechanics_protocols; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.biomechanics_protocols (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    slug character varying(120) NOT NULL,
    name character varying(180) NOT NULL,
    category character varying(80) NOT NULL,
    description text,
    assessment_type public.biomechanics_assessment_type DEFAULT 'functional_movement'::public.biomechanics_assessment_type NOT NULL,
    capture_requirements jsonb DEFAULT '{}'::jsonb,
    metric_definitions jsonb DEFAULT '[]'::jsonb,
    quality_rules jsonb DEFAULT '{}'::jsonb,
    progression_gates jsonb DEFAULT '[]'::jsonb,
    red_flags jsonb DEFAULT '[]'::jsonb,
    evidence_refs jsonb DEFAULT '[]'::jsonb,
    is_system boolean DEFAULT false NOT NULL,
    version character varying(30) DEFAULT '1.0.0'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: biomechanics_review_actions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.biomechanics_review_actions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    assessment_id uuid NOT NULL,
    action character varying(80) NOT NULL,
    from_status character varying(50),
    to_status character varying(50),
    notes text,
    created_by uuid,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: blocked_slots; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.blocked_slots (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    therapist_id uuid,
    room_id uuid,
    organization_id uuid,
    date date NOT NULL,
    start_time time without time zone NOT NULL,
    end_time time without time zone NOT NULL,
    reason character varying(200),
    is_all_day boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.blocked_slots FORCE ROW LEVEL SECURITY;


--
-- Name: blocked_times; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.blocked_times (
    id text DEFAULT md5(((random())::text || (clock_timestamp())::text)) NOT NULL,
    organization_id text NOT NULL,
    therapist_id text,
    title text DEFAULT 'Bloqueio'::text NOT NULL,
    reason text,
    start_date date DEFAULT CURRENT_DATE NOT NULL,
    end_date date DEFAULT CURRENT_DATE NOT NULL,
    start_time time without time zone,
    end_time time without time zone,
    is_all_day boolean DEFAULT true NOT NULL,
    is_recurring boolean DEFAULT false NOT NULL,
    recurring_days jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.blocked_times FORCE ROW LEVEL SECURITY;


--
-- Name: board_automations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.board_automations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    board_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    name text NOT NULL,
    description text,
    is_active boolean DEFAULT true NOT NULL,
    trigger jsonb NOT NULL,
    conditions jsonb DEFAULT '[]'::jsonb NOT NULL,
    actions jsonb DEFAULT '[]'::jsonb NOT NULL,
    execution_count integer DEFAULT 0 NOT NULL,
    last_executed_at timestamp with time zone,
    created_by text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: board_checklist_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.board_checklist_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    board_id uuid,
    organization_id uuid NOT NULL,
    name text NOT NULL,
    description text,
    items jsonb DEFAULT '[]'::jsonb NOT NULL,
    category text,
    usage_count integer DEFAULT 0 NOT NULL,
    created_by text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: board_columns; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.board_columns (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    board_id uuid NOT NULL,
    name text NOT NULL,
    color character varying(7) DEFAULT '#E2E8F0'::character varying,
    wip_limit integer,
    order_index integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: board_labels; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.board_labels (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    board_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    name text NOT NULL,
    color character varying(7) DEFAULT '#94A3B8'::character varying NOT NULL,
    description text,
    is_active boolean DEFAULT true NOT NULL,
    order_index integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: boards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.boards (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    description text,
    organization_id uuid,
    background_color character varying(7) DEFAULT '#0079BF'::character varying,
    background_image text,
    icon text DEFAULT '📋'::text,
    is_starred boolean DEFAULT false NOT NULL,
    is_archived boolean DEFAULT false NOT NULL,
    created_by text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    order_version integer DEFAULT 1 NOT NULL,
    CONSTRAINT boards_order_version_positive CHECK ((order_version > 0))
);

ALTER TABLE ONLY public.boards FORCE ROW LEVEL SECURITY;


--
-- Name: business_hours; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.business_hours (
    id text DEFAULT md5(((random())::text || (clock_timestamp())::text)) NOT NULL,
    organization_id text NOT NULL,
    day_of_week integer NOT NULL,
    start_time time without time zone,
    end_time time without time zone,
    is_closed boolean DEFAULT false,
    open_time time without time zone,
    close_time time without time zone,
    is_open boolean DEFAULT true,
    break_start time without time zone,
    break_end time without time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT business_hours_day_of_week_check CHECK (((day_of_week >= 0) AND (day_of_week <= 6)))
);

ALTER TABLE ONLY public.business_hours FORCE ROW LEVEL SECURITY;


--
-- Name: business_metrics; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.business_metrics (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    metric_date date NOT NULL,
    total_revenue numeric(12,2) DEFAULT '0'::numeric,
    cac_estimated numeric(12,2),
    ltv_estimated numeric(12,2),
    payback_months numeric(5,2),
    new_patients_count integer DEFAULT 0,
    churn_rate numeric(5,2),
    active_patients integer DEFAULT 0,
    ai_insights text,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: cancellation_rules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cancellation_rules (
    id text DEFAULT md5(((random())::text || (clock_timestamp())::text)) NOT NULL,
    organization_id text NOT NULL,
    min_hours_notice integer DEFAULT 24,
    allow_reschedule boolean DEFAULT true,
    cancellation_fee numeric(10,2) DEFAULT 0,
    min_hours_before integer DEFAULT 24,
    allow_patient_cancellation boolean DEFAULT true,
    max_cancellations_month integer DEFAULT 3,
    charge_late_cancellation boolean DEFAULT false,
    late_cancellation_fee numeric(10,2) DEFAULT 0,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.cancellation_rules FORCE ROW LEVEL SECURITY;


--
-- Name: card_patient_mappings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.card_patient_mappings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    card_digits text NOT NULL,
    patient_id uuid,
    patient_name text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: centros_custo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.centros_custo (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    nome text NOT NULL,
    descricao text,
    codigo text,
    ativo boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.centros_custo FORCE ROW LEVEL SECURITY;


--
-- Name: checklist_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.checklist_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    evento_id uuid NOT NULL,
    titulo text NOT NULL,
    tipo text DEFAULT 'levar'::text NOT NULL,
    quantidade integer DEFAULT 1 NOT NULL,
    custo_unitario numeric(10,2) DEFAULT 0 NOT NULL,
    status text DEFAULT 'ABERTO'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.checklist_items FORCE ROW LEVEL SECURITY;


--
-- Name: clinic_inventory; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinic_inventory (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    item_name text NOT NULL,
    category text,
    current_quantity integer DEFAULT 0 NOT NULL,
    minimum_quantity integer DEFAULT 0 NOT NULL,
    unit text DEFAULT 'unidade'::text NOT NULL,
    cost_per_unit numeric(12,2),
    supplier text,
    last_restock_date timestamp with time zone,
    expiration_date timestamp with time zone,
    location text,
    is_active boolean DEFAULT true NOT NULL,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.clinic_inventory FORCE ROW LEVEL SECURITY;


--
-- Name: clinic_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinic_profiles (
    organization_id uuid NOT NULL,
    name text DEFAULT 'Activity Fisioterapia'::text NOT NULL,
    physio_name text DEFAULT 'Dr. Fisioterapeuta'::text NOT NULL,
    crefito text DEFAULT ''::text NOT NULL,
    logo_uri text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.clinic_profiles FORCE ROW LEVEL SECURITY;


--
-- Name: clinical_access_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinical_access_logs (
    id bigint NOT NULL,
    organization_id uuid NOT NULL,
    user_id uuid NOT NULL,
    patient_id uuid,
    session_id uuid,
    resource character varying(64) NOT NULL,
    action character varying(16) NOT NULL,
    source character varying(16) DEFAULT 'neon'::character varying NOT NULL,
    request_ip inet,
    user_agent text,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT clinical_access_logs_action_check CHECK (((action)::text = ANY ((ARRAY['read'::character varying, 'create'::character varying, 'update'::character varying, 'delete'::character varying, 'export'::character varying])::text[]))),
    CONSTRAINT clinical_access_logs_source_check CHECK (((source)::text = ANY ((ARRAY['neon'::character varying, 'r2_archive'::character varying])::text[])))
);


--
-- Name: TABLE clinical_access_logs; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.clinical_access_logs IS 'LGPD G2 — log de acesso a recursos clinicos. Retencao 2 anos. Parecer DPO 2026-05-19.';


--
-- Name: clinical_access_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.clinical_access_logs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: clinical_access_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.clinical_access_logs_id_seq OWNED BY public.clinical_access_logs.id;


--
-- Name: clinical_alerts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinical_alerts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    type character varying(64) NOT NULL,
    severity character varying(16) NOT NULL,
    message text NOT NULL,
    data jsonb DEFAULT '{}'::jsonb,
    status character varying(16) DEFAULT 'pending'::character varying NOT NULL,
    resolved_at timestamp with time zone,
    resolved_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT clinical_alerts_severity_check CHECK (((severity)::text = ANY ((ARRAY['low'::character varying, 'medium'::character varying, 'high'::character varying, 'critical'::character varying])::text[]))),
    CONSTRAINT clinical_alerts_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'acknowledged'::character varying, 'resolved'::character varying, 'dismissed'::character varying])::text[])))
);


--
-- Name: TABLE clinical_alerts; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.clinical_alerts IS 'S9 - alertas RTM gerados por RTMAlertsService';


--
-- Name: clinical_benchmarks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinical_benchmarks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    benchmark_name text NOT NULL,
    benchmark_category text NOT NULL,
    pathology text,
    population_segment text,
    median_value numeric(10,2) DEFAULT 0 NOT NULL,
    mean_value numeric(10,2) DEFAULT 0 NOT NULL,
    percentile_25 numeric(10,2) DEFAULT 0 NOT NULL,
    percentile_75 numeric(10,2) DEFAULT 0 NOT NULL,
    standard_deviation numeric(10,2),
    sample_size integer DEFAULT 0 NOT NULL,
    data_source text DEFAULT 'manual'::text NOT NULL,
    reference text,
    last_updated timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: clinical_embeddings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinical_embeddings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    evolution_id uuid NOT NULL,
    embedding public.vector(1024),
    content_summary text,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: clinical_extractions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinical_extractions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    source_table text NOT NULL,
    source_id uuid NOT NULL,
    category text NOT NULL,
    code text NOT NULL,
    value_numeric numeric,
    value_unit text,
    source_text text NOT NULL,
    source_start integer,
    source_end integer,
    method text DEFAULT 'parser'::text NOT NULL,
    lexicon_version text,
    model text,
    confidence numeric(4,3),
    reviewed_by uuid,
    reviewed_at timestamp with time zone,
    rejected boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT clinical_extractions_ai_needs_confidence CHECK (((method <> 'ai'::text) OR (confidence IS NOT NULL))),
    CONSTRAINT clinical_extractions_category_chk CHECK ((category = ANY (ARRAY['conduta'::text, 'regiao'::text, 'equipamento'::text, 'posicao'::text, 'exercicio'::text, 'plano'::text, 'dosagem'::text, 'carga'::text, 'eva'::text, 'linha_base'::text, 'alta'::text, 'hipotese_diagnostica'::text, 'anamnese'::text, 'antecedente'::text, 'exame_fisico'::text, 'plano_terapeutico'::text]))),
    CONSTRAINT clinical_extractions_method_chk CHECK ((method = ANY (ARRAY['parser'::text, 'ai'::text]))),
    CONSTRAINT clinical_extractions_parser_needs_version CHECK (((method <> 'parser'::text) OR (lexicon_version IS NOT NULL)))
);


--
-- Name: clinical_reasoning_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinical_reasoning_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    evolution_id uuid,
    rationale text NOT NULL,
    suggested_diagnosis text,
    evidence_references jsonb,
    confidence_score numeric(5,2),
    therapist_feedback text,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: clinical_resource_suggestions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinical_resource_suggestions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    user_id uuid,
    query text NOT NULL,
    suggested_type text NOT NULL,
    suggested_title text NOT NULL,
    external_source text,
    status text DEFAULT 'pending'::text NOT NULL,
    metadata jsonb,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: clinical_scribe_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinical_scribe_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    therapist_id uuid NOT NULL,
    section character varying(1) NOT NULL,
    raw_text text,
    formatted_text text,
    tokens_used integer DEFAULT 0,
    consent_timestamp timestamp with time zone DEFAULT now() NOT NULL,
    consent_source character varying(50) DEFAULT 'verbal_confirmed_by_therapist'::character varying,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    capture_mode integer DEFAULT 100 NOT NULL,
    capture_reason character varying(40) DEFAULT 'soap_section'::character varying NOT NULL,
    captured_seconds integer DEFAULT 0 NOT NULL,
    session_coverage_percent integer DEFAULT 100 NOT NULL,
    audio_policy_version character varying(20) DEFAULT '2026-06-11'::character varying NOT NULL,
    capture_metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT clinical_scribe_logs_capture_mode_check CHECK ((capture_mode = ANY (ARRAY[0, 30, 50, 100]))),
    CONSTRAINT clinical_scribe_logs_session_coverage_check CHECK ((session_coverage_percent = ANY (ARRAY[0, 30, 50, 100])))
);

ALTER TABLE ONLY public.clinical_scribe_logs FORCE ROW LEVEL SECURITY;


--
-- Name: clinical_test_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinical_test_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    name text NOT NULL,
    description text,
    category text,
    instructions text,
    interpretation text,
    reference_url text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    joint text,
    image_url text,
    execution text,
    positive_sign text,
    target_joint text,
    name_en text,
    purpose text,
    reference text,
    sensitivity_specificity text,
    tags text[] DEFAULT '{}'::text[],
    type text DEFAULT 'special_test'::text,
    fields_definition jsonb DEFAULT '[]'::jsonb,
    regularity_sessions integer,
    layout_type text,
    media_urls text[] DEFAULT '{}'::text[],
    is_custom boolean DEFAULT false,
    created_by text,
    initial_position_image_url text,
    final_position_image_url text,
    aliases_pt text[] DEFAULT '{}'::text[],
    aliases_en text[] DEFAULT '{}'::text[],
    dictionary_id text,
    deleted_at timestamp without time zone,
    wiki_page_id uuid
);

ALTER TABLE ONLY public.clinical_test_templates FORCE ROW LEVEL SECURITY;


--
-- Name: commission_payouts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.commission_payouts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    therapist_id text NOT NULL,
    period_start date NOT NULL,
    period_end date NOT NULL,
    total_sessions integer DEFAULT 0,
    total_revenue numeric(10,2) DEFAULT 0,
    commission_rate numeric(5,2) NOT NULL,
    commission_amount numeric(10,2) NOT NULL,
    status text DEFAULT 'pendente'::text NOT NULL,
    paid_at timestamp with time zone,
    notes text,
    created_at timestamp with time zone DEFAULT now()
);

ALTER TABLE ONLY public.commission_payouts FORCE ROW LEVEL SECURITY;


--
-- Name: communication_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.communication_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid,
    appointment_id uuid,
    type text NOT NULL,
    recipient text NOT NULL,
    subject text,
    body text NOT NULL,
    status text DEFAULT 'pendente'::text NOT NULL,
    sent_at timestamp with time zone,
    delivered_at timestamp with time zone,
    read_at timestamp with time zone,
    error_message text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.communication_logs FORCE ROW LEVEL SECURITY;


--
-- Name: conduct_library; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.conduct_library (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    created_by text,
    title text NOT NULL,
    description text,
    conduct_text text NOT NULL,
    category text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.conduct_library FORCE ROW LEVEL SECURITY;


--
-- Name: contact_activities; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contact_activities (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    contact_id uuid NOT NULL,
    tipo text NOT NULL,
    titulo text,
    descricao text,
    ref_lead_id uuid,
    ref_patient_id uuid,
    ref_appointment_id uuid,
    ref_session_id uuid,
    ref_campaign_id uuid,
    ref_automation_id uuid,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: contact_scores; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contact_scores (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    contact_id uuid NOT NULL,
    score integer NOT NULL,
    temperature text NOT NULL,
    features jsonb DEFAULT '{}'::jsonb NOT NULL,
    model text DEFAULT 'rules-v1'::text NOT NULL,
    model_version text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT contact_scores_score_check CHECK (((score >= 0) AND (score <= 100))),
    CONSTRAINT contact_scores_temperature_check CHECK ((temperature = ANY (ARRAY['cold'::text, 'warm'::text, 'hot'::text])))
);


--
-- Name: contacts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contacts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    nome text NOT NULL,
    telefone text,
    email text,
    cpf character varying(14),
    lifecycle_stage public.contact_lifecycle_stage DEFAULT 'lead'::public.contact_lifecycle_stage NOT NULL,
    score integer DEFAULT 0 NOT NULL,
    score_temperature text,
    scored_at timestamp with time zone,
    owner_id text,
    origem_first_touch text,
    origem_last_touch text,
    source_campaign_id uuid,
    source_referral_code text,
    primary_lead_id uuid,
    primary_patient_id uuid,
    tags text[] DEFAULT ARRAY[]::text[] NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    CONSTRAINT contacts_score_check CHECK (((score >= 0) AND (score <= 100))),
    CONSTRAINT contacts_score_temperature_check CHECK ((score_temperature = ANY (ARRAY['cold'::text, 'warm'::text, 'hot'::text])))
);


--
-- Name: contas_financeiras; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contas_financeiras (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    tipo text NOT NULL,
    valor numeric(12,2) NOT NULL,
    status text DEFAULT 'pendente'::text NOT NULL,
    descricao text,
    data_vencimento date,
    pago_em date,
    patient_id uuid,
    appointment_id uuid,
    categoria text,
    forma_pagamento text,
    observacoes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.contas_financeiras FORCE ROW LEVEL SECURITY;


--
-- Name: content_calendar; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.content_calendar (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    title text DEFAULT ''::text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    type text DEFAULT 'post'::text NOT NULL,
    status text DEFAULT 'idea'::text NOT NULL,
    date date,
    hashtags text,
    image_url text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.content_calendar FORCE ROW LEVEL SECURITY;


--
-- Name: contratados; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contratados (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    nome text NOT NULL,
    contato text,
    cpf_cnpj text,
    especialidade text,
    observacoes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.contratados FORCE ROW LEVEL SECURITY;


--
-- Name: contrato_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contrato_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    nome text NOT NULL,
    descricao text,
    tipo text DEFAULT 'outro'::text NOT NULL,
    conteudo text NOT NULL,
    variaveis_disponiveis jsonb DEFAULT '[]'::jsonb NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.contrato_templates FORCE ROW LEVEL SECURITY;


--
-- Name: convenio_reports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.convenio_reports (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid,
    convenio_id uuid,
    data_emissao timestamp with time zone DEFAULT now() NOT NULL,
    payload jsonb NOT NULL,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.convenio_reports FORCE ROW LEVEL SECURITY;


--
-- Name: convenios; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.convenios (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    nome text NOT NULL,
    cnpj text,
    telefone text,
    email text,
    contato_responsavel text,
    valor_repasse numeric(12,2),
    prazo_pagamento_dias integer,
    observacoes text,
    ativo boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.convenios FORCE ROW LEVEL SECURITY;


--
-- Name: cost_centers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cost_centers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    name character varying(255) NOT NULL,
    description text,
    code character varying(50),
    is_active boolean DEFAULT true,
    deleted_at timestamp without time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: crm_automation_executions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.crm_automation_executions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    rule_id uuid NOT NULL,
    contact_id uuid,
    status text DEFAULT 'pending'::text NOT NULL,
    action_index integer DEFAULT 0 NOT NULL,
    scheduled_for timestamp with time zone DEFAULT now() NOT NULL,
    started_at timestamp with time zone,
    completed_at timestamp with time zone,
    error text,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: crm_automation_rules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.crm_automation_rules (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    nome text NOT NULL,
    descricao text,
    ativo boolean DEFAULT true NOT NULL,
    gatilho_tipo text NOT NULL,
    gatilho_config jsonb DEFAULT '{}'::jsonb NOT NULL,
    condicoes jsonb DEFAULT '[]'::jsonb NOT NULL,
    acoes jsonb DEFAULT '[]'::jsonb NOT NULL,
    prioridade integer DEFAULT 100 NOT NULL,
    cooldown_minutes integer DEFAULT 0 NOT NULL,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: crm_campanha_envios; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.crm_campanha_envios (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    campanha_id uuid NOT NULL,
    patient_id uuid,
    canal text,
    status text DEFAULT 'enviado'::text,
    enviado_em timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    contact_id uuid,
    meta_message_id text,
    phone text,
    delivered_at timestamp with time zone,
    read_at timestamp with time zone,
    error text
);


--
-- Name: crm_campanhas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.crm_campanhas (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    created_by text,
    nome text NOT NULL,
    tipo text NOT NULL,
    conteudo text,
    status text DEFAULT 'concluida'::text,
    total_destinatarios integer DEFAULT 0,
    total_enviados integer DEFAULT 0,
    agendada_em timestamp with time zone,
    concluida_em timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    template_key text
);

ALTER TABLE ONLY public.crm_campanhas FORCE ROW LEVEL SECURITY;


--
-- Name: crm_tarefas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.crm_tarefas (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    titulo text NOT NULL,
    descricao text,
    status text DEFAULT 'pendente'::text NOT NULL,
    responsavel_id text,
    lead_id uuid,
    due_date timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.crm_tarefas FORCE ROW LEVEL SECURITY;


--
-- Name: daily_quests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.daily_quests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    date date DEFAULT now(),
    quests_data jsonb DEFAULT '[]'::jsonb NOT NULL,
    completed_count integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    organization_id uuid
);

ALTER TABLE ONLY public.daily_quests FORCE ROW LEVEL SECURITY;


--
-- Name: digital_twin_snapshots; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.digital_twin_snapshots (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    org_id uuid,
    snapshot jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: discharge_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.discharge_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    session_id uuid,
    discharged_at date DEFAULT CURRENT_DATE NOT NULL,
    reason text NOT NULL,
    scope text,
    baseline_summary text,
    final_summary text,
    pain_initial smallint,
    pain_final smallint,
    maintenance_plan text,
    return_criteria text,
    review_date date,
    origin text DEFAULT 'profissional'::text NOT NULL,
    confirmed_by uuid,
    notes text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT discharge_events_origin_chk CHECK ((origin = ANY (ARRAY['profissional'::text, 'texto'::text, 'retroativo'::text]))),
    CONSTRAINT discharge_events_pain_range CHECK ((((pain_initial IS NULL) OR ((pain_initial >= 0) AND (pain_initial <= 10))) AND ((pain_final IS NULL) OR ((pain_final >= 0) AND (pain_final <= 10))))),
    CONSTRAINT discharge_events_reason_chk CHECK ((reason = ANY (ARRAY['alta_objetivo_atingido'::text, 'alta_maximo_funcional'::text, 'alta_transicao_autonomia'::text, 'alta_medica'::text, 'encaminhado'::text, 'interrompido_paciente'::text])))
);


--
-- Name: doctors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.doctors (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    name text NOT NULL,
    specialty text,
    crm text,
    crm_state text,
    phone text,
    email text,
    clinic_name text,
    clinic_address text,
    clinic_phone text,
    notes text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by text,
    gender text
);


--
-- Name: document_signatures; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_signatures (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    document_id text NOT NULL,
    document_type text NOT NULL,
    document_title text NOT NULL,
    signer_name text NOT NULL,
    signer_id text,
    signature_image text NOT NULL,
    signature_hash text NOT NULL,
    ip_address text,
    user_agent text,
    signed_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    signing_token text,
    signing_token_expires_at timestamp with time zone
);


--
-- Name: empresas_parceiras; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.empresas_parceiras (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    nome text NOT NULL,
    contato text,
    email text,
    telefone text,
    contrapartidas text,
    observacoes text,
    ativo boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.empresas_parceiras FORCE ROW LEVEL SECURITY;


--
-- Name: evaluation_form_fields; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evaluation_form_fields (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    form_id uuid NOT NULL,
    tipo_campo text NOT NULL,
    label text NOT NULL,
    placeholder text,
    opcoes jsonb,
    ordem integer DEFAULT 0 NOT NULL,
    obrigatorio boolean DEFAULT false NOT NULL,
    grupo text,
    descricao text,
    minimo numeric,
    maximo numeric,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: evaluation_forms; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evaluation_forms (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    created_by text,
    nome text NOT NULL,
    descricao text,
    referencias text,
    tipo text DEFAULT 'anamnese'::text NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    is_favorite boolean DEFAULT false NOT NULL,
    usage_count integer DEFAULT 0 NOT NULL,
    last_used_at timestamp with time zone,
    cover_image text,
    estimated_time integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.evaluation_forms FORCE ROW LEVEL SECURITY;


--
-- Name: evaluation_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evaluation_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title character varying(200) NOT NULL,
    description text,
    category character varying(100),
    content jsonb,
    is_global boolean DEFAULT false,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    aliases_pt text[],
    aliases_en text[],
    dictionary_id text,
    organization_id uuid
);

ALTER TABLE ONLY public.evaluation_templates FORCE ROW LEVEL SECURITY;


--
-- Name: evento_contratados; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evento_contratados (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    evento_id uuid NOT NULL,
    contratado_id uuid NOT NULL,
    funcao text,
    valor_acordado numeric(10,2) DEFAULT 0 NOT NULL,
    horario_inicio text,
    horario_fim text,
    status_pagamento text DEFAULT 'PENDENTE'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.evento_contratados FORCE ROW LEVEL SECURITY;


--
-- Name: evento_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evento_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    nome text NOT NULL,
    descricao text,
    categoria text,
    gratuito boolean DEFAULT false NOT NULL,
    valor_padrao_prestador numeric(12,2),
    checklist_padrao jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.evento_templates FORCE ROW LEVEL SECURITY;


--
-- Name: eventos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.eventos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    nome text NOT NULL,
    descricao text,
    categoria text,
    local text,
    data_inicio date,
    data_fim date,
    hora_inicio text,
    hora_fim text,
    gratuito boolean DEFAULT false NOT NULL,
    link_whatsapp text,
    valor_padrao_prestador numeric(10,2),
    status text DEFAULT 'ativo'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    participantes_previstos integer DEFAULT 0,
    minimo_colaboradores integer DEFAULT 0
);

ALTER TABLE ONLY public.eventos FORCE ROW LEVEL SECURITY;


--
-- Name: evidence_articles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evidence_articles (
    pmid text NOT NULL,
    doi text,
    source text DEFAULT 'pubmed'::text NOT NULL,
    title text NOT NULL,
    abstract text,
    authors jsonb DEFAULT '[]'::jsonb NOT NULL,
    journal text,
    pub_date text,
    mesh jsonb DEFAULT '[]'::jsonb NOT NULL,
    pmc_id text,
    oa_status text DEFAULT 'unknown'::text NOT NULL,
    study_type text,
    raw jsonb,
    embedding public.vector(1024),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: evidence_collection_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evidence_collection_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    collection_id uuid NOT NULL,
    article_id uuid NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    note text,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT evidence_collection_items_note_check CHECK (((note IS NULL) OR (char_length(note) <= 2000))),
    CONSTRAINT evidence_collection_items_position_check CHECK (("position" >= 0))
);


--
-- Name: evidence_collections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evidence_collections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    owner_id text NOT NULL,
    name text NOT NULL,
    description text,
    scope text DEFAULT 'personal'::text NOT NULL,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT evidence_collections_description_check CHECK (((description IS NULL) OR (char_length(description) <= 1000))),
    CONSTRAINT evidence_collections_name_check CHECK (((char_length(name) >= 1) AND (char_length(name) <= 120))),
    CONSTRAINT evidence_collections_scope_check CHECK ((scope = ANY (ARRAY['personal'::text, 'organization'::text])))
);


--
-- Name: evidence_comparison_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evidence_comparison_items (
    organization_id uuid NOT NULL,
    comparison_id uuid NOT NULL,
    article_id uuid NOT NULL,
    "position" smallint NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT evidence_comparison_items_position_check CHECK ((("position" >= 0) AND ("position" <= 2)))
);


--
-- Name: evidence_comparisons; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evidence_comparisons (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    created_by text NOT NULL,
    title text NOT NULL,
    snapshot_version integer DEFAULT 1 NOT NULL,
    snapshot jsonb DEFAULT '{}'::jsonb NOT NULL,
    model text,
    prompt_version text,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT evidence_comparisons_title_check CHECK (((char_length(title) >= 1) AND (char_length(title) <= 160)))
);


--
-- Name: evidence_links; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evidence_links (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    org_id uuid NOT NULL,
    article_pmid text NOT NULL,
    target_type text NOT NULL,
    target_id text NOT NULL,
    evidence_level text,
    note text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT evidence_links_target_type_check CHECK ((target_type = ANY (ARRAY['exercise'::text, 'protocol'::text, 'wiki'::text, 'patient'::text, 'assessment'::text])))
);


--
-- Name: evidence_resources; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evidence_resources (
    article_id uuid DEFAULT gen_random_uuid() NOT NULL,
    pmid text,
    doi text,
    sha256 text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT evidence_resources_doi_normalized CHECK (((doi IS NULL) OR ((doi = lower(btrim(doi))) AND (doi ~ '^10\.[0-9]{4,9}/\S+$'::text)))),
    CONSTRAINT evidence_resources_identifier_required CHECK (((pmid IS NOT NULL) OR (doi IS NOT NULL) OR (sha256 IS NOT NULL))),
    CONSTRAINT evidence_resources_pmid_format CHECK (((pmid IS NULL) OR (pmid ~ '^[0-9]+$'::text))),
    CONSTRAINT evidence_resources_sha256_format CHECK (((sha256 IS NULL) OR (sha256 ~ '^[0-9a-f]{64}$'::text)))
);


--
-- Name: evidence_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evidence_reviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    article_id uuid NOT NULL,
    reviewer_id text NOT NULL,
    status text NOT NULL,
    valid_until date,
    note text,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT evidence_reviews_note_check CHECK (((note IS NULL) OR (char_length(note) <= 4000))),
    CONSTRAINT evidence_reviews_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'in_review'::text, 'verified'::text, 'rejected'::text, 'archived'::text])))
);


--
-- Name: evolution_measurements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evolution_measurements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    soap_record_id uuid,
    measurement_type text NOT NULL,
    measurement_name text NOT NULL,
    value numeric,
    unit text,
    notes text,
    custom_data jsonb,
    measured_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE ONLY public.evolution_measurements FORCE ROW LEVEL SECURITY;


--
-- Name: evolution_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evolution_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    nome text DEFAULT ''::text NOT NULL,
    name text,
    tipo text DEFAULT 'fisioterapia'::text NOT NULL,
    descricao text,
    description text,
    conteudo text DEFAULT ''::text NOT NULL,
    content text,
    campos_padrao jsonb DEFAULT '[]'::jsonb NOT NULL,
    blocks jsonb DEFAULT '[]'::jsonb NOT NULL,
    tags text[] DEFAULT ARRAY[]::text[] NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.evolution_templates FORCE ROW LEVEL SECURITY;


--
-- Name: evolution_versions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evolution_versions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    soap_record_id text NOT NULL,
    saved_by text NOT NULL,
    change_type text DEFAULT 'auto'::text NOT NULL,
    content jsonb DEFAULT '{}'::jsonb NOT NULL,
    saved_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: exercise_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exercise_categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug character varying(100) NOT NULL,
    name character varying(200) NOT NULL,
    description text,
    icon character varying(50),
    color character varying(20),
    order_index integer DEFAULT 0,
    parent_id uuid,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    organization_id uuid
);

ALTER TABLE ONLY public.exercise_categories FORCE ROW LEVEL SECURITY;


--
-- Name: exercise_evidence; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exercise_evidence (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exercise_id uuid NOT NULL,
    pmid text,
    doi text,
    title text NOT NULL,
    abstract text,
    evidence_level text NOT NULL,
    clinical_recommendation text,
    icd10_codes text[],
    source_db text NOT NULL,
    retrieved_at timestamp with time zone DEFAULT now() NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    approved_by text,
    approved_at timestamp with time zone,
    rejected_by text,
    rejected_at timestamp with time zone,
    CONSTRAINT exercise_evidence_evidence_level_check CHECK ((evidence_level = ANY (ARRAY['1a'::text, '1b'::text, '2a'::text, '2b'::text, '3a'::text, '3b'::text, '4'::text, '5'::text]))),
    CONSTRAINT exercise_evidence_source_db_check CHECK ((source_db = ANY (ARRAY['pubmed'::text, 'arxiv'::text, 'crossref'::text, 'semantic'::text, 'scholar'::text])))
);


--
-- Name: exercise_favorites; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exercise_favorites (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exercise_id uuid NOT NULL,
    user_id text NOT NULL,
    organization_id uuid,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.exercise_favorites FORCE ROW LEVEL SECURITY;


--
-- Name: exercise_import_candidates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exercise_import_candidates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    dedup_key text NOT NULL,
    source text NOT NULL,
    source_id text,
    source_url text,
    source_license text,
    name text NOT NULL,
    name_en text,
    difficulty text,
    muscles_primary text[] DEFAULT '{}'::text[] NOT NULL,
    muscles_secondary text[] DEFAULT '{}'::text[] NOT NULL,
    equipment text[] DEFAULT '{}'::text[] NOT NULL,
    body_parts text[] DEFAULT '{}'::text[] NOT NULL,
    instructions text,
    category text,
    image_urls text[] DEFAULT '{}'::text[] NOT NULL,
    raw jsonb,
    status text DEFAULT 'pending'::text NOT NULL,
    promoted_exercise_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    reviewed_by text,
    reviewed_at timestamp with time zone,
    CONSTRAINT exercise_import_candidates_status_chk CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])))
);


--
-- Name: exercise_media_attachments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exercise_media_attachments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exercise_id uuid NOT NULL,
    media_id uuid,
    type public.media_type NOT NULL,
    url text NOT NULL,
    caption text,
    order_index integer DEFAULT 0 NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: exercise_plan_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exercise_plan_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    plan_id uuid NOT NULL,
    exercise_id uuid,
    order_index integer DEFAULT 0 NOT NULL,
    sets integer,
    repetitions integer,
    duration integer,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: exercise_plans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exercise_plans (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    created_by text NOT NULL,
    name text NOT NULL,
    description text,
    status text DEFAULT 'ativo'::text NOT NULL,
    start_date date,
    end_date date,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: exercise_prescriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exercise_prescriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid,
    therapist_id text,
    qr_code text,
    title text NOT NULL,
    exercises jsonb DEFAULT '[]'::jsonb NOT NULL,
    notes text,
    validity_days integer DEFAULT 30 NOT NULL,
    valid_until date,
    status text DEFAULT 'ativo'::text NOT NULL,
    view_count integer DEFAULT 0 NOT NULL,
    last_viewed_at timestamp with time zone,
    completed_exercises jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.exercise_prescriptions FORCE ROW LEVEL SECURITY;


--
-- Name: exercise_protocols; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exercise_protocols (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug character varying(250),
    name character varying(250) NOT NULL,
    condition_name character varying(250),
    protocol_type public.protocol_type DEFAULT 'patologia'::public.protocol_type,
    evidence_level public.evidence_level,
    description text,
    objectives text,
    contraindications text,
    weeks_total integer,
    phases jsonb DEFAULT '[]'::jsonb,
    milestones jsonb DEFAULT '[]'::jsonb,
    restrictions jsonb DEFAULT '[]'::jsonb,
    progression_criteria jsonb DEFAULT '[]'::jsonb,
    "references" jsonb DEFAULT '[]'::jsonb,
    icd10_codes text[] DEFAULT '{}'::text[],
    tags text[] DEFAULT '{}'::text[],
    clinical_tests text[] DEFAULT '{}'::text[],
    is_active boolean DEFAULT true NOT NULL,
    is_public boolean DEFAULT true NOT NULL,
    organization_id uuid,
    created_by text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    embedding public.vector(768),
    wiki_page_id uuid,
    aliases_pt text[] DEFAULT '{}'::text[],
    aliases_en text[] DEFAULT '{}'::text[],
    dictionary_id text,
    embedding_sketch text
);

ALTER TABLE ONLY public.exercise_protocols FORCE ROW LEVEL SECURITY;


--
-- Name: exercise_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exercise_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid,
    exercise_id uuid,
    exercise_type text,
    start_time timestamp with time zone DEFAULT now() NOT NULL,
    end_time timestamp with time zone,
    duration integer,
    repetitions integer DEFAULT 0,
    completed boolean DEFAULT false,
    metrics jsonb DEFAULT '{}'::jsonb NOT NULL,
    posture_issues_summary jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: exercise_slug_backup; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exercise_slug_backup (
    exercise_id uuid NOT NULL,
    original_slug character varying(250),
    backed_up_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: exercise_template_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exercise_template_categories (
    id text NOT NULL,
    label text NOT NULL,
    icon text,
    order_index integer DEFAULT 0 NOT NULL,
    organization_id uuid
);

ALTER TABLE ONLY public.exercise_template_categories FORCE ROW LEVEL SECURITY;


--
-- Name: exercise_template_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exercise_template_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    template_id uuid NOT NULL,
    exercise_id text NOT NULL,
    order_index integer DEFAULT 0 NOT NULL,
    sets integer,
    repetitions integer,
    duration integer,
    notes text,
    week_start integer,
    week_end integer,
    clinical_notes text,
    focus_muscles text[] DEFAULT '{}'::text[],
    purpose text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    organization_id uuid
);

ALTER TABLE ONLY public.exercise_template_items FORCE ROW LEVEL SECURITY;


--
-- Name: exercise_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exercise_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(500) NOT NULL,
    description text,
    category character varying(200),
    condition_name character varying(500),
    template_variant character varying(200),
    clinical_notes text,
    contraindications text,
    precautions text,
    progression_notes text,
    evidence_level public.evidence_level,
    bibliographic_references text[] DEFAULT '{}'::text[],
    is_active boolean DEFAULT true NOT NULL,
    is_public boolean DEFAULT true NOT NULL,
    organization_id uuid,
    created_by text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    template_type text DEFAULT 'custom'::text NOT NULL,
    patient_profile text,
    is_draft boolean DEFAULT false NOT NULL,
    exercise_count integer DEFAULT 0 NOT NULL,
    source_template_id uuid,
    difficulty_level text,
    treatment_phase text,
    body_part text,
    estimated_duration integer,
    CONSTRAINT chk_difficulty_level CHECK (((difficulty_level IS NULL) OR (difficulty_level = ANY (ARRAY['iniciante'::text, 'intermediario'::text, 'avancado'::text])))),
    CONSTRAINT chk_patient_profile CHECK (((patient_profile IS NULL) OR (patient_profile = ANY (ARRAY['ortopedico'::text, 'esportivo'::text, 'pos_operatorio'::text, 'prevencao'::text, 'idosos'::text])))),
    CONSTRAINT chk_template_type CHECK ((template_type = ANY (ARRAY['system'::text, 'custom'::text]))),
    CONSTRAINT chk_treatment_phase CHECK (((treatment_phase IS NULL) OR (treatment_phase = ANY (ARRAY['fase_aguda'::text, 'fase_subaguda'::text, 'remodelacao'::text, 'retorno_ao_esporte'::text]))))
);

ALTER TABLE ONLY public.exercise_templates FORCE ROW LEVEL SECURITY;


--
-- Name: exercise_videos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exercise_videos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exercise_id text,
    organization_id uuid,
    title text NOT NULL,
    description text,
    video_url text NOT NULL,
    thumbnail_url text,
    duration integer,
    file_size bigint DEFAULT 0 NOT NULL,
    category text DEFAULT 'fortalecimento'::text NOT NULL,
    difficulty text DEFAULT 'iniciante'::text NOT NULL,
    body_parts text[] DEFAULT '{}'::text[] NOT NULL,
    equipment text[] DEFAULT '{}'::text[] NOT NULL,
    uploaded_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    type text DEFAULT 'video'::text NOT NULL,
    stream_id text,
    stream_status text,
    stream_thumbnail_url text,
    stream_playback_id text,
    stream_duration_seconds numeric(10,2),
    stream_ready_at timestamp with time zone
);

ALTER TABLE ONLY public.exercise_videos FORCE ROW LEVEL SECURITY;


--
-- Name: COLUMN exercise_videos.stream_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.exercise_videos.stream_id IS 'UID do Cloudflare Stream — null para vídeos legados em R2 (video_url)';


--
-- Name: exercises; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exercises (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug character varying(250),
    name character varying(250) NOT NULL,
    category_id uuid,
    subcategory character varying(100),
    difficulty public.exercise_difficulty DEFAULT 'iniciante'::public.exercise_difficulty NOT NULL,
    description text,
    instructions text,
    tips text,
    precautions text,
    benefits text,
    muscles_primary text[] DEFAULT '{}'::text[],
    muscles_secondary text[] DEFAULT '{}'::text[],
    body_parts text[] DEFAULT '{}'::text[],
    equipment text[] DEFAULT '{}'::text[],
    sets_recommended integer,
    reps_recommended integer,
    duration_seconds integer,
    rest_seconds integer,
    image_url text,
    thumbnail_url text,
    video_url text,
    pathologies_indicated text[] DEFAULT '{}'::text[],
    pathologies_contraindicated text[] DEFAULT '{}'::text[],
    icd10_codes text[] DEFAULT '{}'::text[],
    tags text[] DEFAULT '{}'::text[],
    "references" text,
    is_active boolean DEFAULT true NOT NULL,
    is_public boolean DEFAULT true NOT NULL,
    organization_id uuid,
    created_by text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    aliases_pt text[] DEFAULT '{}'::text[],
    aliases_en text[] DEFAULT '{}'::text[],
    dictionary_id text,
    alternative_equipment text[] DEFAULT '{}'::text[],
    embedding_sketch text,
    reference_pose text,
    progression_suggestion text,
    suggested_sets integer,
    suggested_reps integer,
    suggested_rpe integer,
    name_en text,
    image_variants text[],
    aliases text[],
    pdf_url text,
    source text,
    source_id text,
    source_url text,
    source_license text,
    review_status text DEFAULT 'approved'::text NOT NULL,
    reviewed_by text,
    reviewed_at timestamp with time zone,
    embedding public.vector(1024)
);

ALTER TABLE ONLY public.exercises FORCE ROW LEVEL SECURITY;


--
-- Name: fcm_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fcm_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    token text NOT NULL,
    user_id text NOT NULL,
    tenant_id text,
    platform text,
    device_model text,
    os_version text,
    app_version text,
    active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT fcm_tokens_platform_check CHECK ((platform = ANY (ARRAY['ios'::text, 'android'::text, 'web'::text])))
);


--
-- Name: feriados; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.feriados (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    nome text NOT NULL,
    data date NOT NULL,
    tipo text DEFAULT 'nacional'::text NOT NULL,
    recorrente boolean DEFAULT true NOT NULL,
    bloqueia_agenda boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.feriados FORCE ROW LEVEL SECURITY;


--
-- Name: financial_accounts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.financial_accounts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    type text NOT NULL,
    amount numeric(10,2) NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    description text,
    due_date date,
    paid_at date,
    patient_id uuid,
    appointment_id uuid,
    category text,
    payment_method text,
    notes text,
    deleted_at timestamp without time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: fisio_link_analytics; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fisio_link_analytics (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    slug text NOT NULL,
    button text NOT NULL,
    clicked_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.fisio_link_analytics FORCE ROW LEVEL SECURITY;


--
-- Name: fisio_links; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fisio_links (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    slug text NOT NULL,
    whatsapp_number text,
    google_maps_url text,
    phone text,
    show_before_after boolean DEFAULT false NOT NULL,
    show_reviews boolean DEFAULT false NOT NULL,
    custom_message text,
    theme text,
    primary_color text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.fisio_links FORCE ROW LEVEL SECURITY;


--
-- Name: force_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.force_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    protocol_name text NOT NULL,
    body_part text NOT NULL,
    side text DEFAULT 'RIGHT'::text NOT NULL,
    raw_force_data jsonb DEFAULT '[]'::jsonb NOT NULL,
    peak_force double precision DEFAULT 0 NOT NULL,
    avg_force double precision DEFAULT 0 NOT NULL,
    duration double precision DEFAULT 0 NOT NULL,
    rate_of_force_development double precision DEFAULT 0 NOT NULL,
    sensitivity integer DEFAULT 3 NOT NULL,
    notes text DEFAULT ''::text NOT NULL,
    device_model text,
    device_firmware text,
    device_battery integer,
    sample_rate integer,
    measurement_mode text,
    is_simulated boolean DEFAULT false NOT NULL,
    repetitions integer,
    total_reps integer,
    avg_peak_force double precision,
    body_weight double precision,
    peak_force_n double precision,
    peak_force_nkg double precision,
    rfd_50 double precision,
    rfd_100 double precision,
    rfd_200 double precision,
    time_to_peak double precision,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.force_sessions FORCE ROW LEVEL SECURITY;


--
-- Name: formas_pagamento; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.formas_pagamento (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    nome text NOT NULL,
    tipo text DEFAULT 'geral'::text NOT NULL,
    taxa_percentual numeric(5,2) DEFAULT 0 NOT NULL,
    dias_recebimento integer DEFAULT 0 NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.formas_pagamento FORCE ROW LEVEL SECURITY;


--
-- Name: fornecedores; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fornecedores (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    tipo_pessoa text DEFAULT 'pj'::text NOT NULL,
    razao_social text NOT NULL,
    nome_fantasia text,
    cpf_cnpj text,
    inscricao_estadual text,
    email text,
    telefone text,
    celular text,
    endereco text,
    cidade text,
    estado text,
    cep text,
    observacoes text,
    categoria text,
    ativo boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.fornecedores FORCE ROW LEVEL SECURITY;


--
-- Name: gamification_notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.gamification_notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    user_id text,
    title text NOT NULL,
    message text NOT NULL,
    type text DEFAULT 'quest_complete'::text NOT NULL,
    data jsonb DEFAULT '{}'::jsonb NOT NULL,
    points integer,
    badge_id text,
    level_up boolean DEFAULT false NOT NULL,
    read boolean DEFAULT false NOT NULL,
    read_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: gamification_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.gamification_settings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    key text NOT NULL,
    value text NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: generated_reports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.generated_reports (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    report_type text NOT NULL,
    report_content text NOT NULL,
    date_range_start date,
    date_range_end date,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.generated_reports FORCE ROW LEVEL SECURITY;


--
-- Name: goal_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.goal_profiles (
    id text NOT NULL,
    organization_id uuid,
    name text NOT NULL,
    description text,
    category_id text,
    is_global boolean DEFAULT false NOT NULL,
    applicable_tests jsonb DEFAULT '[]'::jsonb NOT NULL,
    quality_gate jsonb,
    targets jsonb DEFAULT '[]'::jsonb NOT NULL,
    clinician_notes_template text,
    patient_notes_template text,
    evidence jsonb DEFAULT '[]'::jsonb NOT NULL,
    default_pinned_metric_keys jsonb DEFAULT '[]'::jsonb NOT NULL,
    tags jsonb DEFAULT '[]'::jsonb NOT NULL,
    status text DEFAULT 'DRAFT'::text NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    published_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.goal_profiles FORCE ROW LEVEL SECURITY;


--
-- Name: goals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.goals (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    medical_record_id uuid NOT NULL,
    description text NOT NULL,
    target_date date,
    priority integer DEFAULT 0,
    status public.goal_status DEFAULT 'pending'::public.goal_status,
    achieved_at timestamp without time zone,
    notes text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    organization_id uuid,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.goals FORCE ROW LEVEL SECURITY;


--
-- Name: google_drive_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.google_drive_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id text NOT NULL,
    parent_provider_item_id text,
    name text NOT NULL,
    mime_type text,
    item_kind text DEFAULT 'file'::text NOT NULL,
    web_view_link text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    organization_id uuid,
    integration_id uuid,
    provider_item_id text,
    metadata jsonb DEFAULT '{}'::jsonb,
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: google_integrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.google_integrations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id text NOT NULL,
    organization_id uuid,
    provider text DEFAULT 'google'::text NOT NULL,
    external_email text,
    status text DEFAULT 'connected'::text NOT NULL,
    settings jsonb DEFAULT '{}'::jsonb NOT NULL,
    tokens jsonb DEFAULT '{}'::jsonb NOT NULL,
    last_synced_at timestamp with time zone,
    events_synced_count integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.google_integrations FORCE ROW LEVEL SECURITY;


--
-- Name: google_sync_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.google_sync_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    integration_id uuid NOT NULL,
    action text NOT NULL,
    status text DEFAULT 'success'::text NOT NULL,
    event_type text,
    event_id text,
    external_event_id text,
    message text,
    metadata jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: group_checkins; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.group_checkins (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    checked_in_at timestamp with time zone DEFAULT now() NOT NULL,
    method text DEFAULT 'manual'::text NOT NULL,
    notes text,
    enrollment_id uuid,
    session_date date,
    status text DEFAULT 'present'::text
);


--
-- Name: group_class_schedules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.group_class_schedules (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    class_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    weekday smallint NOT NULL,
    start_time time without time zone NOT NULL,
    effective_from date DEFAULT CURRENT_DATE NOT NULL,
    effective_until date,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT group_class_schedules_weekday_check CHECK (((weekday >= 0) AND (weekday <= 6)))
);


--
-- Name: group_classes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.group_classes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    name text NOT NULL,
    description text,
    modality text DEFAULT 'pilates'::text NOT NULL,
    therapist_id text,
    location text,
    max_capacity integer DEFAULT 10 NOT NULL,
    duration_minutes integer DEFAULT 60 NOT NULL,
    color text DEFAULT '#6366f1'::text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    day_of_week integer,
    start_time time without time zone,
    end_time time without time zone,
    capacity integer
);


--
-- Name: group_enrollments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.group_enrollments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    class_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    enrolled_at timestamp with time zone DEFAULT now() NOT NULL,
    unenrolled_at timestamp with time zone,
    notes text,
    status text DEFAULT 'ativo'::text
);


--
-- Name: group_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.group_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    class_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    date date NOT NULL,
    start_time time without time zone NOT NULL,
    end_time time without time zone,
    therapist_id text,
    location text,
    status text DEFAULT 'scheduled'::text NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);


--
-- Name: group_waitlist; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.group_waitlist (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    class_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    "position" integer DEFAULT 1 NOT NULL,
    added_at timestamp with time zone DEFAULT now() NOT NULL,
    notified_at timestamp with time zone,
    status text DEFAULT 'waiting'::text NOT NULL
);


--
-- Name: health_insurances; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.health_insurances (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    name character varying(255) NOT NULL,
    tax_id character varying(20),
    phone character varying(20),
    email character varying(255),
    responsible_contact character varying(255),
    reimbursement_amount numeric(12,2),
    payment_terms_days integer,
    notes text,
    is_active boolean DEFAULT true,
    ans_registration character varying(50),
    price_table jsonb DEFAULT '{}'::jsonb,
    deleted_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: identity_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.identity_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    contact_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    changes jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.identity_history FORCE ROW LEVEL SECURITY;


--
-- Name: inventory_movements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.inventory_movements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    inventory_id uuid NOT NULL,
    movement_type text NOT NULL,
    quantity integer NOT NULL,
    reason text,
    related_appointment_id uuid,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.inventory_movements FORCE ROW LEVEL SECURITY;


--
-- Name: jules_learnings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.jules_learnings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    category character varying(100) NOT NULL,
    title character varying(255) NOT NULL,
    content text NOT NULL,
    pr_review_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    organization_id uuid
);

ALTER TABLE ONLY public.jules_learnings FORCE ROW LEVEL SECURITY;


--
-- Name: jules_pr_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.jules_pr_reviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    pr_number integer NOT NULL,
    repo_name character varying(255) NOT NULL,
    summary text,
    review_data jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    organization_id uuid
);

ALTER TABLE ONLY public.jules_pr_reviews FORCE ROW LEVEL SECURITY;


--
-- Name: kb_index_chunks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.kb_index_chunks (
    doc_key text NOT NULL,
    source text NOT NULL,
    chunk_count integer NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: knowledge_annotations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_annotations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    article_id text NOT NULL,
    scope text NOT NULL,
    scope_key text NOT NULL,
    user_id uuid,
    highlights jsonb DEFAULT '[]'::jsonb NOT NULL,
    observations jsonb DEFAULT '[]'::jsonb NOT NULL,
    status text,
    evidence text,
    created_by uuid NOT NULL,
    updated_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT knowledge_annotations_scope_check CHECK ((scope = ANY (ARRAY['organization'::text, 'user'::text])))
);

ALTER TABLE ONLY public.knowledge_annotations FORCE ROW LEVEL SECURITY;


--
-- Name: knowledge_articles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_articles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    article_id text NOT NULL,
    title text NOT NULL,
    "group" text NOT NULL,
    subgroup text DEFAULT ''::text NOT NULL,
    focus jsonb DEFAULT '[]'::jsonb NOT NULL,
    evidence text DEFAULT 'B'::text NOT NULL,
    year integer,
    source text,
    url text,
    tags jsonb DEFAULT '[]'::jsonb NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    highlights jsonb DEFAULT '[]'::jsonb NOT NULL,
    observations jsonb DEFAULT '[]'::jsonb NOT NULL,
    key_questions jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    article_type text DEFAULT 'pdf'::text NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    summary text,
    clinical_implications jsonb DEFAULT '[]'::jsonb NOT NULL,
    vector_status text DEFAULT 'pending'::text NOT NULL,
    view_count integer DEFAULT 0 NOT NULL,
    citation_count integer,
    raw_text text
);

ALTER TABLE ONLY public.knowledge_articles FORCE ROW LEVEL SECURITY;


--
-- Name: knowledge_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    item_id uuid NOT NULL,
    version_id uuid NOT NULL,
    assignment_type text DEFAULT 'owner'::text NOT NULL,
    assignee_id text NOT NULL,
    priority text DEFAULT 'normal'::text NOT NULL,
    due_at timestamp with time zone,
    assigned_by text NOT NULL,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT knowledge_assignments_assignment_type_check CHECK ((assignment_type = ANY (ARRAY['owner'::text, 'reviewer'::text]))),
    CONSTRAINT knowledge_assignments_priority_check CHECK ((priority = ANY (ARRAY['low'::text, 'normal'::text, 'high'::text, 'urgent'::text])))
);

ALTER TABLE ONLY public.knowledge_assignments FORCE ROW LEVEL SECURITY;


--
-- Name: knowledge_audit; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_audit (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    article_id text NOT NULL,
    actor_id uuid NOT NULL,
    action text NOT NULL,
    before jsonb,
    after jsonb,
    context jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.knowledge_audit FORCE ROW LEVEL SECURITY;


--
-- Name: knowledge_audit_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_audit_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    actor_id text NOT NULL,
    entity_type text NOT NULL,
    entity_id text NOT NULL,
    action text NOT NULL,
    request_id text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.knowledge_audit_events FORCE ROW LEVEL SECURITY;


--
-- Name: knowledge_capability_grants; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_capability_grants (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    user_id text NOT NULL,
    capability text NOT NULL,
    granted_by text NOT NULL,
    granted_at timestamp with time zone DEFAULT now() NOT NULL,
    revoked_by text,
    revoked_at timestamp with time zone,
    reason text,
    CONSTRAINT knowledge_capability_grants_capability_check CHECK ((capability = ANY (ARRAY['manage_library'::text, 'clinical_review'::text, 'publish_knowledge'::text, 'manage_library_policy'::text]))),
    CONSTRAINT knowledge_capability_grants_reason_check CHECK (((reason IS NULL) OR (char_length(reason) <= 500)))
);

ALTER TABLE ONLY public.knowledge_capability_grants FORCE ROW LEVEL SECURITY;


--
-- Name: knowledge_curation; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_curation (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    article_id text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    notes text,
    assigned_to uuid,
    created_by uuid NOT NULL,
    updated_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.knowledge_curation FORCE ROW LEVEL SECURITY;


--
-- Name: knowledge_idempotency_keys; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_idempotency_keys (
    organization_id uuid NOT NULL,
    actor_id text NOT NULL,
    operation text NOT NULL,
    idempotency_key text NOT NULL,
    payload_hash text NOT NULL,
    response_status integer,
    response_body jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '24:00:00'::interval) NOT NULL
);

ALTER TABLE ONLY public.knowledge_idempotency_keys FORCE ROW LEVEL SECURITY;


--
-- Name: knowledge_item_versions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_item_versions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    item_id uuid NOT NULL,
    version_number integer NOT NULL,
    title text NOT NULL,
    content text DEFAULT ''::text NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    editorial_status text DEFAULT 'draft'::text NOT NULL,
    technical_status text DEFAULT 'not_started'::text NOT NULL,
    authored_by text NOT NULL,
    submitted_by text,
    submitted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT knowledge_item_versions_editorial_status_check CHECK ((editorial_status = ANY (ARRAY['draft'::text, 'triage'::text, 'clinical_review'::text, 'changes_requested'::text, 'rejected'::text, 'approved'::text, 'published'::text, 'review_due'::text, 'superseded'::text, 'archived'::text]))),
    CONSTRAINT knowledge_item_versions_technical_status_check CHECK ((technical_status = ANY (ARRAY['not_started'::text, 'queued'::text, 'processing'::text, 'indexed'::text, 'failed'::text]))),
    CONSTRAINT knowledge_item_versions_title_check CHECK (((char_length(title) >= 1) AND (char_length(title) <= 500))),
    CONSTRAINT knowledge_item_versions_version_number_check CHECK ((version_number > 0))
);

ALTER TABLE ONLY public.knowledge_item_versions FORCE ROW LEVEL SECURITY;


--
-- Name: knowledge_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    kind text NOT NULL,
    title text NOT NULL,
    slug text,
    row_version integer DEFAULT 1 NOT NULL,
    approved_version_id uuid,
    published_version_id uuid,
    created_by text NOT NULL,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT knowledge_items_kind_check CHECK ((kind = ANY (ARRAY['guidance'::text, 'protocol'::text, 'trail'::text, 'test'::text, 'exercise'::text, 'source'::text, 'term'::text, 'page'::text]))),
    CONSTRAINT knowledge_items_row_version_check CHECK ((row_version > 0)),
    CONSTRAINT knowledge_items_title_check CHECK (((char_length(title) >= 1) AND (char_length(title) <= 500)))
);

ALTER TABLE ONLY public.knowledge_items FORCE ROW LEVEL SECURITY;


--
-- Name: knowledge_notes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_notes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    article_id text NOT NULL,
    user_id uuid NOT NULL,
    content text NOT NULL,
    page_ref integer,
    highlight_color text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.knowledge_notes FORCE ROW LEVEL SECURITY;


--
-- Name: knowledge_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_reviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    item_id uuid NOT NULL,
    version_id uuid NOT NULL,
    action text NOT NULL,
    from_status text NOT NULL,
    to_status text NOT NULL,
    reviewer_id text,
    approved_by text,
    reason text,
    valid_until date,
    request_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT knowledge_reviews_reason_check CHECK (((reason IS NULL) OR (char_length(reason) <= 4000)))
);

ALTER TABLE ONLY public.knowledge_reviews FORCE ROW LEVEL SECURITY;


--
-- Name: knowledge_source_map; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_source_map (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    source_type text NOT NULL,
    source_id text NOT NULL,
    knowledge_item_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT knowledge_source_map_source_type_check CHECK ((source_type = ANY (ARRAY['wiki_pages'::text, 'knowledge_articles'::text, 'evidence_resources'::text, 'organization_evidence'::text])))
);

ALTER TABLE ONLY public.knowledge_source_map FORCE ROW LEVEL SECURITY;


--
-- Name: knowledge_sources; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_sources (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    item_id uuid NOT NULL,
    version_id uuid,
    source_type text NOT NULL,
    source_id text,
    title text NOT NULL,
    url text,
    doi text,
    pmid text,
    license text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.knowledge_sources FORCE ROW LEVEL SECURITY;


--
-- Name: lead_historico; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lead_historico (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    lead_id uuid NOT NULL,
    tipo_contato text,
    descricao text,
    resultado text,
    proximo_contato timestamp with time zone,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.lead_historico FORCE ROW LEVEL SECURITY;


--
-- Name: leads; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.leads (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    nome text NOT NULL,
    telefone text,
    email text,
    origem text,
    estagio text DEFAULT 'aguardando'::text NOT NULL,
    responsavel_id text,
    data_primeiro_contato timestamp with time zone,
    data_ultimo_contato timestamp with time zone,
    interesse text,
    observacoes text,
    motivo_nao_efetivacao text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    contact_id uuid
);

ALTER TABLE ONLY public.leads FORCE ROW LEVEL SECURITY;


--
-- Name: lgpd_consents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lgpd_consents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id text NOT NULL,
    organization_id uuid NOT NULL,
    consent_type text NOT NULL,
    granted boolean DEFAULT false NOT NULL,
    granted_at timestamp with time zone,
    revoked_at timestamp with time zone,
    version text DEFAULT '1.0'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.lgpd_consents FORCE ROW LEVEL SECURITY;


--
-- Name: lgpd_deletion_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lgpd_deletion_requests (
    id bigint NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid,
    requester_email text NOT NULL,
    requester_name text,
    request_origin character varying(32) DEFAULT 'patient_portal'::character varying NOT NULL,
    scope character varying(32) NOT NULL,
    status character varying(32) DEFAULT 'received'::character varying NOT NULL,
    response_summary text,
    legal_basis text,
    responded_at timestamp with time zone,
    due_at timestamp with time zone DEFAULT (now() + '15 days'::interval) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT lgpd_deletion_requests_scope_check CHECK (((scope)::text = ANY ((ARRAY['all'::character varying, 'cadastral'::character varying, 'marketing'::character varying])::text[]))),
    CONSTRAINT lgpd_deletion_requests_status_check CHECK (((status)::text = ANY ((ARRAY['received'::character varying, 'in_review'::character varying, 'partial_done'::character varying, 'denied_clinical_retention'::character varying, 'completed'::character varying, 'rejected'::character varying])::text[])))
);


--
-- Name: TABLE lgpd_deletion_requests; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.lgpd_deletion_requests IS 'LGPD G3 — registro de pedidos de exclusao (art. 18 IV). Prontuario mantido por 20 anos sob art. 16 II. Parecer DPO 2026-05-19.';


--
-- Name: lgpd_deletion_requests_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.lgpd_deletion_requests_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: lgpd_deletion_requests_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.lgpd_deletion_requests_id_seq OWNED BY public.lgpd_deletion_requests.id;


--
-- Name: lgpd_export_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lgpd_export_requests (
    id bigint NOT NULL,
    organization_id uuid NOT NULL,
    requester_user_id text NOT NULL,
    requester_email text NOT NULL,
    requester_name text,
    request_origin character varying(32) DEFAULT 'professional_app'::character varying NOT NULL,
    format character varying(16) DEFAULT 'json'::character varying NOT NULL,
    types text[] DEFAULT ARRAY[]::text[] NOT NULL,
    date_range_start date,
    date_range_end date,
    status character varying(32) DEFAULT 'received'::character varying NOT NULL,
    result_url text,
    response_summary text,
    responded_at timestamp with time zone,
    due_at timestamp with time zone DEFAULT (now() + '15 days'::interval) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT lgpd_export_requests_format_check CHECK (((format)::text = ANY ((ARRAY['json'::character varying, 'csv'::character varying, 'pdf'::character varying])::text[]))),
    CONSTRAINT lgpd_export_requests_status_check CHECK (((status)::text = ANY ((ARRAY['received'::character varying, 'in_progress'::character varying, 'completed'::character varying, 'rejected'::character varying])::text[])))
);


--
-- Name: TABLE lgpd_export_requests; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.lgpd_export_requests IS 'Pedidos de portabilidade/acesso a dados (LGPD art. 18 V e VI). Prazo legal de resposta: 15 dias.';


--
-- Name: lgpd_export_requests_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.lgpd_export_requests_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: lgpd_export_requests_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.lgpd_export_requests_id_seq OWNED BY public.lgpd_export_requests.id;


--
-- Name: marketing_birthday_configs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.marketing_birthday_configs (
    organization_id uuid NOT NULL,
    enabled boolean DEFAULT false NOT NULL,
    message_template text,
    send_whatsapp boolean DEFAULT true NOT NULL,
    send_email boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.marketing_birthday_configs FORCE ROW LEVEL SECURITY;


--
-- Name: marketing_consents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.marketing_consents (
    patient_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    social_media boolean DEFAULT false NOT NULL,
    educational_material boolean DEFAULT false NOT NULL,
    website boolean DEFAULT false NOT NULL,
    signed_at timestamp with time zone,
    signed_by text,
    signature_ip text,
    expires_at timestamp with time zone,
    is_active boolean DEFAULT true NOT NULL,
    revoked_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.marketing_consents FORCE ROW LEVEL SECURITY;


--
-- Name: marketing_exports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.marketing_exports (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid,
    export_type text DEFAULT 'video_comparison'::text NOT NULL,
    file_path text,
    file_url text,
    is_anonymized boolean DEFAULT true NOT NULL,
    metrics_overlay jsonb DEFAULT '[]'::jsonb NOT NULL,
    asset_a_id text,
    asset_b_id text,
    deleted boolean DEFAULT false NOT NULL,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.marketing_exports FORCE ROW LEVEL SECURITY;


--
-- Name: marketing_recall_campaigns; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.marketing_recall_campaigns (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    name text DEFAULT ''::text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    days_without_visit integer DEFAULT 180 NOT NULL,
    message_template text DEFAULT ''::text NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    deleted boolean DEFAULT false NOT NULL,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.marketing_recall_campaigns FORCE ROW LEVEL SECURITY;


--
-- Name: marketing_review_configs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.marketing_review_configs (
    organization_id uuid NOT NULL,
    enabled boolean DEFAULT false NOT NULL,
    trigger_status jsonb DEFAULT '["alta", "concluido"]'::jsonb NOT NULL,
    message_template text,
    delay_hours integer DEFAULT 24 NOT NULL,
    google_place_id text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.marketing_review_configs FORCE ROW LEVEL SECURITY;


--
-- Name: media_gallery; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.media_gallery (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    name character varying(255) NOT NULL,
    type public.media_type DEFAULT 'image'::public.media_type NOT NULL,
    url text NOT NULL,
    thumbnail_url text,
    folder character varying(255) DEFAULT 'Geral'::character varying NOT NULL,
    size integer,
    mime_type character varying(100),
    metadata jsonb,
    is_active text DEFAULT 'true'::text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: medical_attachments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.medical_attachments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    record_id uuid,
    file_name text NOT NULL,
    file_url text NOT NULL,
    file_type text NOT NULL,
    file_size bigint,
    uploaded_at timestamp with time zone DEFAULT now() NOT NULL,
    uploaded_by text,
    category text DEFAULT 'other'::text NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.medical_attachments FORCE ROW LEVEL SECURITY;


--
-- Name: medical_records; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.medical_records (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    chief_complaint text,
    current_history text,
    past_history text,
    family_history text,
    medications jsonb DEFAULT '[]'::jsonb,
    allergies jsonb DEFAULT '[]'::jsonb,
    physical_activity text,
    lifestyle jsonb,
    physical_exam jsonb,
    diagnosis text,
    icd10_codes jsonb DEFAULT '[]'::jsonb,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    organization_id uuid,
    medical_history text,
    current_medications text,
    previous_surgeries text,
    lifestyle_habits text,
    record_date date DEFAULT CURRENT_DATE,
    created_by text
);

ALTER TABLE ONLY public.medical_records FORCE ROW LEVEL SECURITY;


--
-- Name: medical_report_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.medical_report_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    nome text NOT NULL,
    descricao text,
    tipo_relatorio character varying(40) NOT NULL,
    campos jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.medical_report_templates FORCE ROW LEVEL SECURITY;


--
-- Name: medical_reports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.medical_reports (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid,
    report_type character varying(40) NOT NULL,
    data_emissao timestamp with time zone DEFAULT now() NOT NULL,
    payload jsonb NOT NULL,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.medical_reports FORCE ROW LEVEL SECURITY;


--
-- Name: medical_request_files; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.medical_request_files (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    medical_request_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    file_path text NOT NULL,
    file_name text NOT NULL,
    file_type text,
    file_size bigint,
    storage_url text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.medical_request_files FORCE ROW LEVEL SECURITY;


--
-- Name: medical_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.medical_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    doctor_name text,
    request_date timestamp with time zone,
    notes text,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    professional_id text,
    request_type text DEFAULT 'exam_request'::text,
    title text,
    r2_key text,
    file_name text,
    file_size integer,
    mime_type text,
    requested_by text,
    specialty text,
    status text DEFAULT 'pending'::text
);

ALTER TABLE ONLY public.medical_requests FORCE ROW LEVEL SECURITY;


--
-- Name: messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    sender_id text NOT NULL,
    recipient_id text NOT NULL,
    content text DEFAULT ''::text NOT NULL,
    type text DEFAULT 'text'::text NOT NULL,
    attachment_url text,
    attachment_name text,
    status text DEFAULT 'sent'::text NOT NULL,
    read_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.messages FORCE ROW LEVEL SECURITY;


--
-- Name: mfa_enrollments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mfa_enrollments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id text NOT NULL,
    organization_id uuid,
    factor_id text NOT NULL,
    type text NOT NULL,
    friendly_name text,
    secret text,
    verified boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    verified_at timestamp with time zone
);

ALTER TABLE ONLY public.mfa_enrollments FORCE ROW LEVEL SECURITY;


--
-- Name: mfa_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mfa_settings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id text NOT NULL,
    organization_id uuid,
    mfa_enabled boolean DEFAULT false NOT NULL,
    mfa_method text,
    backup_codes text[] DEFAULT ARRAY[]::text[] NOT NULL,
    pending_otp_code text,
    pending_otp_expires_at timestamp with time zone,
    last_used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.mfa_settings FORCE ROW LEVEL SECURITY;


--
-- Name: ml_training_data; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ml_training_data (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_hash text NOT NULL,
    age_group text DEFAULT 'unknown'::text NOT NULL,
    gender text DEFAULT 'unknown'::text NOT NULL,
    primary_pathology text DEFAULT 'unknown'::text NOT NULL,
    chronic_condition boolean DEFAULT false NOT NULL,
    baseline_pain_level numeric(10,2) DEFAULT 0 NOT NULL,
    baseline_functional_score numeric(10,2) DEFAULT 0 NOT NULL,
    treatment_type text DEFAULT 'physical_therapy'::text NOT NULL,
    session_frequency_weekly numeric(10,2) DEFAULT 0 NOT NULL,
    total_sessions integer DEFAULT 0 NOT NULL,
    attendance_rate numeric(10,4) DEFAULT 0 NOT NULL,
    home_exercise_compliance numeric(10,4) DEFAULT 0 NOT NULL,
    portal_login_frequency numeric(10,4) DEFAULT 0 NOT NULL,
    outcome_category text DEFAULT 'partial'::text NOT NULL,
    sessions_to_discharge integer DEFAULT 0 NOT NULL,
    pain_reduction_percentage numeric(10,2) DEFAULT 0 NOT NULL,
    functional_improvement_percentage numeric(10,2) DEFAULT 0 NOT NULL,
    patient_satisfaction_score numeric(10,2) DEFAULT 0 NOT NULL,
    data_collection_period_start timestamp with time zone,
    data_collection_period_end timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.ml_training_data FORCE ROW LEVEL SECURITY;


--
-- Name: nfse; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.nfse (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    numero text NOT NULL,
    serie text,
    tipo text DEFAULT 'saida'::text NOT NULL,
    valor numeric(12,2) NOT NULL,
    data_emissao timestamp with time zone DEFAULT now() NOT NULL,
    data_prestacao timestamp with time zone,
    destinatario jsonb DEFAULT '{}'::jsonb NOT NULL,
    prestador jsonb DEFAULT '{}'::jsonb NOT NULL,
    servico jsonb DEFAULT '{}'::jsonb NOT NULL,
    status text DEFAULT 'rascunho'::text NOT NULL,
    chave_acesso text,
    protocolo text,
    verificacao text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.nfse FORCE ROW LEVEL SECURITY;


--
-- Name: nfse_config; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.nfse_config (
    organization_id uuid NOT NULL,
    ambiente text DEFAULT 'homologacao'::text NOT NULL,
    municipio_codigo text,
    cnpj_prestador text,
    inscricao_municipal text,
    aliquota_iss numeric(5,2) DEFAULT 5 NOT NULL,
    auto_emissao boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    razao_social text,
    tp_opcao_simples integer DEFAULT 4,
    cnae text DEFAULT '8650-0/04'::text,
    codigo_servico_padrao text DEFAULT '14.01'::text,
    regime_tributario text DEFAULT 'simples_nacional'::text,
    optante_simples boolean DEFAULT true,
    incentivo_fiscal boolean DEFAULT false,
    discriminacao_padrao text,
    contabilidade_email text,
    contabilidade_automacao_ativa boolean DEFAULT false,
    id uuid DEFAULT gen_random_uuid()
);

ALTER TABLE ONLY public.nfse_config FORCE ROW LEVEL SECURITY;


--
-- Name: nfse_records; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.nfse_records (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid,
    appointment_id uuid,
    numero_nfse text,
    numero_rps text NOT NULL,
    serie_rps text DEFAULT 'RPS'::text NOT NULL,
    data_emissao timestamp with time zone DEFAULT now(),
    valor_servico numeric(10,2) NOT NULL,
    aliquota_iss numeric(5,4) DEFAULT 0.02,
    valor_iss numeric(10,2),
    valor_deducoes numeric(10,2) DEFAULT 0,
    valor_base_calculo numeric(10,2),
    iss_retido boolean DEFAULT false,
    codigo_servico text DEFAULT '14.01'::text NOT NULL,
    discriminacao text NOT NULL,
    municipio_prestacao text DEFAULT '3550308'::text,
    tomador_nome text,
    tomador_cpf_cnpj text,
    tomador_email text,
    tomador_logradouro text,
    tomador_numero text,
    tomador_complemento text,
    tomador_bairro text,
    tomador_cidade text,
    tomador_uf text,
    tomador_cep text,
    status text DEFAULT 'rascunho'::text,
    erro_message text,
    xml_rps text,
    xml_nfse text,
    numero_lote text,
    codigo_verificacao text,
    link_nfse text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    focus_nfe_ref character varying(128),
    sp_lote_numero text,
    link_danfse text,
    enviado_contabilidade_at timestamp with time zone,
    tentativas_envio integer DEFAULT 0,
    ultimo_erro text,
    workflow_id text
);

ALTER TABLE ONLY public.nfse_records FORCE ROW LEVEL SECURITY;


--
-- Name: note_attachments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.note_attachments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    note_id uuid NOT NULL,
    storage public.note_attachment_storage DEFAULT 'r2'::public.note_attachment_storage NOT NULL,
    storage_key text NOT NULL,
    original_name character varying(500) NOT NULL,
    mime_type character varying(255) NOT NULL,
    size_bytes integer NOT NULL,
    checksum character varying(128),
    description text,
    sort_order integer DEFAULT 0 NOT NULL,
    uploaded_by text NOT NULL,
    deleted_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.note_attachments FORCE ROW LEVEL SECURITY;


--
-- Name: note_audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.note_audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    note_id uuid NOT NULL,
    patient_id uuid,
    actor_id text,
    action character varying(100) NOT NULL,
    outcome public.note_audit_outcome NOT NULL,
    authorization_reason character varying(255),
    request_id character varying(120),
    ip_address inet,
    user_agent text,
    channel character varying(50),
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.note_audit_logs FORCE ROW LEVEL SECURITY;


--
-- Name: note_comments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.note_comments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    note_id uuid NOT NULL,
    block_id character varying(255),
    parent_comment_id uuid,
    selection jsonb,
    body text NOT NULL,
    status public.note_comment_status DEFAULT 'open'::public.note_comment_status NOT NULL,
    author_id text NOT NULL,
    resolved_by text,
    resolved_at timestamp without time zone,
    deleted_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.note_comments FORCE ROW LEVEL SECURITY;


--
-- Name: note_favorites; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.note_favorites (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    note_id uuid NOT NULL,
    user_id text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.note_favorites FORCE ROW LEVEL SECURITY;


--
-- Name: note_mentions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.note_mentions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    note_id uuid NOT NULL,
    block_id character varying(255),
    mention_type public.note_mention_type NOT NULL,
    target_id uuid NOT NULL,
    display_label character varying(255),
    start_offset integer,
    end_offset integer,
    created_by text NOT NULL,
    deleted_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.note_mentions FORCE ROW LEVEL SECURITY;


--
-- Name: note_permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.note_permissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    note_id uuid NOT NULL,
    subject_type public.note_permission_subject NOT NULL,
    subject_id text,
    access_role public.note_access_role NOT NULL,
    capabilities public.note_capability[] NOT NULL,
    inherited boolean DEFAULT false NOT NULL,
    granted_by text NOT NULL,
    expires_at timestamp without time zone,
    revoked_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.note_permissions FORCE ROW LEVEL SECURITY;


--
-- Name: note_portal_publications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.note_portal_publications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    note_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    title character varying(500) NOT NULL,
    content_html text,
    content_text text NOT NULL,
    published_by text NOT NULL,
    expires_at timestamp without time zone NOT NULL,
    revoked_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.note_portal_publications FORCE ROW LEVEL SECURITY;


--
-- Name: note_relations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.note_relations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    source_note_id uuid NOT NULL,
    block_id character varying(255),
    target_type public.note_mention_type NOT NULL,
    target_id uuid NOT NULL,
    relation_type public.note_relation_type NOT NULL,
    is_derived boolean DEFAULT false NOT NULL,
    created_by text NOT NULL,
    deleted_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.note_relations FORCE ROW LEVEL SECURITY;


--
-- Name: note_revisions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.note_revisions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    note_id uuid NOT NULL,
    version_number integer NOT NULL,
    snapshot_json jsonb NOT NULL,
    content_html text,
    content_text text,
    change_summary character varying(500),
    reason character varying(100),
    restored_from_revision_id uuid,
    created_by text NOT NULL,
    is_immutable boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.note_revisions FORCE ROW LEVEL SECURITY;


--
-- Name: note_tasks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.note_tasks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    note_id uuid NOT NULL,
    block_id character varying(255),
    task_id uuid NOT NULL,
    sync_mode public.note_task_sync_mode DEFAULT 'two_way'::public.note_task_sync_mode NOT NULL,
    created_by text NOT NULL,
    deleted_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.note_tasks FORCE ROW LEVEL SECURITY;


--
-- Name: notes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    title character varying(500) NOT NULL,
    type public.note_type DEFAULT 'personal'::public.note_type NOT NULL,
    status public.note_status DEFAULT 'draft'::public.note_status NOT NULL,
    classification public.note_classification DEFAULT 'private'::public.note_classification NOT NULL,
    sensitivity public.note_sensitivity DEFAULT 'internal'::public.note_sensitivity NOT NULL,
    purpose_of_use character varying(100),
    parent_note_id uuid,
    patient_id uuid,
    appointment_id uuid,
    session_id uuid,
    related_task_id uuid,
    content_json jsonb DEFAULT '{}'::jsonb NOT NULL,
    content_html text,
    content_text text,
    icon character varying(50),
    cover_image text,
    tags text[] DEFAULT '{}'::text[] NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    owner_id text NOT NULL,
    created_by text NOT NULL,
    updated_by text NOT NULL,
    is_template boolean DEFAULT false NOT NULL,
    template_source_id uuid,
    acl_version integer DEFAULT 1 NOT NULL,
    metadata_version integer DEFAULT 1 NOT NULL,
    last_auto_save_at timestamp without time zone,
    archived_at timestamp without time zone,
    deleted_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    yjs_state bytea
);

ALTER TABLE ONLY public.notes FORCE ROW LEVEL SECURITY;


--
-- Name: notification_preferences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notification_preferences (
    id text DEFAULT md5(((random())::text || (clock_timestamp())::text)) NOT NULL,
    user_id text NOT NULL,
    organization_id text,
    appointment_reminders boolean DEFAULT true NOT NULL,
    exercise_reminders boolean DEFAULT true NOT NULL,
    progress_updates boolean DEFAULT true NOT NULL,
    system_alerts boolean DEFAULT true NOT NULL,
    therapist_messages boolean DEFAULT true NOT NULL,
    payment_reminders boolean DEFAULT true NOT NULL,
    quiet_hours_start text DEFAULT '22:00'::text NOT NULL,
    quiet_hours_end text DEFAULT '08:00'::text NOT NULL,
    weekend_notifications boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.notification_preferences FORCE ROW LEVEL SECURITY;


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id text DEFAULT md5(((random())::text || (clock_timestamp())::text)) NOT NULL,
    organization_id text,
    user_id text NOT NULL,
    type text DEFAULT 'info'::text NOT NULL,
    title text NOT NULL,
    message text,
    link text,
    is_read boolean DEFAULT false NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.notifications FORCE ROW LEVEL SECURITY;


--
-- Name: nps_surveys; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.nps_surveys (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    contact_id uuid NOT NULL,
    patient_id uuid,
    token text DEFAULT encode(public.gen_random_bytes(18), 'base64'::text) NOT NULL,
    score smallint,
    comentario text,
    classification text,
    rule_id uuid,
    campaign_id uuid,
    channel text,
    message_sent text,
    sent_at timestamp with time zone DEFAULT now() NOT NULL,
    responded_at timestamp with time zone,
    expires_at timestamp with time zone DEFAULT (now() + '30 days'::interval),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT nps_surveys_classification_check CHECK (((classification IS NULL) OR (classification = ANY (ARRAY['promoter'::text, 'passive'::text, 'detractor'::text])))),
    CONSTRAINT nps_surveys_score_check CHECK (((score IS NULL) OR ((score >= 0) AND (score <= 10))))
);


--
-- Name: operational_backup_registry; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.operational_backup_registry (
    table_name text NOT NULL,
    purpose text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    retain_until timestamp with time zone,
    protected boolean DEFAULT true NOT NULL,
    notes text
);


--
-- Name: organization_evidence; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.organization_evidence (
    organization_id uuid NOT NULL,
    article_id uuid NOT NULL,
    imported_by text NOT NULL,
    import_status text DEFAULT 'imported'::text NOT NULL,
    index_status text DEFAULT 'not_started'::text NOT NULL,
    review_status text DEFAULT 'pending'::text NOT NULL,
    license_status text DEFAULT 'unknown'::text NOT NULL,
    imported_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT organization_evidence_import_status_check CHECK ((import_status = ANY (ARRAY['pending'::text, 'fetching'::text, 'imported'::text, 'failed'::text, 'cancelled'::text, 'identifier_conflict'::text]))),
    CONSTRAINT organization_evidence_index_status_check CHECK ((index_status = ANY (ARRAY['not_started'::text, 'queued'::text, 'processing'::text, 'indexed'::text, 'failed'::text]))),
    CONSTRAINT organization_evidence_license_status_check CHECK ((license_status = ANY (ARRAY['open_access'::text, 'abstract_only'::text, 'restricted'::text, 'unknown'::text]))),
    CONSTRAINT organization_evidence_review_status_check CHECK ((review_status = ANY (ARRAY['pending'::text, 'in_review'::text, 'verified'::text, 'rejected'::text, 'archived'::text])))
);


--
-- Name: organization_members; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.organization_members (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    user_id text NOT NULL,
    role text DEFAULT 'member'::text NOT NULL,
    active boolean DEFAULT true NOT NULL,
    joined_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.organization_members FORCE ROW LEVEL SECURITY;


--
-- Name: organizations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.organizations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    slug text,
    created_at timestamp with time zone DEFAULT now(),
    settings jsonb DEFAULT '{}'::jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    active boolean DEFAULT true NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    pix_key text,
    city text
);


--
-- Name: COLUMN organizations.pix_key; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.organizations.pix_key IS 'Chave Pix usada para gerar QR Code dinamico em recibos (EMV BR Code).';


--
-- Name: COLUMN organizations.city; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.organizations.city IS 'Cidade da clinica para o campo 60 do payload Pix EMV (max 15 chars).';


--
-- Name: package_session_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.package_session_log (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_package_id uuid NOT NULL,
    appointment_id uuid,
    session_date date DEFAULT CURRENT_DATE NOT NULL,
    notes text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: package_usage; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.package_usage (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_package_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    appointment_id uuid,
    used_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.package_usage FORCE ROW LEVEL SECURITY;


--
-- Name: pagamentos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pagamentos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    evento_id uuid,
    appointment_id uuid,
    patient_id uuid,
    valor numeric(12,2) NOT NULL,
    forma_pagamento text,
    status text DEFAULT 'paid'::text NOT NULL,
    pago_em date,
    observacoes text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.pagamentos FORCE ROW LEVEL SECURITY;


--
-- Name: pain_map_points; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pain_map_points (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    pain_map_id uuid NOT NULL,
    x_coordinate numeric(10,4),
    y_coordinate numeric(10,4),
    intensity integer,
    region text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    organization_id uuid,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.pain_map_points FORCE ROW LEVEL SECURITY;


--
-- Name: pain_maps; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pain_maps (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid,
    evolution_id uuid,
    body_region text,
    pain_level integer,
    color_code text,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.pain_maps FORCE ROW LEVEL SECURITY;


--
-- Name: participantes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.participantes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    evento_id uuid NOT NULL,
    nome text NOT NULL,
    contato text,
    instagram text,
    segue_perfil boolean DEFAULT false NOT NULL,
    observacoes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.participantes FORCE ROW LEVEL SECURITY;


--
-- Name: partner_companies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.partner_companies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    name text NOT NULL,
    contact text,
    email text,
    phone text,
    benefits text,
    notes text,
    is_active boolean DEFAULT true,
    deleted_at timestamp without time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: partnerships; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.partnerships (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    name character varying(150) NOT NULL,
    description text,
    student_session_fee numeric(10,2) DEFAULT 160.00 NOT NULL,
    professor_pays boolean DEFAULT false NOT NULL,
    professor_session_fee numeric(10,2) DEFAULT 0.00 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: pathologies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pathologies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    medical_record_id uuid NOT NULL,
    name character varying(200) NOT NULL,
    icd_code character varying(20),
    status public.pathology_status DEFAULT 'active'::public.pathology_status,
    diagnosed_at date,
    treated_at date,
    notes text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    organization_id uuid,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.pathologies FORCE ROW LEVEL SECURITY;


--
-- Name: pathology_required_measurements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pathology_required_measurements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    pathology_name text NOT NULL,
    measurement_name text NOT NULL,
    measurement_unit text,
    alert_level text,
    instructions text,
    organization_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE ONLY public.pathology_required_measurements FORCE ROW LEVEL SECURITY;


--
-- Name: patient_achievements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_achievements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    type text NOT NULL,
    title text NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: patient_adherence_predictions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_adherence_predictions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    prediction_date timestamp without time zone DEFAULT now() NOT NULL,
    adherence_score integer,
    dropout_risk integer,
    risk_factors jsonb DEFAULT '[]'::jsonb,
    suggested_action text,
    status text DEFAULT 'active'::text,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: patient_challenges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_challenges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    challenge_id uuid NOT NULL,
    progress jsonb DEFAULT '{}'::jsonb NOT NULL,
    progress_value numeric(10,2) DEFAULT 0 NOT NULL,
    completed boolean DEFAULT false NOT NULL,
    completed_at timestamp with time zone,
    claimed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: patient_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    file_name text NOT NULL,
    file_path text NOT NULL,
    file_type text,
    file_size bigint,
    category text DEFAULT 'outro'::text NOT NULL,
    description text,
    storage_url text,
    uploaded_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.patient_documents FORCE ROW LEVEL SECURITY;


--
-- Name: patient_evaluation_responses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_evaluation_responses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    patient_id uuid NOT NULL,
    form_id uuid NOT NULL,
    appointment_id uuid,
    responses jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    status text DEFAULT 'completed'::text NOT NULL,
    scheduled_for timestamp with time zone,
    started_at timestamp with time zone,
    completed_at timestamp with time zone
);

ALTER TABLE ONLY public.patient_evaluation_responses FORCE ROW LEVEL SECURITY;


--
-- Name: patient_exam_files; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_exam_files (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    file_path text NOT NULL,
    file_name text NOT NULL,
    file_type text,
    file_size bigint,
    storage_url text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.patient_exam_files FORCE ROW LEVEL SECURITY;


--
-- Name: patient_exams; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_exams (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    title text NOT NULL,
    exam_date timestamp with time zone,
    exam_type text,
    description text,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.patient_exams FORCE ROW LEVEL SECURITY;


--
-- Name: patient_exercise_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_exercise_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    exercise_id uuid,
    pain_level integer,
    difficulty integer,
    completed boolean DEFAULT true,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: patient_gamification; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_gamification (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    current_xp integer DEFAULT 0,
    level integer DEFAULT 1,
    current_streak integer DEFAULT 0,
    longest_streak integer DEFAULT 0,
    total_points integer DEFAULT 0,
    last_activity_date timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    organization_id uuid,
    total_badges integer DEFAULT 0
);

ALTER TABLE ONLY public.patient_gamification FORCE ROW LEVEL SECURITY;


--
-- Name: patient_goal_tracking; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_goal_tracking (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    goal_title text NOT NULL,
    goal_description text,
    goal_category text NOT NULL,
    target_value numeric(10,2),
    current_value numeric(10,2),
    initial_value numeric(10,2),
    unit text,
    target_date date,
    status text NOT NULL,
    progress_percentage numeric(5,2),
    achieved_at timestamp with time zone,
    achievement_milestone text,
    related_pathology text,
    associated_plan_id text,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.patient_goal_tracking FORCE ROW LEVEL SECURITY;


--
-- Name: patient_goals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_goals (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    description text NOT NULL,
    target_date timestamp without time zone,
    status text DEFAULT 'em_andamento'::text NOT NULL,
    priority text DEFAULT 'media'::text,
    achieved_at timestamp without time zone,
    metadata jsonb,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    icf_class text,
    CONSTRAINT patient_goals_icf_class_chk CHECK (((icf_class IS NULL) OR (icf_class = ANY (ARRAY['sintoma'::text, 'funcao_estrutura'::text, 'atividade_participacao'::text, 'nao_classificavel'::text]))))
);

ALTER TABLE ONLY public.patient_goals FORCE ROW LEVEL SECURITY;


--
-- Name: patient_home_exercises; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_home_exercises (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    exercise_id uuid NOT NULL,
    metrics jsonb DEFAULT '{}'::jsonb NOT NULL,
    video_clipe_url text,
    status text DEFAULT 'private'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: patient_insights; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_insights (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    insight_type text NOT NULL,
    insight_text text NOT NULL,
    confidence_score numeric(5,4),
    related_metric text,
    metric_value numeric(10,2),
    comparison_value numeric(10,2),
    comparison_benchmark_id uuid,
    is_acknowledged boolean DEFAULT false NOT NULL,
    acknowledged_at timestamp with time zone,
    acknowledged_by text,
    action_taken text,
    actioned_at timestamp with time zone,
    actioned_by text,
    expires_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.patient_insights FORCE ROW LEVEL SECURITY;


--
-- Name: patient_lifecycle_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_lifecycle_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    event_type text NOT NULL,
    event_date date NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    notes text,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.patient_lifecycle_events FORCE ROW LEVEL SECURITY;


--
-- Name: patient_longitudinal_summary; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_longitudinal_summary (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    cluster_id text,
    ai_risk_level text DEFAULT 'low'::text,
    predicted_recovery_weeks integer,
    confidence_score numeric(5,2),
    adherence_score numeric(5,2),
    last_ai_assessment_at timestamp without time zone,
    metadata jsonb,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: patient_medical_returns; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_medical_returns (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    doctor_name text,
    doctor_phone text,
    return_date date,
    return_period text,
    notes text,
    report_done boolean DEFAULT false,
    report_sent boolean DEFAULT false,
    created_by text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    request_attachment_url text
);

ALTER TABLE ONLY public.patient_medical_returns FORCE ROW LEVEL SECURITY;


--
-- Name: patient_objective_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_objective_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    objective_id uuid NOT NULL,
    prioridade integer DEFAULT 2 NOT NULL,
    notas text,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_sensitive boolean DEFAULT false NOT NULL
);

ALTER TABLE ONLY public.patient_objective_assignments FORCE ROW LEVEL SECURITY;


--
-- Name: patient_objectives; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_objectives (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    nome text NOT NULL,
    descricao text,
    categoria text,
    ativo boolean DEFAULT true NOT NULL,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.patient_objectives FORCE ROW LEVEL SECURITY;


--
-- Name: patient_outcome_measures; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_outcome_measures (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    measure_type text NOT NULL,
    measure_name text NOT NULL,
    score numeric(10,2) NOT NULL,
    normalized_score numeric(10,2),
    min_score numeric(10,2),
    max_score numeric(10,2),
    measurement_date date DEFAULT CURRENT_DATE NOT NULL,
    body_part text,
    context text,
    notes text,
    recorded_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.patient_outcome_measures FORCE ROW LEVEL SECURITY;


--
-- Name: patient_packages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_packages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    name character varying(100) NOT NULL,
    total_sessions integer NOT NULL,
    used_sessions integer DEFAULT 0 NOT NULL,
    remaining_sessions integer NOT NULL,
    price numeric(10,2),
    status public.package_status DEFAULT 'active'::public.package_status,
    purchased_at timestamp without time zone DEFAULT now() NOT NULL,
    expires_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    organization_id uuid,
    package_template_id uuid,
    payment_method text,
    last_used_at timestamp with time zone,
    created_by text,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    package_id uuid,
    amount_paid numeric,
    expiry_date date,
    notes text,
    financial_record_id text,
    purchase_date timestamp with time zone DEFAULT now()
);

ALTER TABLE ONLY public.patient_packages FORCE ROW LEVEL SECURITY;


--
-- Name: patient_pathologies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_pathologies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    name text NOT NULL,
    description text,
    diagnosed_at timestamp without time zone,
    status text DEFAULT 'ativo'::text NOT NULL,
    is_primary boolean DEFAULT false,
    icd_code text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    severity text,
    affected_region text,
    treated_at date,
    created_by text
);

ALTER TABLE ONLY public.patient_pathologies FORCE ROW LEVEL SECURITY;


--
-- Name: patient_photos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_photos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    professional_id uuid,
    photo_type character varying(50) DEFAULT 'clinical'::character varying NOT NULL,
    r2_key text NOT NULL,
    file_name character varying(500),
    file_size integer,
    mime_type character varying(100) DEFAULT 'image/jpeg'::character varying,
    session_id uuid,
    body_region character varying(100),
    side character varying(10),
    notes text,
    tags text[] DEFAULT '{}'::text[],
    series_id uuid,
    series_order integer DEFAULT 1,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    comparison_group_title character varying(160)
);

ALTER TABLE ONLY public.patient_photos FORCE ROW LEVEL SECURITY;


--
-- Name: patient_portal_users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_portal_users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    phone text NOT NULL,
    otp_code text,
    otp_expires_at timestamp with time zone,
    patient_id uuid,
    organization_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: patient_predictions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_predictions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    prediction_type text NOT NULL,
    prediction_date timestamp with time zone DEFAULT now() NOT NULL,
    features jsonb DEFAULT '{}'::jsonb NOT NULL,
    predicted_value numeric(10,2),
    predicted_class text,
    confidence_score numeric(10,4) DEFAULT 0 NOT NULL,
    confidence_interval jsonb,
    target_date timestamp with time zone,
    timeframe_days integer,
    model_version text DEFAULT 'custom'::text NOT NULL,
    model_name text,
    is_active boolean DEFAULT true NOT NULL,
    milestones jsonb DEFAULT '[]'::jsonb NOT NULL,
    risk_factors jsonb DEFAULT '[]'::jsonb NOT NULL,
    treatment_recommendations jsonb DEFAULT '{}'::jsonb NOT NULL,
    similar_cases jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.patient_predictions FORCE ROW LEVEL SECURITY;


--
-- Name: patient_protocols; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_protocols (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    protocol_id uuid NOT NULL,
    professional_id text NOT NULL,
    start_date date DEFAULT CURRENT_DATE NOT NULL,
    end_date date,
    status public.patient_protocol_status DEFAULT 'active'::public.patient_protocol_status NOT NULL,
    progress integer DEFAULT 0 NOT NULL,
    current_phase character varying(250),
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    CONSTRAINT patient_protocols_progress_check CHECK (((progress >= 0) AND (progress <= 100)))
);


--
-- Name: patient_self_assessments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_self_assessments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    assessment_type text NOT NULL,
    question text NOT NULL,
    response text,
    numeric_value numeric(10,2),
    received_via text DEFAULT 'whatsapp'::text NOT NULL,
    sent_at timestamp with time zone,
    responded_at timestamp with time zone,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.patient_self_assessments FORCE ROW LEVEL SECURITY;


--
-- Name: patient_session_metrics; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_session_metrics (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    session_id uuid,
    session_date timestamp with time zone DEFAULT now() NOT NULL,
    session_number integer,
    pain_level_before numeric(10,2),
    functional_score_before numeric(10,2),
    mood_before text,
    duration_minutes integer,
    treatment_type text,
    techniques_used jsonb,
    areas_treated jsonb,
    pain_level_after numeric(10,2),
    functional_score_after numeric(10,2),
    mood_after text,
    patient_satisfaction numeric(10,2),
    pain_reduction numeric(10,2),
    functional_improvement numeric(10,2),
    notes text,
    therapist_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.patient_session_metrics FORCE ROW LEVEL SECURITY;


--
-- Name: patient_streaks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_streaks (
    patient_id uuid NOT NULL,
    current_streak integer DEFAULT 0 NOT NULL,
    longest_streak integer DEFAULT 0 NOT NULL,
    last_activity_date date,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: patient_surgeries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_surgeries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    surgery_name text NOT NULL,
    surgery_date date,
    surgeon_name text,
    hospital text,
    post_op_protocol text,
    surgery_type text,
    affected_side text,
    complications text,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by text
);

ALTER TABLE ONLY public.patient_surgeries FORCE ROW LEVEL SECURITY;


--
-- Name: patient_videos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_videos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    professional_id uuid,
    video_type character varying(50) DEFAULT 'clinical'::character varying NOT NULL,
    r2_key text NOT NULL,
    file_name character varying(500),
    file_size integer,
    mime_type character varying(100) DEFAULT 'video/mp4'::character varying,
    duration_seconds integer,
    session_id uuid,
    body_region character varying(100),
    notes text,
    tags text[] DEFAULT '{}'::text[],
    thumbnail_r2_key text,
    status character varying(30) DEFAULT 'ready'::character varying,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE ONLY public.patient_videos FORCE ROW LEVEL SECURITY;


--
-- Name: patients; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patients (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    full_name character varying(150) NOT NULL,
    cpf character varying(14),
    gender public.gender,
    phone character varying(20),
    email character varying(255),
    photo_url text,
    profession character varying(100),
    organization_id uuid,
    notes text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    date_of_birth date,
    archived boolean DEFAULT false NOT NULL,
    weight double precision,
    address jsonb,
    phone_secondary character varying(20),
    rg character varying(20),
    incomplete_registration boolean DEFAULT false NOT NULL,
    consent_data boolean DEFAULT true,
    emergency_contact jsonb,
    insurance jsonb,
    observations text,
    consent_image boolean DEFAULT false,
    blood_type character varying(10),
    marital_status character varying(50),
    height_cm numeric(6,2),
    weight_kg numeric(6,2),
    origin character varying(100),
    session_value numeric(10,2),
    referred_by character varying(150),
    education_level character varying(100),
    professional_name character varying(150),
    user_id text,
    profile_id uuid,
    professional_id uuid,
    main_condition text,
    progress integer DEFAULT 0,
    is_active boolean DEFAULT true NOT NULL,
    status character varying(100) DEFAULT 'Inicial'::character varying,
    alerts jsonb DEFAULT '[]'::jsonb,
    nickname text,
    social_name text,
    deleted_at timestamp without time zone,
    care_profiles text[] DEFAULT ARRAY[]::text[] NOT NULL,
    sports_practiced text[] DEFAULT ARRAY[]::text[] NOT NULL,
    therapy_focuses text[] DEFAULT ARRAY[]::text[] NOT NULL,
    payer_model character varying(50),
    partner_company_name character varying(150),
    primary_professional_id uuid,
    ai_preferences jsonb DEFAULT '{}'::jsonb,
    contact_id uuid,
    sessions_completed integer DEFAULT 0,
    total_appointments integer DEFAULT 0,
    open_balance numeric(10,2) DEFAULT '0'::numeric,
    last_appointment_date date,
    next_appointment_date date,
    version integer DEFAULT 1 NOT NULL,
    allergies_general text[] DEFAULT '{}'::text[] NOT NULL,
    allergies_medicines text[] DEFAULT '{}'::text[] NOT NULL,
    medications_in_use text[] DEFAULT '{}'::text[] NOT NULL,
    pathologies_active text[] DEFAULT '{}'::text[] NOT NULL,
    partnership_id uuid,
    partnership_role character varying(50)
);

ALTER TABLE ONLY public.patients FORCE ROW LEVEL SECURITY;


--
-- Name: payment_methods; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payment_methods (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    name character varying(255) NOT NULL,
    type character varying(50) DEFAULT 'geral'::character varying,
    fee_percentage numeric(5,2) DEFAULT '0'::numeric,
    payout_days integer DEFAULT 0,
    is_active boolean DEFAULT true,
    deleted_at timestamp without time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: payments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    event_id uuid,
    appointment_id uuid,
    patient_id uuid,
    amount numeric(12,2) NOT NULL,
    payment_method text,
    status text DEFAULT 'paid'::text NOT NULL,
    paid_at date,
    notes text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    deleted_at timestamp without time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: physical_examinations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.physical_examinations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    record_date date DEFAULT CURRENT_DATE NOT NULL,
    created_by text,
    vital_signs jsonb DEFAULT '{}'::jsonb NOT NULL,
    general_appearance text,
    heent text,
    cardiovascular text,
    respiratory text,
    gastrointestinal text,
    musculoskeletal text,
    neurological text,
    integumentary text,
    psychological text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.physical_examinations FORCE ROW LEVEL SECURITY;


--
-- Name: pre_registration_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pre_registration_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    name text NOT NULL,
    description text,
    token text NOT NULL,
    is_active boolean DEFAULT true,
    max_uses integer,
    current_uses integer DEFAULT 0,
    expires_at timestamp with time zone,
    required_fields text[] DEFAULT '{}'::text[],
    optional_fields text[] DEFAULT '{}'::text[],
    ui_style jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: pre_registrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pre_registrations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    token_id uuid,
    organization_id uuid NOT NULL,
    name text NOT NULL,
    email text,
    phone text,
    birth_date date,
    address text,
    notes text,
    status text DEFAULT 'pendente'::text,
    additional_data jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: precadastro_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.precadastro_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    nome text NOT NULL,
    descricao text,
    token text NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    max_usos integer,
    usos_atuais integer DEFAULT 0 NOT NULL,
    expires_at timestamp with time zone,
    campos_obrigatorios text[] DEFAULT ARRAY['nome'::text, 'email'::text] NOT NULL,
    campos_opcionais text[] DEFAULT ARRAY['telefone'::text] NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    ui_style jsonb DEFAULT '{}'::jsonb NOT NULL
);

ALTER TABLE ONLY public.precadastro_tokens FORCE ROW LEVEL SECURITY;


--
-- Name: precadastros; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.precadastros (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    token_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    nome text NOT NULL,
    email text,
    telefone text,
    data_nascimento date,
    endereco text,
    observacoes text,
    status text DEFAULT 'pendente'::text NOT NULL,
    converted_at timestamp with time zone,
    patient_id uuid,
    dados_adicionais jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.precadastros FORCE ROW LEVEL SECURITY;


--
-- Name: prescribed_exercises; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prescribed_exercises (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    exercise_id uuid,
    frequency text,
    sets integer DEFAULT 3 NOT NULL,
    reps integer DEFAULT 10 NOT NULL,
    duration integer,
    notes text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.prescribed_exercises FORCE ROW LEVEL SECURITY;


--
-- Name: prestadores; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prestadores (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    evento_id text NOT NULL,
    nome text NOT NULL,
    contato text,
    cpf_cnpj text,
    valor_acordado numeric(12,2) DEFAULT 0 NOT NULL,
    status_pagamento text DEFAULT 'PENDENTE'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id text,
    email text NOT NULL,
    full_name text,
    role text DEFAULT 'authenticated'::text,
    organization_id uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    birth_date date,
    phone character varying(20),
    crefito character varying(50),
    specialties jsonb,
    bio text,
    avatar_url text,
    address jsonb,
    is_active boolean DEFAULT true,
    email_verified boolean DEFAULT false,
    preferences jsonb,
    name character varying(255),
    slug character varying(100),
    is_public boolean DEFAULT false NOT NULL,
    specialty text,
    public_services jsonb DEFAULT '[]'::jsonb NOT NULL,
    roles text[] DEFAULT '{}'::text[],
    gender text
);

ALTER TABLE ONLY public.profiles FORCE ROW LEVEL SECURITY;


--
-- Name: projects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.projects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    title text NOT NULL,
    description text,
    status text DEFAULT 'active'::text NOT NULL,
    start_date date,
    end_date date,
    created_by uuid NOT NULL,
    manager_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.projects FORCE ROW LEVEL SECURITY;


--
-- Name: protocol_exercises; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.protocol_exercises (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    protocol_id uuid NOT NULL,
    exercise_id uuid NOT NULL,
    phase_week_start integer NOT NULL,
    phase_week_end integer,
    sets_recommended integer,
    reps_recommended integer,
    duration_seconds integer,
    frequency_per_week integer,
    progression_notes text,
    order_index integer DEFAULT 0,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    organization_id uuid
);

ALTER TABLE ONLY public.protocol_exercises FORCE ROW LEVEL SECURITY;


--
-- Name: public_booking_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.public_booking_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    profile_id uuid,
    profile_user_id text,
    slug text NOT NULL,
    professional_name text,
    requested_date date NOT NULL,
    requested_time character varying(10) NOT NULL,
    patient_name text NOT NULL,
    patient_phone text NOT NULL,
    patient_email text,
    notes text,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.public_booking_requests FORCE ROW LEVEL SECURITY;


--
-- Name: push_subscriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.push_subscriptions (
    id text DEFAULT md5(((random())::text || (clock_timestamp())::text)) NOT NULL,
    user_id text NOT NULL,
    organization_id text,
    endpoint text NOT NULL,
    p256dh text,
    auth text,
    device_info jsonb,
    active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    expo_push_token text
);

ALTER TABLE ONLY public.push_subscriptions FORCE ROW LEVEL SECURITY;


--
-- Name: push_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.push_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id text NOT NULL,
    expo_push_token character varying(255) NOT NULL,
    device_name character varying(100),
    device_type character varying(50),
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: TABLE push_tokens; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.push_tokens IS 'Stores Expo Push Notification tokens for users';


--
-- Name: COLUMN push_tokens.expo_push_token; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.push_tokens.expo_push_token IS 'Expo Push Token (ExponentPushToken[xxx])';


--
-- Name: quest_definitions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.quest_definitions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    description text,
    xp_reward integer DEFAULT 0 NOT NULL,
    points_reward integer DEFAULT 0 NOT NULL,
    icon text,
    category text DEFAULT 'daily'::text NOT NULL,
    difficulty text DEFAULT 'easy'::text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    repeat_interval text DEFAULT 'daily'::text NOT NULL,
    requirements jsonb DEFAULT '{}'::jsonb NOT NULL,
    code text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: rate_limits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rate_limits (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    key text NOT NULL,
    count integer DEFAULT 1,
    window_start bigint,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: recibos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recibos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    numero_recibo bigint NOT NULL,
    patient_id uuid,
    valor numeric(12,2) DEFAULT 0 NOT NULL,
    valor_extenso text,
    referente text,
    data_emissao date DEFAULT CURRENT_DATE NOT NULL,
    emitido_por text,
    cpf_cnpj_emitente text,
    assinado boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    whatsapp_sent_at timestamp with time zone
);

ALTER TABLE ONLY public.recibos FORCE ROW LEVEL SECURITY;


--
-- Name: recurring_series; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recurring_series (
    id text DEFAULT md5(((random())::text || (clock_timestamp())::text)) NOT NULL,
    organization_id text NOT NULL,
    patient_id text NOT NULL,
    therapist_id text,
    recurrence_type text DEFAULT 'weekly'::text NOT NULL,
    recurrence_interval integer DEFAULT 1 NOT NULL,
    recurrence_days_of_week jsonb,
    appointment_date date NOT NULL,
    appointment_time time without time zone NOT NULL,
    duration integer,
    appointment_type text,
    notes text,
    auto_confirm boolean DEFAULT false NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    canceled_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.recurring_series FORCE ROW LEVEL SECURITY;


--
-- Name: referral_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referral_codes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid,
    code text NOT NULL,
    max_uses integer,
    uses integer DEFAULT 0 NOT NULL,
    last_used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    reward_type text,
    reward_value numeric,
    expires_at timestamp with time zone
);

ALTER TABLE ONLY public.referral_codes FORCE ROW LEVEL SECURITY;


--
-- Name: referral_redemptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referral_redemptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    referral_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    referrer_patient_id uuid,
    new_patient_id uuid,
    redeemed_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.referral_redemptions FORCE ROW LEVEL SECURITY;


--
-- Name: revenue_forecasts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.revenue_forecasts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    forecast_date date NOT NULL,
    predicted_revenue numeric(12,2) DEFAULT 0 NOT NULL,
    actual_revenue numeric(12,2),
    predicted_appointments integer DEFAULT 0 NOT NULL,
    actual_appointments integer,
    confidence_interval_low numeric(12,2) DEFAULT 0 NOT NULL,
    confidence_interval_high numeric(12,2) DEFAULT 0 NOT NULL,
    factors jsonb DEFAULT '{}'::jsonb NOT NULL,
    model_version text DEFAULT 'v1'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.revenue_forecasts FORCE ROW LEVEL SECURITY;


--
-- Name: rooms; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rooms (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    name character varying(100) NOT NULL,
    capacity integer DEFAULT 1,
    is_active boolean DEFAULT true,
    working_hours text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.rooms FORCE ROW LEVEL SECURITY;


--
-- Name: salas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.salas (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    nome text NOT NULL,
    capacidade integer DEFAULT 1 NOT NULL,
    descricao text,
    cor text,
    ativo boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.salas FORCE ROW LEVEL SECURITY;


--
-- Name: satisfaction_surveys; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.satisfaction_surveys (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid,
    appointment_id uuid,
    therapist_id text,
    nps_score integer,
    q_care_quality integer,
    q_professionalism integer,
    q_facility_cleanliness integer,
    q_scheduling_ease integer,
    q_communication integer,
    comments text,
    suggestions text,
    sent_at timestamp with time zone DEFAULT now() NOT NULL,
    responded_at timestamp with time zone,
    response_time_hours numeric(6,2),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    ai_sentiment text,
    ai_summary text,
    ai_urgency_alert boolean DEFAULT false
);

ALTER TABLE ONLY public.satisfaction_surveys FORCE ROW LEVEL SECURITY;


--
-- Name: schedule_booking_window; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.schedule_booking_window (
    id text DEFAULT md5(((random())::text || (clock_timestamp())::text)) NOT NULL,
    organization_id text NOT NULL,
    min_advance_days integer DEFAULT 0 NOT NULL,
    max_advance_days integer DEFAULT 60 NOT NULL,
    same_day_booking boolean DEFAULT true NOT NULL,
    online_booking boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.schedule_booking_window FORCE ROW LEVEL SECURITY;


--
-- Name: schedule_capacity; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.schedule_capacity (
    id text DEFAULT md5(((random())::text || (clock_timestamp())::text)) NOT NULL,
    organization_id text NOT NULL,
    day_of_week integer NOT NULL,
    start_time time without time zone NOT NULL,
    end_time time without time zone NOT NULL,
    max_patients integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    appointment_type_id text,
    CONSTRAINT schedule_capacity_day_of_week_check CHECK (((day_of_week >= 0) AND (day_of_week <= 6))),
    CONSTRAINT schedule_capacity_max_patients_check CHECK ((max_patients >= 1))
);

ALTER TABLE ONLY public.schedule_capacity FORCE ROW LEVEL SECURITY;


--
-- Name: schedule_no_show_policy; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.schedule_no_show_policy (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id text NOT NULL,
    threshold_count integer DEFAULT 3 NOT NULL,
    window_days integer DEFAULT 90 NOT NULL,
    action text DEFAULT 'warn'::text NOT NULL,
    suspend_days integer DEFAULT 0 NOT NULL,
    charge_fee boolean DEFAULT false NOT NULL,
    fee_amount numeric(10,2) DEFAULT 0 NOT NULL,
    notify_admin boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT schedule_no_show_policy_action_check CHECK ((action = ANY (ARRAY['warn'::text, 'block_online'::text, 'suspend'::text, 'charge'::text]))),
    CONSTRAINT schedule_no_show_policy_suspend_days_check CHECK (((suspend_days >= 0) AND (suspend_days <= 365))),
    CONSTRAINT schedule_no_show_policy_threshold_count_check CHECK (((threshold_count >= 1) AND (threshold_count <= 20))),
    CONSTRAINT schedule_no_show_policy_window_days_check CHECK (((window_days >= 7) AND (window_days <= 365)))
);


--
-- Name: schedule_slot_config; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.schedule_slot_config (
    id text DEFAULT md5(((random())::text || (clock_timestamp())::text)) NOT NULL,
    organization_id text NOT NULL,
    slot_interval_minutes integer DEFAULT 30 NOT NULL,
    alignment_type text DEFAULT 'fixed'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.schedule_slot_config FORCE ROW LEVEL SECURITY;


--
-- Name: scheduling_notification_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.scheduling_notification_settings (
    id text DEFAULT md5(((random())::text || (clock_timestamp())::text)) NOT NULL,
    organization_id text NOT NULL,
    enable_reminders boolean DEFAULT true,
    reminder_hours_before integer DEFAULT 24,
    enable_confirmation boolean DEFAULT true,
    send_confirmation_email boolean DEFAULT true,
    send_confirmation_whatsapp boolean DEFAULT true,
    send_reminder_24h boolean DEFAULT true,
    send_reminder_2h boolean DEFAULT true,
    send_cancellation_notice boolean DEFAULT true,
    custom_confirmation_message text,
    custom_reminder_message text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.scheduling_notification_settings FORCE ROW LEVEL SECURITY;


--
-- Name: schema_migration_ledger; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.schema_migration_ledger (
    migration_key text NOT NULL,
    checksum text NOT NULL,
    applied_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_by text DEFAULT CURRENT_USER NOT NULL,
    notes text
);


--
-- Name: security_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.security_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    user_id text NOT NULL,
    event_type text NOT NULL,
    severity text DEFAULT 'info'::text NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.security_events FORCE ROW LEVEL SECURITY;


--
-- Name: servicos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.servicos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    nome text NOT NULL,
    descricao text,
    duracao integer DEFAULT 60 NOT NULL,
    valor numeric(10,2),
    cor text,
    ativo boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.servicos FORCE ROW LEVEL SECURITY;


--
-- Name: session_archive_runs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session_archive_runs (
    id bigint NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    finished_at timestamp with time zone,
    trigger character varying(32) DEFAULT 'cron'::character varying NOT NULL,
    window_start timestamp with time zone NOT NULL,
    window_end timestamp with time zone NOT NULL,
    rows_eligible integer DEFAULT 0 NOT NULL,
    rows_sent integer DEFAULT 0 NOT NULL,
    rows_marked integer DEFAULT 0 NOT NULL,
    status character varying(16) DEFAULT 'running'::character varying NOT NULL,
    error_message text,
    metadata jsonb DEFAULT '{}'::jsonb,
    CONSTRAINT session_archive_runs_status_check CHECK (((status)::text = ANY ((ARRAY['running'::character varying, 'success'::character varying, 'partial'::character varying, 'failed'::character varying])::text[]))),
    CONSTRAINT session_archive_runs_trigger_check CHECK (((trigger)::text = ANY ((ARRAY['cron'::character varying, 'manual'::character varying, 'backfill'::character varying])::text[])))
);


--
-- Name: TABLE session_archive_runs; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.session_archive_runs IS 'Audit log das execucoes do pipeline R2 archive. Retencao indeterminada.';


--
-- Name: session_archive_runs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.session_archive_runs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: session_archive_runs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.session_archive_runs_id_seq OWNED BY public.session_archive_runs.id;


--
-- Name: session_attachments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session_attachments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid,
    patient_id uuid NOT NULL,
    file_name character varying(255) NOT NULL,
    original_name character varying(255),
    file_url text NOT NULL,
    thumbnail_url text,
    file_type public.file_type DEFAULT 'other'::public.file_type,
    mime_type character varying(100),
    category public.file_category DEFAULT 'other'::public.file_category,
    size_bytes integer,
    description text,
    uploaded_by uuid,
    uploaded_at timestamp without time zone DEFAULT now() NOT NULL,
    organization_id uuid
);

ALTER TABLE ONLY public.session_attachments FORCE ROW LEVEL SECURITY;


--
-- Name: session_package_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session_package_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    name text NOT NULL,
    description text,
    sessions_count integer NOT NULL,
    price numeric(12,2) NOT NULL,
    validity_days integer DEFAULT 365 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.session_package_templates FORCE ROW LEVEL SECURITY;


--
-- Name: session_packages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session_packages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    name character varying(120) NOT NULL,
    description text,
    total_sessions integer NOT NULL,
    price numeric(10,2) NOT NULL,
    price_per_session numeric(10,2) GENERATED ALWAYS AS ((price / (total_sessions)::numeric)) STORED,
    valid_days integer DEFAULT 365,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT session_packages_total_sessions_check CHECK ((total_sessions > 0))
);

ALTER TABLE ONLY public.session_packages FORCE ROW LEVEL SECURITY;


--
-- Name: session_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    therapist_id uuid,
    name character varying(200) NOT NULL,
    description text,
    is_global boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    body_html text,
    category character varying(50)
);

ALTER TABLE ONLY public.session_templates FORCE ROW LEVEL SECURITY;


--
-- Name: sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    appointment_id uuid,
    therapist_id uuid,
    organization_id uuid,
    session_number integer,
    date timestamp without time zone DEFAULT now() NOT NULL,
    duration_minutes integer,
    status public.session_status DEFAULT 'draft'::public.session_status NOT NULL,
    last_auto_save_at timestamp without time zone,
    finalized_at timestamp without time zone,
    finalized_by uuid,
    replicated_from_id uuid,
    pdf_url text,
    pdf_generated_at timestamp without time zone,
    required_tests jsonb,
    alerts_acknowledged boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    protocol_name text DEFAULT ''::text NOT NULL,
    body_part text DEFAULT ''::text NOT NULL,
    side text DEFAULT 'RIGHT'::text NOT NULL,
    raw_force_data jsonb DEFAULT '[]'::jsonb NOT NULL,
    peak_force double precision DEFAULT 0 NOT NULL,
    avg_force double precision DEFAULT 0 NOT NULL,
    duration double precision DEFAULT 0 NOT NULL,
    rate_of_force_development double precision DEFAULT 0 NOT NULL,
    sensitivity integer DEFAULT 3 NOT NULL,
    notes text DEFAULT ''::text NOT NULL,
    device_model text,
    device_firmware text,
    device_battery integer,
    sample_rate integer,
    measurement_mode text,
    is_simulated boolean DEFAULT false NOT NULL,
    repetitions integer,
    total_reps integer,
    avg_peak_force double precision,
    peak_force_nkg double precision,
    body_weight double precision,
    rfd_50 double precision,
    rfd_100 double precision,
    rfd_200 double precision,
    peak_force_n double precision,
    time_to_peak double precision,
    deleted_at timestamp without time zone,
    is_edited boolean DEFAULT false NOT NULL,
    last_edited_by uuid,
    edit_reason text,
    observacao text,
    pain_scale smallint,
    procedures jsonb DEFAULT '[]'::jsonb NOT NULL,
    exercises jsonb DEFAULT '[]'::jsonb NOT NULL,
    measurements jsonb DEFAULT '[]'::jsonb NOT NULL,
    home_exercises jsonb DEFAULT '[]'::jsonb NOT NULL,
    contact_id uuid,
    version integer DEFAULT 1 NOT NULL,
    archived_at timestamp with time zone,
    last_edited_device_id character varying(120),
    blocks jsonb DEFAULT '[]'::jsonb NOT NULL,
    observacao_ydoc bytea,
    observacao_tsv tsvector GENERATED ALWAYS AS (to_tsvector('portuguese'::regconfig, COALESCE(observacao, ''::text))) STORED,
    CONSTRAINT sessions_pain_scale_check CHECK (((pain_scale IS NULL) OR ((pain_scale >= 0) AND (pain_scale <= 10))))
);

ALTER TABLE ONLY public.sessions FORCE ROW LEVEL SECURITY;


--
-- Name: COLUMN sessions.archived_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.sessions.archived_at IS 'LGPD S6.2 - timestamp do envio ao Pipeline R2 Iceberg. NULL = ainda quente.';


--
-- Name: shop_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.shop_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code text,
    name text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    cost integer DEFAULT 0 NOT NULL,
    type text DEFAULT 'consumable'::text NOT NULL,
    icon text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: staff_blocks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.staff_blocks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    therapist_id text NOT NULL,
    block_date date NOT NULL,
    start_time time without time zone,
    end_time time without time zone,
    reason text DEFAULT 'folga'::text NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: staff_performance_metrics; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.staff_performance_metrics (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    therapist_id uuid NOT NULL,
    metric_date date NOT NULL,
    total_appointments integer DEFAULT 0 NOT NULL,
    completed_appointments integer DEFAULT 0 NOT NULL,
    cancelled_appointments integer DEFAULT 0 NOT NULL,
    no_show_appointments integer DEFAULT 0 NOT NULL,
    average_session_duration numeric(10,2),
    patient_satisfaction_avg numeric(10,2),
    revenue_generated numeric(12,2) DEFAULT 0 NOT NULL,
    new_patients integer DEFAULT 0 NOT NULL,
    returning_patients integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.staff_performance_metrics FORCE ROW LEVEL SECURITY;


--
-- Name: staff_schedules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.staff_schedules (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    therapist_id text NOT NULL,
    weekday smallint NOT NULL,
    start_time time without time zone NOT NULL,
    end_time time without time zone NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT staff_schedules_weekday_check CHECK (((weekday >= 0) AND (weekday <= 6)))
);


--
-- Name: standardized_test_results; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.standardized_test_results (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    test_type text NOT NULL,
    test_name text NOT NULL,
    score numeric(10,2) DEFAULT 0 NOT NULL,
    max_score numeric(10,2) DEFAULT 0 NOT NULL,
    interpretation text,
    answers jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_by text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    scale_name text,
    responses jsonb DEFAULT '{}'::jsonb NOT NULL,
    applied_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_by text,
    session_id uuid,
    notes text,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.standardized_test_results FORCE ROW LEVEL SECURITY;


--
-- Name: suppliers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.suppliers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    person_type text DEFAULT 'pj'::text NOT NULL,
    legal_name text NOT NULL,
    trade_name text,
    tax_id text,
    state_registration text,
    email text,
    phone text,
    mobile_phone text,
    address text,
    city text,
    state text,
    zip_code text,
    notes text,
    category text,
    is_active boolean DEFAULT true,
    deleted_at timestamp without time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: surgeries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.surgeries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    medical_record_id uuid NOT NULL,
    name character varying(200) NOT NULL,
    surgery_date date,
    surgeon character varying(150),
    hospital character varying(150),
    post_op_protocol text,
    notes text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    organization_id uuid,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.surgeries FORCE ROW LEVEL SECURITY;


--
-- Name: tarefa_comments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tarefa_comments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    tarefa_id uuid NOT NULL,
    author_id text NOT NULL,
    author_name character varying(255),
    content text NOT NULL,
    mentions text[] DEFAULT '{}'::text[] NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.tarefa_comments FORCE ROW LEVEL SECURITY;


--
-- Name: tarefa_notification_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tarefa_notification_log (
    tarefa_id uuid NOT NULL,
    kind text NOT NULL,
    sent_on date DEFAULT CURRENT_DATE NOT NULL,
    sent_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: tarefa_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tarefa_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    name character varying(255) NOT NULL,
    titulo character varying(500) NOT NULL,
    descricao text,
    tipo character varying(30) DEFAULT 'TAREFA'::character varying NOT NULL,
    prioridade character varying(20) DEFAULT 'MEDIA'::character varying NOT NULL,
    tags text[] DEFAULT '{}'::text[] NOT NULL,
    checklists jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.tarefa_templates FORCE ROW LEVEL SECURITY;


--
-- Name: tarefas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tarefas (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    created_by text NOT NULL,
    responsavel_id text,
    project_id uuid,
    parent_id uuid,
    titulo text NOT NULL,
    descricao text,
    status text DEFAULT 'A_FAZER'::text NOT NULL,
    prioridade text DEFAULT 'MEDIA'::text NOT NULL,
    tipo text DEFAULT 'TAREFA'::text NOT NULL,
    data_vencimento timestamp with time zone,
    start_date timestamp with time zone,
    completed_at timestamp with time zone,
    order_index integer DEFAULT 0 NOT NULL,
    tags text[] DEFAULT '{}'::text[] NOT NULL,
    checklists jsonb DEFAULT '[]'::jsonb NOT NULL,
    attachments jsonb DEFAULT '[]'::jsonb NOT NULL,
    task_references jsonb DEFAULT '[]'::jsonb NOT NULL,
    dependencies jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    requires_acknowledgment boolean DEFAULT false NOT NULL,
    acknowledgments jsonb DEFAULT '[]'::jsonb NOT NULL,
    board_id uuid,
    column_id uuid,
    label_ids uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    linked_entity_type character varying(50),
    linked_entity_id uuid,
    recurrence jsonb,
    recurrence_parent_id uuid,
    task_version integer DEFAULT 1 NOT NULL,
    CONSTRAINT tarefas_task_version_positive CHECK ((task_version > 0))
);

ALTER TABLE ONLY public.tarefas FORCE ROW LEVEL SECURITY;


--
-- Name: task_acknowledgments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_acknowledgments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    task_id uuid NOT NULL,
    user_id character varying NOT NULL,
    read_at timestamp without time zone,
    acknowledged_at timestamp without time zone,
    notes text,
    organization_id uuid,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.task_acknowledgments FORCE ROW LEVEL SECURITY;


--
-- Name: task_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    task_id uuid NOT NULL,
    user_id character varying NOT NULL,
    organization_id uuid,
    assigned_at timestamp without time zone DEFAULT now() NOT NULL,
    assigned_by character varying
);

ALTER TABLE ONLY public.task_assignments FORCE ROW LEVEL SECURITY;


--
-- Name: task_audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    task_id uuid NOT NULL,
    action character varying(100) NOT NULL,
    performed_by character varying NOT NULL,
    details jsonb,
    organization_id uuid,
    "timestamp" timestamp without time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.task_audit_logs FORCE ROW LEVEL SECURITY;


--
-- Name: task_boards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_boards (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title character varying(255) NOT NULL,
    description text,
    owner_id character varying NOT NULL,
    organization_id uuid,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.task_boards FORCE ROW LEVEL SECURITY;


--
-- Name: task_columns; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_columns (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    board_id uuid NOT NULL,
    title character varying(255) NOT NULL,
    "order" integer DEFAULT 0 NOT NULL,
    organization_id uuid,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.task_columns FORCE ROW LEVEL SECURITY;


--
-- Name: task_visibility; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_visibility (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    task_id uuid NOT NULL,
    role character varying(50),
    user_id character varying,
    can_view boolean DEFAULT true NOT NULL,
    organization_id uuid,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.task_visibility FORCE ROW LEVEL SECURITY;


--
-- Name: tasks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tasks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    column_id uuid NOT NULL,
    title character varying(255) NOT NULL,
    description text,
    priority public.task_priority DEFAULT 'medium'::public.task_priority,
    due_date timestamp without time zone,
    requires_acknowledgment boolean DEFAULT false NOT NULL,
    patient_id uuid,
    related_entity_id uuid,
    related_entity_type character varying,
    created_by character varying NOT NULL,
    organization_id uuid,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.tasks FORCE ROW LEVEL SECURITY;


--
-- Name: telemedicine_rooms; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.telemedicine_rooms (
    id text DEFAULT md5(((random())::text || (clock_timestamp())::text)) NOT NULL,
    organization_id text NOT NULL,
    patient_id text NOT NULL,
    therapist_id text,
    appointment_id text,
    room_code text NOT NULL,
    status text DEFAULT 'aguardando'::text NOT NULL,
    scheduled_at timestamp with time zone,
    started_at timestamp with time zone,
    ended_at timestamp with time zone,
    duration_minutes integer,
    recording_url text,
    meeting_provider text,
    meeting_url text,
    notas text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.telemedicine_rooms FORCE ROW LEVEL SECURITY;


--
-- Name: therapist_commissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.therapist_commissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    therapist_id text NOT NULL,
    commission_rate numeric(5,2) DEFAULT 40.00 NOT NULL,
    effective_from date DEFAULT CURRENT_DATE NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE ONLY public.therapist_commissions FORCE ROW LEVEL SECURITY;


--
-- Name: time_entries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.time_entries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id text NOT NULL,
    organization_id uuid NOT NULL,
    task_id uuid,
    patient_id uuid,
    project_id uuid,
    appointment_id uuid,
    description text DEFAULT ''::text NOT NULL,
    start_time timestamp with time zone NOT NULL,
    end_time timestamp with time zone,
    duration_seconds integer DEFAULT 0 NOT NULL,
    is_billable boolean DEFAULT true NOT NULL,
    hourly_rate numeric(10,2),
    total_value numeric(10,2),
    tags text[] DEFAULT '{}'::text[] NOT NULL,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.time_entries FORCE ROW LEVEL SECURITY;


--
-- Name: timer_drafts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.timer_drafts (
    user_id text NOT NULL,
    timer jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: transacoes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.transacoes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    user_id text,
    tipo text NOT NULL,
    valor numeric(12,2) NOT NULL,
    descricao text,
    status text DEFAULT 'pendente'::text NOT NULL,
    categoria text,
    stripe_payment_intent_id text,
    stripe_refund_id text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    dre_categoria character varying(100),
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.transacoes FORCE ROW LEVEL SECURITY;


--
-- Name: transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.transactions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    user_id text,
    type character varying(50) NOT NULL,
    amount numeric(10,2) NOT NULL,
    description text,
    status character varying(50) DEFAULT 'pending'::character varying,
    category character varying(100),
    dre_category character varying(100),
    stripe_payment_intent_id character varying(255),
    stripe_refund_id character varying(255),
    metadata jsonb DEFAULT '{}'::jsonb,
    deleted_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: treatment_cycles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.treatment_cycles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    therapist_id text,
    title text NOT NULL,
    description text,
    status text DEFAULT 'active'::text NOT NULL,
    start_date timestamp with time zone,
    end_date timestamp with time zone,
    goals jsonb DEFAULT '[]'::jsonb NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    report_url text
);


--
-- Name: treatment_plans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.treatment_plans (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    record_date date DEFAULT CURRENT_DATE NOT NULL,
    created_by text,
    diagnosis jsonb DEFAULT '[]'::jsonb NOT NULL,
    objectives jsonb DEFAULT '[]'::jsonb NOT NULL,
    procedures jsonb DEFAULT '[]'::jsonb NOT NULL,
    exercises jsonb DEFAULT '[]'::jsonb NOT NULL,
    recommendations jsonb DEFAULT '[]'::jsonb NOT NULL,
    follow_up_date date,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.treatment_plans FORCE ROW LEVEL SECURITY;


--
-- Name: treatment_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.treatment_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    organization_id uuid,
    therapist_id text,
    appointment_id text,
    session_date date DEFAULT CURRENT_DATE NOT NULL,
    subjective text,
    objective jsonb,
    assessment text,
    plan text,
    observations text,
    exercises_performed jsonb DEFAULT '[]'::jsonb NOT NULL,
    pain_level_before integer,
    pain_level_after integer,
    next_session_goals text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.treatment_sessions FORCE ROW LEVEL SECURITY;


--
-- Name: user_agenda_appearance; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_agenda_appearance (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    profile_id text NOT NULL,
    organization_id text NOT NULL,
    appearance_data jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_inventory; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_inventory (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id text NOT NULL,
    item_id uuid NOT NULL,
    item_code text,
    quantity integer DEFAULT 1 NOT NULL,
    is_equipped boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_invitations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_invitations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    email text NOT NULL,
    role text DEFAULT 'fisioterapeuta'::text NOT NULL,
    token text NOT NULL,
    invited_by text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.user_invitations FORCE ROW LEVEL SECURITY;


--
-- Name: user_vouchers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_vouchers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    user_id text NOT NULL,
    voucher_id uuid NOT NULL,
    sessoes_restantes integer NOT NULL,
    sessoes_totais integer NOT NULL,
    data_compra timestamp with time zone DEFAULT now() NOT NULL,
    data_expiracao timestamp with time zone NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    valor_pago numeric(12,2),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.user_vouchers FORCE ROW LEVEL SECURITY;


--
-- Name: voucher_checkout_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.voucher_checkout_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    user_id text NOT NULL,
    voucher_id uuid NOT NULL,
    user_voucher_id uuid,
    amount numeric(12,2) NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.voucher_checkout_sessions FORCE ROW LEVEL SECURITY;


--
-- Name: vouchers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.vouchers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    nome text NOT NULL,
    descricao text,
    tipo text NOT NULL,
    sessoes integer,
    validade_dias integer DEFAULT 30 NOT NULL,
    preco numeric(12,2) NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    stripe_price_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone
);

ALTER TABLE ONLY public.vouchers FORCE ROW LEVEL SECURITY;


--
-- Name: wa_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wa_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    conversation_id uuid,
    organization_id uuid,
    assigned_to uuid,
    assigned_by uuid,
    assigned_team character varying(50),
    reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.wa_assignments FORCE ROW LEVEL SECURITY;


--
-- Name: wa_automation_rules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wa_automation_rules (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    name character varying(200) NOT NULL,
    description text,
    is_active boolean DEFAULT true,
    trigger_type character varying(50),
    trigger_config jsonb,
    conditions jsonb,
    actions jsonb,
    priority integer DEFAULT 0,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    team text
);

ALTER TABLE ONLY public.wa_automation_rules FORCE ROW LEVEL SECURITY;


--
-- Name: wa_conversation_tags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wa_conversation_tags (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    conversation_id uuid,
    tag_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    organization_id uuid
);


--
-- Name: wa_conversations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wa_conversations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    contact_id uuid,
    patient_id uuid,
    status character varying(20) DEFAULT 'open'::character varying,
    priority character varying(10) DEFAULT 'normal'::character varying,
    channel character varying(20) DEFAULT 'whatsapp'::character varying,
    assigned_to uuid,
    assigned_team character varying(50),
    last_message_at timestamp with time zone,
    last_message_in_at timestamp with time zone,
    last_message_out_at timestamp with time zone,
    first_response_at timestamp with time zone,
    resolved_at timestamp with time zone,
    closed_at timestamp with time zone,
    is_auto_reply boolean DEFAULT false,
    metadata jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    snoozed_until timestamp with time zone,
    last_read_at timestamp with time zone
);

ALTER TABLE ONLY public.wa_conversations FORCE ROW LEVEL SECURITY;


--
-- Name: wa_dlq_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wa_dlq_messages (
    message_id text NOT NULL,
    from_phone text,
    phone_number_id text,
    payload jsonb NOT NULL,
    failed_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    retry_count integer DEFAULT 0
);


--
-- Name: wa_internal_notes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wa_internal_notes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    conversation_id uuid,
    organization_id uuid,
    author_id uuid,
    content text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.wa_internal_notes FORCE ROW LEVEL SECURITY;


--
-- Name: wa_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wa_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    conversation_id uuid,
    organization_id uuid,
    contact_id uuid,
    direction character varying(10),
    sender_type character varying(20),
    sender_id text,
    message_type character varying(30),
    content jsonb,
    meta_message_id text,
    template_name character varying(100),
    template_language character varying(10),
    interactive_type character varying(30),
    quoted_message_id uuid,
    status character varying(20) DEFAULT 'pending'::character varying,
    is_internal_note boolean DEFAULT false,
    is_auto_message boolean DEFAULT false,
    sent_via character varying(30),
    metadata jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    media_url text,
    media_type text,
    reply_to uuid
);

ALTER TABLE ONLY public.wa_messages FORCE ROW LEVEL SECURITY;


--
-- Name: wa_opt_in_out; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wa_opt_in_out (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    contact_id uuid,
    type character varying(10),
    channel character varying(20) DEFAULT 'whatsapp'::character varying,
    reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.wa_opt_in_out FORCE ROW LEVEL SECURITY;


--
-- Name: wa_quick_replies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wa_quick_replies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    team character varying(50),
    title character varying(100) NOT NULL,
    content text NOT NULL,
    category character varying(50),
    variables jsonb,
    usage_count integer DEFAULT 0,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.wa_quick_replies FORCE ROW LEVEL SECURITY;


--
-- Name: wa_raw_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wa_raw_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    event_type character varying(30),
    meta_message_id text,
    raw_payload jsonb,
    processed boolean DEFAULT false,
    processed_at timestamp with time zone,
    idempotency_key text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    phone_number_id character varying(64),
    processing_state character varying(40) DEFAULT 'received'::character varying,
    failure_reason text,
    provider_event_id text,
    signature_valid boolean,
    request_path text
);

ALTER TABLE ONLY public.wa_raw_events FORCE ROW LEVEL SECURITY;


--
-- Name: wa_sla_config; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wa_sla_config (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    name character varying(100) NOT NULL,
    priority character varying(10),
    first_response_minutes integer,
    next_response_minutes integer,
    resolution_hours integer,
    escalation_config jsonb,
    business_hours jsonb,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.wa_sla_config FORCE ROW LEVEL SECURITY;


--
-- Name: wa_sla_tracking; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wa_sla_tracking (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    conversation_id uuid,
    organization_id uuid,
    sla_config_id uuid,
    first_response_at timestamp with time zone,
    first_response_target_at timestamp with time zone,
    first_response_breached boolean DEFAULT false,
    next_response_at timestamp with time zone,
    next_response_target_at timestamp with time zone,
    next_response_breached boolean DEFAULT false,
    resolved_at timestamp with time zone,
    resolution_target_at timestamp with time zone,
    resolution_breached boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.wa_sla_tracking FORCE ROW LEVEL SECURITY;


--
-- Name: wa_tags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wa_tags (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    name character varying(50) NOT NULL,
    color character varying(7),
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.wa_tags FORCE ROW LEVEL SECURITY;


--
-- Name: wearable_data; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wearable_data (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    patient_id uuid NOT NULL,
    source text NOT NULL,
    data_type text NOT NULL,
    value numeric NOT NULL,
    unit text,
    "timestamp" timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    metadata jsonb
);

ALTER TABLE ONLY public.wearable_data FORCE ROW LEVEL SECURITY;


--
-- Name: wearable_oauth_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wearable_oauth_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    provider text NOT NULL,
    access_token text NOT NULL,
    refresh_token text,
    token_expires_at timestamp with time zone,
    scope text,
    provider_user_id text,
    connected_at timestamp with time zone DEFAULT now() NOT NULL,
    last_synced_at timestamp with time zone,
    is_active boolean DEFAULT true NOT NULL
);


--
-- Name: weekly_challenges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.weekly_challenges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    description text,
    xp_reward integer DEFAULT 0 NOT NULL,
    point_reward integer DEFAULT 0 NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    target jsonb DEFAULT '{}'::jsonb NOT NULL,
    icon text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: whatsapp_automation_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.whatsapp_automation_log (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    template_key text NOT NULL,
    phone text,
    accepted boolean DEFAULT false NOT NULL,
    error text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: whatsapp_contacts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.whatsapp_contacts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid,
    patient_id uuid,
    phone_e164 character varying(20),
    wa_id character varying(64),
    bsuid character varying(160),
    parent_bsuid character varying(170),
    username character varying(100),
    display_name character varying(200),
    avatar_url text,
    is_patient boolean DEFAULT false,
    identity_history jsonb,
    first_seen_at timestamp with time zone,
    last_message_at timestamp with time zone,
    metadata jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.whatsapp_contacts FORCE ROW LEVEL SECURITY;


--
-- Name: whatsapp_exercise_queue; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.whatsapp_exercise_queue (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    exercise_plan_id uuid,
    phone_number text NOT NULL,
    exercises jsonb DEFAULT '[]'::jsonb NOT NULL,
    scheduled_for timestamp with time zone,
    sent_at timestamp with time zone,
    delivered_at timestamp with time zone,
    opened_at timestamp with time zone,
    status text DEFAULT 'pending'::text NOT NULL,
    error_message text,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.whatsapp_exercise_queue FORCE ROW LEVEL SECURITY;


--
-- Name: whatsapp_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.whatsapp_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    patient_id uuid,
    from_phone text NOT NULL,
    to_phone text NOT NULL,
    message text NOT NULL,
    type text DEFAULT 'text'::text NOT NULL,
    status text DEFAULT 'sent'::text NOT NULL,
    message_id text,
    template_name text,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.whatsapp_messages FORCE ROW LEVEL SECURITY;


--
-- Name: whatsapp_pending_replies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.whatsapp_pending_replies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    wa_id text NOT NULL,
    conversation_id uuid,
    original_message text NOT NULL,
    suggested_reply text NOT NULL,
    intent text DEFAULT 'other'::text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    final_reply text,
    reviewed_by text,
    reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.whatsapp_pending_replies FORCE ROW LEVEL SECURITY;


--
-- Name: wiki_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wiki_categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    description text,
    icon text,
    color text,
    parent_id uuid,
    order_index integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.wiki_categories FORCE ROW LEVEL SECURITY;


--
-- Name: wiki_comments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wiki_comments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    page_id uuid NOT NULL,
    parent_comment_id uuid,
    content text NOT NULL,
    created_by text,
    block_id text,
    selection_text text,
    selection_start integer,
    selection_end integer,
    resolved boolean DEFAULT false NOT NULL,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.wiki_comments FORCE ROW LEVEL SECURITY;


--
-- Name: wiki_dictionary; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wiki_dictionary (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    pt character varying(500) NOT NULL,
    en character varying(500) NOT NULL,
    category character varying(100) NOT NULL,
    subcategory character varying(200),
    aliases_pt text[] DEFAULT '{}'::text[],
    aliases_en text[] DEFAULT '{}'::text[],
    description_pt text,
    description_en text,
    organization_id uuid,
    is_global boolean DEFAULT false NOT NULL,
    created_by text,
    updated_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);

ALTER TABLE ONLY public.wiki_dictionary FORCE ROW LEVEL SECURITY;


--
-- Name: wiki_page_versions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wiki_page_versions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    page_id uuid NOT NULL,
    title character varying(500) NOT NULL,
    content text NOT NULL,
    html_content text,
    version integer NOT NULL,
    comment character varying(500),
    created_by text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    organization_id uuid
);

ALTER TABLE ONLY public.wiki_page_versions FORCE ROW LEVEL SECURITY;


--
-- Name: wiki_pages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wiki_pages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug character varying(350) NOT NULL,
    title character varying(500) NOT NULL,
    content text DEFAULT ''::text,
    html_content text,
    icon character varying(50),
    cover_image text,
    parent_id uuid,
    category character varying(100),
    tags text[] DEFAULT '{}'::text[],
    is_published boolean DEFAULT true NOT NULL,
    is_public boolean DEFAULT true NOT NULL,
    view_count integer DEFAULT 0 NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    organization_id uuid,
    created_by text,
    updated_by text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    embedding_sketch text,
    embedding public.vector(768),
    patient_visible boolean DEFAULT false NOT NULL
);

ALTER TABLE ONLY public.wiki_pages FORCE ROW LEVEL SECURITY;


--
-- Name: xp_transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.xp_transactions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    amount integer NOT NULL,
    reason text NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT now(),
    created_by uuid,
    organization_id uuid,
    source text,
    metadata jsonb
);

ALTER TABLE ONLY public.xp_transactions FORCE ROW LEVEL SECURITY;


--
-- Name: zenfisio_artifact_cleanup_backup_20260730; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.zenfisio_artifact_cleanup_backup_20260730 (
    record_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    full_name text NOT NULL,
    original_physical_exam jsonb NOT NULL,
    backed_up_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: __drizzle_migrations id; Type: DEFAULT; Schema: drizzle; Owner: -
--

ALTER TABLE ONLY drizzle.__drizzle_migrations ALTER COLUMN id SET DEFAULT nextval('drizzle.__drizzle_migrations_id_seq'::regclass);


--
-- Name: clinical_access_logs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinical_access_logs ALTER COLUMN id SET DEFAULT nextval('public.clinical_access_logs_id_seq'::regclass);


--
-- Name: lgpd_deletion_requests id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lgpd_deletion_requests ALTER COLUMN id SET DEFAULT nextval('public.lgpd_deletion_requests_id_seq'::regclass);


--
-- Name: lgpd_export_requests id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lgpd_export_requests ALTER COLUMN id SET DEFAULT nextval('public.lgpd_export_requests_id_seq'::regclass);


--
-- Name: session_archive_runs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_archive_runs ALTER COLUMN id SET DEFAULT nextval('public.session_archive_runs_id_seq'::regclass);


--
-- Name: __drizzle_migrations __drizzle_migrations_pkey; Type: CONSTRAINT; Schema: drizzle; Owner: -
--

ALTER TABLE ONLY drizzle.__drizzle_migrations
    ADD CONSTRAINT __drizzle_migrations_pkey PRIMARY KEY (id);


--
-- Name: account account_pkey; Type: CONSTRAINT; Schema: neon_auth; Owner: -
--

ALTER TABLE ONLY neon_auth.account
    ADD CONSTRAINT account_pkey PRIMARY KEY (id);


--
-- Name: invitation invitation_pkey; Type: CONSTRAINT; Schema: neon_auth; Owner: -
--

ALTER TABLE ONLY neon_auth.invitation
    ADD CONSTRAINT invitation_pkey PRIMARY KEY (id);


--
-- Name: jwks jwks_pkey; Type: CONSTRAINT; Schema: neon_auth; Owner: -
--

ALTER TABLE ONLY neon_auth.jwks
    ADD CONSTRAINT jwks_pkey PRIMARY KEY (id);


--
-- Name: member member_pkey; Type: CONSTRAINT; Schema: neon_auth; Owner: -
--

ALTER TABLE ONLY neon_auth.member
    ADD CONSTRAINT member_pkey PRIMARY KEY (id);


--
-- Name: organization organization_pkey; Type: CONSTRAINT; Schema: neon_auth; Owner: -
--

ALTER TABLE ONLY neon_auth.organization
    ADD CONSTRAINT organization_pkey PRIMARY KEY (id);


--
-- Name: organization organization_slug_key; Type: CONSTRAINT; Schema: neon_auth; Owner: -
--

ALTER TABLE ONLY neon_auth.organization
    ADD CONSTRAINT organization_slug_key UNIQUE (slug);


--
-- Name: project_config project_config_endpoint_id_key; Type: CONSTRAINT; Schema: neon_auth; Owner: -
--

ALTER TABLE ONLY neon_auth.project_config
    ADD CONSTRAINT project_config_endpoint_id_key UNIQUE (endpoint_id);


--
-- Name: project_config project_config_pkey; Type: CONSTRAINT; Schema: neon_auth; Owner: -
--

ALTER TABLE ONLY neon_auth.project_config
    ADD CONSTRAINT project_config_pkey PRIMARY KEY (id);


--
-- Name: session session_pkey; Type: CONSTRAINT; Schema: neon_auth; Owner: -
--

ALTER TABLE ONLY neon_auth.session
    ADD CONSTRAINT session_pkey PRIMARY KEY (id);


--
-- Name: session session_token_key; Type: CONSTRAINT; Schema: neon_auth; Owner: -
--

ALTER TABLE ONLY neon_auth.session
    ADD CONSTRAINT session_token_key UNIQUE (token);


--
-- Name: user user_email_key; Type: CONSTRAINT; Schema: neon_auth; Owner: -
--

ALTER TABLE ONLY neon_auth."user"
    ADD CONSTRAINT user_email_key UNIQUE (email);


--
-- Name: user user_pkey; Type: CONSTRAINT; Schema: neon_auth; Owner: -
--

ALTER TABLE ONLY neon_auth."user"
    ADD CONSTRAINT user_pkey PRIMARY KEY (id);


--
-- Name: verification verification_pkey; Type: CONSTRAINT; Schema: neon_auth; Owner: -
--

ALTER TABLE ONLY neon_auth.verification
    ADD CONSTRAINT verification_pkey PRIMARY KEY (id);


--
-- Name: achievements achievements_code_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.achievements
    ADD CONSTRAINT achievements_code_unique UNIQUE (code);


--
-- Name: achievements_log achievements_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.achievements_log
    ADD CONSTRAINT achievements_log_pkey PRIMARY KEY (id);


--
-- Name: achievements achievements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.achievements
    ADD CONSTRAINT achievements_pkey PRIMARY KEY (id);


--
-- Name: activity_lab_clinic_profiles activity_lab_clinic_profiles_organization_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_lab_clinic_profiles
    ADD CONSTRAINT activity_lab_clinic_profiles_organization_id_key UNIQUE (organization_id);


--
-- Name: activity_lab_clinic_profiles activity_lab_clinic_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_lab_clinic_profiles
    ADD CONSTRAINT activity_lab_clinic_profiles_pkey PRIMARY KEY (id);


--
-- Name: activity_lab_sessions activity_lab_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_lab_sessions
    ADD CONSTRAINT activity_lab_sessions_pkey PRIMARY KEY (id);


--
-- Name: agent_memories agent_memories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.agent_memories
    ADD CONSTRAINT agent_memories_pkey PRIMARY KEY (id);


--
-- Name: ai_config ai_config_organization_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_config
    ADD CONSTRAINT ai_config_organization_id_key UNIQUE (organization_id);


--
-- Name: ai_config ai_config_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_config
    ADD CONSTRAINT ai_config_pkey PRIMARY KEY (id);


--
-- Name: ai_models ai_models_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_models
    ADD CONSTRAINT ai_models_pkey PRIMARY KEY (id);


--
-- Name: ai_peer_reviews ai_peer_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_peer_reviews
    ADD CONSTRAINT ai_peer_reviews_pkey PRIMARY KEY (id);


--
-- Name: ai_usage_events ai_usage_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_usage_events
    ADD CONSTRAINT ai_usage_events_pkey PRIMARY KEY (id);


--
-- Name: ai_usage_logs ai_usage_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_usage_logs
    ADD CONSTRAINT ai_usage_logs_pkey PRIMARY KEY (id);


--
-- Name: ai_usage ai_usage_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_usage
    ADD CONSTRAINT ai_usage_pkey PRIMARY KEY (id);


--
-- Name: announcement_reads announcement_reads_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcement_reads
    ADD CONSTRAINT announcement_reads_pkey PRIMARY KEY (id);


--
-- Name: announcements announcements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_pkey PRIMARY KEY (id);


--
-- Name: appointment_reminder_log appointment_reminder_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointment_reminder_log
    ADD CONSTRAINT appointment_reminder_log_pkey PRIMARY KEY (appointment_id, kind);


--
-- Name: appointment_status_settings appointment_status_settings_org_key_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointment_status_settings
    ADD CONSTRAINT appointment_status_settings_org_key_unique UNIQUE (organization_id, key);


--
-- Name: appointment_status_settings appointment_status_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointment_status_settings
    ADD CONSTRAINT appointment_status_settings_pkey PRIMARY KEY (id);


--
-- Name: appointment_types appointment_types_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointment_types
    ADD CONSTRAINT appointment_types_pkey PRIMARY KEY (id);


--
-- Name: appointment_waitlist appointment_waitlist_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointment_waitlist
    ADD CONSTRAINT appointment_waitlist_pkey PRIMARY KEY (id);


--
-- Name: appointments appointments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_pkey PRIMARY KEY (id);


--
-- Name: articles articles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.articles
    ADD CONSTRAINT articles_pkey PRIMARY KEY (id);


--
-- Name: asset_annotations asset_annotations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asset_annotations
    ADD CONSTRAINT asset_annotations_pkey PRIMARY KEY (id);


--
-- Name: atestado_templates atestado_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.atestado_templates
    ADD CONSTRAINT atestado_templates_pkey PRIMARY KEY (id);


--
-- Name: audio_transcription_budgets audio_transcription_budgets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audio_transcription_budgets
    ADD CONSTRAINT audio_transcription_budgets_pkey PRIMARY KEY (id);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: autocomplete_catalog autocomplete_catalog_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.autocomplete_catalog
    ADD CONSTRAINT autocomplete_catalog_pkey PRIMARY KEY (id);


--
-- Name: automation_logs automation_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.automation_logs
    ADD CONSTRAINT automation_logs_pkey PRIMARY KEY (id);


--
-- Name: automations automations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.automations
    ADD CONSTRAINT automations_pkey PRIMARY KEY (id);


--
-- Name: biomechanics_annotations biomechanics_annotations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_annotations
    ADD CONSTRAINT biomechanics_annotations_pkey PRIMARY KEY (id);


--
-- Name: biomechanics_assessments biomechanics_assessments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_assessments
    ADD CONSTRAINT biomechanics_assessments_pkey PRIMARY KEY (id);


--
-- Name: biomechanics_events biomechanics_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_events
    ADD CONSTRAINT biomechanics_events_pkey PRIMARY KEY (id);


--
-- Name: biomechanics_frames biomechanics_frames_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_frames
    ADD CONSTRAINT biomechanics_frames_pkey PRIMARY KEY (id);


--
-- Name: biomechanics_jobs biomechanics_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_jobs
    ADD CONSTRAINT biomechanics_jobs_pkey PRIMARY KEY (id);


--
-- Name: biomechanics_media biomechanics_media_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_media
    ADD CONSTRAINT biomechanics_media_pkey PRIMARY KEY (id);


--
-- Name: biomechanics_metrics biomechanics_metrics_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_metrics
    ADD CONSTRAINT biomechanics_metrics_pkey PRIMARY KEY (id);


--
-- Name: biomechanics_protocols biomechanics_protocols_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_protocols
    ADD CONSTRAINT biomechanics_protocols_pkey PRIMARY KEY (id);


--
-- Name: biomechanics_review_actions biomechanics_review_actions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_review_actions
    ADD CONSTRAINT biomechanics_review_actions_pkey PRIMARY KEY (id);


--
-- Name: blocked_slots blocked_slots_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.blocked_slots
    ADD CONSTRAINT blocked_slots_pkey PRIMARY KEY (id);


--
-- Name: blocked_times blocked_times_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.blocked_times
    ADD CONSTRAINT blocked_times_pkey PRIMARY KEY (id);


--
-- Name: board_automations board_automations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.board_automations
    ADD CONSTRAINT board_automations_pkey PRIMARY KEY (id);


--
-- Name: board_checklist_templates board_checklist_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.board_checklist_templates
    ADD CONSTRAINT board_checklist_templates_pkey PRIMARY KEY (id);


--
-- Name: board_columns board_columns_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.board_columns
    ADD CONSTRAINT board_columns_pkey PRIMARY KEY (id);


--
-- Name: board_labels board_labels_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.board_labels
    ADD CONSTRAINT board_labels_pkey PRIMARY KEY (id);


--
-- Name: boards boards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.boards
    ADD CONSTRAINT boards_pkey PRIMARY KEY (id);


--
-- Name: business_hours business_hours_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.business_hours
    ADD CONSTRAINT business_hours_pkey PRIMARY KEY (id);


--
-- Name: business_metrics business_metrics_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.business_metrics
    ADD CONSTRAINT business_metrics_pkey PRIMARY KEY (id);


--
-- Name: cancellation_rules cancellation_rules_organization_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cancellation_rules
    ADD CONSTRAINT cancellation_rules_organization_id_key UNIQUE (organization_id);


--
-- Name: cancellation_rules cancellation_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cancellation_rules
    ADD CONSTRAINT cancellation_rules_pkey PRIMARY KEY (id);


--
-- Name: card_patient_mappings card_patient_mappings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.card_patient_mappings
    ADD CONSTRAINT card_patient_mappings_pkey PRIMARY KEY (id);


--
-- Name: centros_custo centros_custo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.centros_custo
    ADD CONSTRAINT centros_custo_pkey PRIMARY KEY (id);


--
-- Name: checklist_items checklist_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.checklist_items
    ADD CONSTRAINT checklist_items_pkey PRIMARY KEY (id);


--
-- Name: clinic_inventory clinic_inventory_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_inventory
    ADD CONSTRAINT clinic_inventory_pkey PRIMARY KEY (id);


--
-- Name: clinic_profiles clinic_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_profiles
    ADD CONSTRAINT clinic_profiles_pkey PRIMARY KEY (organization_id);


--
-- Name: clinical_access_logs clinical_access_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinical_access_logs
    ADD CONSTRAINT clinical_access_logs_pkey PRIMARY KEY (id);


--
-- Name: clinical_alerts clinical_alerts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinical_alerts
    ADD CONSTRAINT clinical_alerts_pkey PRIMARY KEY (id);


--
-- Name: clinical_benchmarks clinical_benchmarks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinical_benchmarks
    ADD CONSTRAINT clinical_benchmarks_pkey PRIMARY KEY (id);


--
-- Name: clinical_embeddings clinical_embeddings_evolution_id_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinical_embeddings
    ADD CONSTRAINT clinical_embeddings_evolution_id_unique UNIQUE (evolution_id);


--
-- Name: clinical_embeddings clinical_embeddings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinical_embeddings
    ADD CONSTRAINT clinical_embeddings_pkey PRIMARY KEY (id);


--
-- Name: clinical_extractions clinical_extractions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinical_extractions
    ADD CONSTRAINT clinical_extractions_pkey PRIMARY KEY (id);


--
-- Name: clinical_reasoning_logs clinical_reasoning_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinical_reasoning_logs
    ADD CONSTRAINT clinical_reasoning_logs_pkey PRIMARY KEY (id);


--
-- Name: clinical_resource_suggestions clinical_resource_suggestions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinical_resource_suggestions
    ADD CONSTRAINT clinical_resource_suggestions_pkey PRIMARY KEY (id);


--
-- Name: clinical_scribe_logs clinical_scribe_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinical_scribe_logs
    ADD CONSTRAINT clinical_scribe_logs_pkey PRIMARY KEY (id);


--
-- Name: clinical_test_templates clinical_test_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinical_test_templates
    ADD CONSTRAINT clinical_test_templates_pkey PRIMARY KEY (id);


--
-- Name: commission_payouts commission_payouts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.commission_payouts
    ADD CONSTRAINT commission_payouts_pkey PRIMARY KEY (id);


--
-- Name: communication_logs communication_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communication_logs
    ADD CONSTRAINT communication_logs_pkey PRIMARY KEY (id);


--
-- Name: conduct_library conduct_library_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conduct_library
    ADD CONSTRAINT conduct_library_pkey PRIMARY KEY (id);


--
-- Name: contact_activities contact_activities_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contact_activities
    ADD CONSTRAINT contact_activities_pkey PRIMARY KEY (id);


--
-- Name: contact_scores contact_scores_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contact_scores
    ADD CONSTRAINT contact_scores_pkey PRIMARY KEY (id);


--
-- Name: contacts contacts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contacts
    ADD CONSTRAINT contacts_pkey PRIMARY KEY (id);


--
-- Name: contas_financeiras contas_financeiras_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contas_financeiras
    ADD CONSTRAINT contas_financeiras_pkey PRIMARY KEY (id);


--
-- Name: content_calendar content_calendar_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_calendar
    ADD CONSTRAINT content_calendar_pkey PRIMARY KEY (id);


--
-- Name: contratados contratados_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contratados
    ADD CONSTRAINT contratados_pkey PRIMARY KEY (id);


--
-- Name: contrato_templates contrato_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contrato_templates
    ADD CONSTRAINT contrato_templates_pkey PRIMARY KEY (id);


--
-- Name: convenio_reports convenio_reports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.convenio_reports
    ADD CONSTRAINT convenio_reports_pkey PRIMARY KEY (id);


--
-- Name: convenios convenios_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.convenios
    ADD CONSTRAINT convenios_pkey PRIMARY KEY (id);


--
-- Name: cost_centers cost_centers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cost_centers
    ADD CONSTRAINT cost_centers_pkey PRIMARY KEY (id);


--
-- Name: crm_automation_executions crm_automation_executions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.crm_automation_executions
    ADD CONSTRAINT crm_automation_executions_pkey PRIMARY KEY (id);


--
-- Name: crm_automation_rules crm_automation_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.crm_automation_rules
    ADD CONSTRAINT crm_automation_rules_pkey PRIMARY KEY (id);


--
-- Name: crm_campanha_envios crm_campanha_envios_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.crm_campanha_envios
    ADD CONSTRAINT crm_campanha_envios_pkey PRIMARY KEY (id);


--
-- Name: crm_campanhas crm_campanhas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.crm_campanhas
    ADD CONSTRAINT crm_campanhas_pkey PRIMARY KEY (id);


--
-- Name: crm_tarefas crm_tarefas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.crm_tarefas
    ADD CONSTRAINT crm_tarefas_pkey PRIMARY KEY (id);


--
-- Name: daily_quests daily_quests_patient_id_date_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.daily_quests
    ADD CONSTRAINT daily_quests_patient_id_date_unique UNIQUE (patient_id, date);


--
-- Name: daily_quests daily_quests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.daily_quests
    ADD CONSTRAINT daily_quests_pkey PRIMARY KEY (id);


--
-- Name: digital_twin_snapshots digital_twin_snapshots_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.digital_twin_snapshots
    ADD CONSTRAINT digital_twin_snapshots_pkey PRIMARY KEY (id);


--
-- Name: discharge_events discharge_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discharge_events
    ADD CONSTRAINT discharge_events_pkey PRIMARY KEY (id);


--
-- Name: doctors doctors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doctors
    ADD CONSTRAINT doctors_pkey PRIMARY KEY (id);


--
-- Name: document_signatures document_signatures_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_signatures
    ADD CONSTRAINT document_signatures_pkey PRIMARY KEY (id);


--
-- Name: empresas_parceiras empresas_parceiras_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.empresas_parceiras
    ADD CONSTRAINT empresas_parceiras_pkey PRIMARY KEY (id);


--
-- Name: evaluation_form_fields evaluation_form_fields_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evaluation_form_fields
    ADD CONSTRAINT evaluation_form_fields_pkey PRIMARY KEY (id);


--
-- Name: evaluation_forms evaluation_forms_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evaluation_forms
    ADD CONSTRAINT evaluation_forms_pkey PRIMARY KEY (id);


--
-- Name: evaluation_templates evaluation_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evaluation_templates
    ADD CONSTRAINT evaluation_templates_pkey PRIMARY KEY (id);


--
-- Name: evento_contratados evento_contratados_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evento_contratados
    ADD CONSTRAINT evento_contratados_pkey PRIMARY KEY (id);


--
-- Name: evento_templates evento_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evento_templates
    ADD CONSTRAINT evento_templates_pkey PRIMARY KEY (id);


--
-- Name: eventos eventos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.eventos
    ADD CONSTRAINT eventos_pkey PRIMARY KEY (id);


--
-- Name: evidence_articles evidence_articles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_articles
    ADD CONSTRAINT evidence_articles_pkey PRIMARY KEY (pmid);


--
-- Name: evidence_collection_items evidence_collection_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_collection_items
    ADD CONSTRAINT evidence_collection_items_pkey PRIMARY KEY (id);


--
-- Name: evidence_collections evidence_collections_organization_id_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_collections
    ADD CONSTRAINT evidence_collections_organization_id_id_key UNIQUE (organization_id, id);


--
-- Name: evidence_collections evidence_collections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_collections
    ADD CONSTRAINT evidence_collections_pkey PRIMARY KEY (id);


--
-- Name: evidence_comparison_items evidence_comparison_items_organization_id_comparison_id_pos_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_comparison_items
    ADD CONSTRAINT evidence_comparison_items_organization_id_comparison_id_pos_key UNIQUE (organization_id, comparison_id, "position");


--
-- Name: evidence_comparison_items evidence_comparison_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_comparison_items
    ADD CONSTRAINT evidence_comparison_items_pkey PRIMARY KEY (organization_id, comparison_id, article_id);


--
-- Name: evidence_comparisons evidence_comparisons_organization_id_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_comparisons
    ADD CONSTRAINT evidence_comparisons_organization_id_id_key UNIQUE (organization_id, id);


--
-- Name: evidence_comparisons evidence_comparisons_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_comparisons
    ADD CONSTRAINT evidence_comparisons_pkey PRIMARY KEY (id);


--
-- Name: evidence_links evidence_links_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_links
    ADD CONSTRAINT evidence_links_pkey PRIMARY KEY (id);


--
-- Name: evidence_resources evidence_resources_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_resources
    ADD CONSTRAINT evidence_resources_pkey PRIMARY KEY (article_id);


--
-- Name: evidence_reviews evidence_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_reviews
    ADD CONSTRAINT evidence_reviews_pkey PRIMARY KEY (id);


--
-- Name: evolution_measurements evolution_measurements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evolution_measurements
    ADD CONSTRAINT evolution_measurements_pkey PRIMARY KEY (id);


--
-- Name: evolution_templates evolution_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evolution_templates
    ADD CONSTRAINT evolution_templates_pkey PRIMARY KEY (id);


--
-- Name: evolution_versions evolution_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evolution_versions
    ADD CONSTRAINT evolution_versions_pkey PRIMARY KEY (id);


--
-- Name: exercise_categories exercise_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_categories
    ADD CONSTRAINT exercise_categories_pkey PRIMARY KEY (id);


--
-- Name: exercise_categories exercise_categories_slug_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_categories
    ADD CONSTRAINT exercise_categories_slug_unique UNIQUE (slug);


--
-- Name: exercise_evidence exercise_evidence_exercise_id_doi_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_evidence
    ADD CONSTRAINT exercise_evidence_exercise_id_doi_key UNIQUE (exercise_id, doi);


--
-- Name: exercise_evidence exercise_evidence_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_evidence
    ADD CONSTRAINT exercise_evidence_pkey PRIMARY KEY (id);


--
-- Name: exercise_favorites exercise_favorites_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_favorites
    ADD CONSTRAINT exercise_favorites_pkey PRIMARY KEY (id);


--
-- Name: exercise_import_candidates exercise_import_candidates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_import_candidates
    ADD CONSTRAINT exercise_import_candidates_pkey PRIMARY KEY (id);


--
-- Name: exercise_media_attachments exercise_media_attachments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_media_attachments
    ADD CONSTRAINT exercise_media_attachments_pkey PRIMARY KEY (id);


--
-- Name: exercise_plan_items exercise_plan_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_plan_items
    ADD CONSTRAINT exercise_plan_items_pkey PRIMARY KEY (id);


--
-- Name: exercise_plans exercise_plans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_plans
    ADD CONSTRAINT exercise_plans_pkey PRIMARY KEY (id);


--
-- Name: exercise_prescriptions exercise_prescriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_prescriptions
    ADD CONSTRAINT exercise_prescriptions_pkey PRIMARY KEY (id);


--
-- Name: exercise_prescriptions exercise_prescriptions_qr_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_prescriptions
    ADD CONSTRAINT exercise_prescriptions_qr_code_key UNIQUE (qr_code);


--
-- Name: exercise_protocols exercise_protocols_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_protocols
    ADD CONSTRAINT exercise_protocols_pkey PRIMARY KEY (id);


--
-- Name: exercise_protocols exercise_protocols_slug_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_protocols
    ADD CONSTRAINT exercise_protocols_slug_unique UNIQUE (slug);


--
-- Name: exercise_sessions exercise_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_sessions
    ADD CONSTRAINT exercise_sessions_pkey PRIMARY KEY (id);


--
-- Name: exercise_slug_backup exercise_slug_backup_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_slug_backup
    ADD CONSTRAINT exercise_slug_backup_pkey PRIMARY KEY (exercise_id);


--
-- Name: exercise_template_categories exercise_template_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_template_categories
    ADD CONSTRAINT exercise_template_categories_pkey PRIMARY KEY (id);


--
-- Name: exercise_template_items exercise_template_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_template_items
    ADD CONSTRAINT exercise_template_items_pkey PRIMARY KEY (id);


--
-- Name: exercise_templates exercise_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_templates
    ADD CONSTRAINT exercise_templates_pkey PRIMARY KEY (id);


--
-- Name: exercise_videos exercise_videos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_videos
    ADD CONSTRAINT exercise_videos_pkey PRIMARY KEY (id);


--
-- Name: exercises exercises_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercises
    ADD CONSTRAINT exercises_pkey PRIMARY KEY (id);


--
-- Name: exercises exercises_slug_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercises
    ADD CONSTRAINT exercises_slug_unique UNIQUE (slug);


--
-- Name: fcm_tokens fcm_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fcm_tokens
    ADD CONSTRAINT fcm_tokens_pkey PRIMARY KEY (id);


--
-- Name: fcm_tokens fcm_tokens_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fcm_tokens
    ADD CONSTRAINT fcm_tokens_token_key UNIQUE (token);


--
-- Name: feriados feriados_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.feriados
    ADD CONSTRAINT feriados_pkey PRIMARY KEY (id);


--
-- Name: financial_accounts financial_accounts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.financial_accounts
    ADD CONSTRAINT financial_accounts_pkey PRIMARY KEY (id);


--
-- Name: fisio_link_analytics fisio_link_analytics_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fisio_link_analytics
    ADD CONSTRAINT fisio_link_analytics_pkey PRIMARY KEY (id);


--
-- Name: fisio_links fisio_links_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fisio_links
    ADD CONSTRAINT fisio_links_pkey PRIMARY KEY (id);


--
-- Name: fisio_links fisio_links_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fisio_links
    ADD CONSTRAINT fisio_links_slug_key UNIQUE (slug);


--
-- Name: force_sessions force_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.force_sessions
    ADD CONSTRAINT force_sessions_pkey PRIMARY KEY (id);


--
-- Name: formas_pagamento formas_pagamento_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.formas_pagamento
    ADD CONSTRAINT formas_pagamento_pkey PRIMARY KEY (id);


--
-- Name: fornecedores fornecedores_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fornecedores
    ADD CONSTRAINT fornecedores_pkey PRIMARY KEY (id);


--
-- Name: gamification_notifications gamification_notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gamification_notifications
    ADD CONSTRAINT gamification_notifications_pkey PRIMARY KEY (id);


--
-- Name: gamification_settings gamification_settings_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gamification_settings
    ADD CONSTRAINT gamification_settings_key_key UNIQUE (key);


--
-- Name: gamification_settings gamification_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gamification_settings
    ADD CONSTRAINT gamification_settings_pkey PRIMARY KEY (id);


--
-- Name: generated_reports generated_reports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.generated_reports
    ADD CONSTRAINT generated_reports_pkey PRIMARY KEY (id);


--
-- Name: goal_profiles goal_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.goal_profiles
    ADD CONSTRAINT goal_profiles_pkey PRIMARY KEY (id);


--
-- Name: goals goals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.goals
    ADD CONSTRAINT goals_pkey PRIMARY KEY (id);


--
-- Name: google_drive_items google_drive_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.google_drive_items
    ADD CONSTRAINT google_drive_items_pkey PRIMARY KEY (id);


--
-- Name: google_integrations google_integrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.google_integrations
    ADD CONSTRAINT google_integrations_pkey PRIMARY KEY (id);


--
-- Name: google_integrations google_integrations_user_id_provider_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.google_integrations
    ADD CONSTRAINT google_integrations_user_id_provider_key UNIQUE (user_id, provider);


--
-- Name: google_sync_logs google_sync_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.google_sync_logs
    ADD CONSTRAINT google_sync_logs_pkey PRIMARY KEY (id);


--
-- Name: group_checkins group_checkins_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_checkins
    ADD CONSTRAINT group_checkins_pkey PRIMARY KEY (id);


--
-- Name: group_checkins group_checkins_session_id_patient_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_checkins
    ADD CONSTRAINT group_checkins_session_id_patient_id_key UNIQUE (session_id, patient_id);


--
-- Name: group_class_schedules group_class_schedules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_class_schedules
    ADD CONSTRAINT group_class_schedules_pkey PRIMARY KEY (id);


--
-- Name: group_classes group_classes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_classes
    ADD CONSTRAINT group_classes_pkey PRIMARY KEY (id);


--
-- Name: group_enrollments group_enrollments_class_id_patient_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_enrollments
    ADD CONSTRAINT group_enrollments_class_id_patient_id_key UNIQUE (class_id, patient_id);


--
-- Name: group_enrollments group_enrollments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_enrollments
    ADD CONSTRAINT group_enrollments_pkey PRIMARY KEY (id);


--
-- Name: group_sessions group_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_sessions
    ADD CONSTRAINT group_sessions_pkey PRIMARY KEY (id);


--
-- Name: group_waitlist group_waitlist_class_id_patient_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_waitlist
    ADD CONSTRAINT group_waitlist_class_id_patient_id_key UNIQUE (class_id, patient_id);


--
-- Name: group_waitlist group_waitlist_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_waitlist
    ADD CONSTRAINT group_waitlist_pkey PRIMARY KEY (id);


--
-- Name: health_insurances health_insurances_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.health_insurances
    ADD CONSTRAINT health_insurances_pkey PRIMARY KEY (id);


--
-- Name: identity_history identity_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.identity_history
    ADD CONSTRAINT identity_history_pkey PRIMARY KEY (id);


--
-- Name: inventory_movements inventory_movements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT inventory_movements_pkey PRIMARY KEY (id);


--
-- Name: jules_learnings jules_learnings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.jules_learnings
    ADD CONSTRAINT jules_learnings_pkey PRIMARY KEY (id);


--
-- Name: jules_pr_reviews jules_pr_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.jules_pr_reviews
    ADD CONSTRAINT jules_pr_reviews_pkey PRIMARY KEY (id);


--
-- Name: kb_index_chunks kb_index_chunks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.kb_index_chunks
    ADD CONSTRAINT kb_index_chunks_pkey PRIMARY KEY (doc_key);


--
-- Name: knowledge_annotations knowledge_annotations_organization_id_article_id_scope_scop_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_annotations
    ADD CONSTRAINT knowledge_annotations_organization_id_article_id_scope_scop_key UNIQUE (organization_id, article_id, scope, scope_key);


--
-- Name: knowledge_annotations knowledge_annotations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_annotations
    ADD CONSTRAINT knowledge_annotations_pkey PRIMARY KEY (id);


--
-- Name: knowledge_articles knowledge_articles_organization_id_article_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_articles
    ADD CONSTRAINT knowledge_articles_organization_id_article_id_key UNIQUE (organization_id, article_id);


--
-- Name: knowledge_articles knowledge_articles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_articles
    ADD CONSTRAINT knowledge_articles_pkey PRIMARY KEY (id);


--
-- Name: knowledge_assignments knowledge_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_assignments
    ADD CONSTRAINT knowledge_assignments_pkey PRIMARY KEY (id);


--
-- Name: knowledge_audit_events knowledge_audit_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_audit_events
    ADD CONSTRAINT knowledge_audit_events_pkey PRIMARY KEY (id);


--
-- Name: knowledge_audit knowledge_audit_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_audit
    ADD CONSTRAINT knowledge_audit_pkey PRIMARY KEY (id);


--
-- Name: knowledge_capability_grants knowledge_capability_grants_organization_id_user_id_capabil_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_capability_grants
    ADD CONSTRAINT knowledge_capability_grants_organization_id_user_id_capabil_key UNIQUE (organization_id, user_id, capability);


--
-- Name: knowledge_capability_grants knowledge_capability_grants_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_capability_grants
    ADD CONSTRAINT knowledge_capability_grants_pkey PRIMARY KEY (id);


--
-- Name: knowledge_curation knowledge_curation_organization_id_article_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_curation
    ADD CONSTRAINT knowledge_curation_organization_id_article_id_key UNIQUE (organization_id, article_id);


--
-- Name: knowledge_curation knowledge_curation_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_curation
    ADD CONSTRAINT knowledge_curation_pkey PRIMARY KEY (id);


--
-- Name: knowledge_idempotency_keys knowledge_idempotency_keys_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_idempotency_keys
    ADD CONSTRAINT knowledge_idempotency_keys_pkey PRIMARY KEY (organization_id, actor_id, operation, idempotency_key);


--
-- Name: knowledge_item_versions knowledge_item_versions_organization_id_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_item_versions
    ADD CONSTRAINT knowledge_item_versions_organization_id_id_key UNIQUE (organization_id, id);


--
-- Name: knowledge_item_versions knowledge_item_versions_organization_id_item_id_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_item_versions
    ADD CONSTRAINT knowledge_item_versions_organization_id_item_id_id_key UNIQUE (organization_id, item_id, id);


--
-- Name: knowledge_item_versions knowledge_item_versions_organization_id_item_id_version_num_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_item_versions
    ADD CONSTRAINT knowledge_item_versions_organization_id_item_id_version_num_key UNIQUE (organization_id, item_id, version_number);


--
-- Name: knowledge_item_versions knowledge_item_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_item_versions
    ADD CONSTRAINT knowledge_item_versions_pkey PRIMARY KEY (id);


--
-- Name: knowledge_items knowledge_items_organization_id_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_items
    ADD CONSTRAINT knowledge_items_organization_id_id_key UNIQUE (organization_id, id);


--
-- Name: knowledge_items knowledge_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_items
    ADD CONSTRAINT knowledge_items_pkey PRIMARY KEY (id);


--
-- Name: knowledge_notes knowledge_notes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_notes
    ADD CONSTRAINT knowledge_notes_pkey PRIMARY KEY (id);


--
-- Name: knowledge_reviews knowledge_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_reviews
    ADD CONSTRAINT knowledge_reviews_pkey PRIMARY KEY (id);


--
-- Name: knowledge_source_map knowledge_source_map_organization_id_source_type_source_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_source_map
    ADD CONSTRAINT knowledge_source_map_organization_id_source_type_source_id_key UNIQUE (organization_id, source_type, source_id);


--
-- Name: knowledge_source_map knowledge_source_map_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_source_map
    ADD CONSTRAINT knowledge_source_map_pkey PRIMARY KEY (id);


--
-- Name: knowledge_sources knowledge_sources_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_sources
    ADD CONSTRAINT knowledge_sources_pkey PRIMARY KEY (id);


--
-- Name: lead_historico lead_historico_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lead_historico
    ADD CONSTRAINT lead_historico_pkey PRIMARY KEY (id);


--
-- Name: leads leads_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT leads_pkey PRIMARY KEY (id);


--
-- Name: lgpd_consents lgpd_consents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lgpd_consents
    ADD CONSTRAINT lgpd_consents_pkey PRIMARY KEY (id);


--
-- Name: lgpd_consents lgpd_consents_user_type_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lgpd_consents
    ADD CONSTRAINT lgpd_consents_user_type_unique UNIQUE (user_id, consent_type);


--
-- Name: lgpd_deletion_requests lgpd_deletion_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lgpd_deletion_requests
    ADD CONSTRAINT lgpd_deletion_requests_pkey PRIMARY KEY (id);


--
-- Name: lgpd_export_requests lgpd_export_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lgpd_export_requests
    ADD CONSTRAINT lgpd_export_requests_pkey PRIMARY KEY (id);


--
-- Name: marketing_birthday_configs marketing_birthday_configs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.marketing_birthday_configs
    ADD CONSTRAINT marketing_birthday_configs_pkey PRIMARY KEY (organization_id);


--
-- Name: marketing_consents marketing_consents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.marketing_consents
    ADD CONSTRAINT marketing_consents_pkey PRIMARY KEY (patient_id);


--
-- Name: marketing_exports marketing_exports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.marketing_exports
    ADD CONSTRAINT marketing_exports_pkey PRIMARY KEY (id);


--
-- Name: marketing_recall_campaigns marketing_recall_campaigns_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.marketing_recall_campaigns
    ADD CONSTRAINT marketing_recall_campaigns_pkey PRIMARY KEY (id);


--
-- Name: marketing_review_configs marketing_review_configs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.marketing_review_configs
    ADD CONSTRAINT marketing_review_configs_pkey PRIMARY KEY (organization_id);


--
-- Name: media_gallery media_gallery_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.media_gallery
    ADD CONSTRAINT media_gallery_pkey PRIMARY KEY (id);


--
-- Name: medical_attachments medical_attachments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_attachments
    ADD CONSTRAINT medical_attachments_pkey PRIMARY KEY (id);


--
-- Name: medical_records medical_records_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_records
    ADD CONSTRAINT medical_records_pkey PRIMARY KEY (id);


--
-- Name: medical_report_templates medical_report_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_report_templates
    ADD CONSTRAINT medical_report_templates_pkey PRIMARY KEY (id);


--
-- Name: medical_reports medical_reports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_reports
    ADD CONSTRAINT medical_reports_pkey PRIMARY KEY (id);


--
-- Name: medical_request_files medical_request_files_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_request_files
    ADD CONSTRAINT medical_request_files_pkey PRIMARY KEY (id);


--
-- Name: medical_requests medical_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_requests
    ADD CONSTRAINT medical_requests_pkey PRIMARY KEY (id);


--
-- Name: messages messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);


--
-- Name: mfa_enrollments mfa_enrollments_factor_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mfa_enrollments
    ADD CONSTRAINT mfa_enrollments_factor_id_key UNIQUE (factor_id);


--
-- Name: mfa_enrollments mfa_enrollments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mfa_enrollments
    ADD CONSTRAINT mfa_enrollments_pkey PRIMARY KEY (id);


--
-- Name: mfa_settings mfa_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mfa_settings
    ADD CONSTRAINT mfa_settings_pkey PRIMARY KEY (id);


--
-- Name: mfa_settings mfa_settings_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mfa_settings
    ADD CONSTRAINT mfa_settings_user_id_key UNIQUE (user_id);


--
-- Name: ml_training_data ml_training_data_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ml_training_data
    ADD CONSTRAINT ml_training_data_pkey PRIMARY KEY (id);


--
-- Name: nfse_config nfse_config_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nfse_config
    ADD CONSTRAINT nfse_config_pkey PRIMARY KEY (organization_id);


--
-- Name: nfse nfse_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nfse
    ADD CONSTRAINT nfse_pkey PRIMARY KEY (id);


--
-- Name: nfse_records nfse_records_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nfse_records
    ADD CONSTRAINT nfse_records_pkey PRIMARY KEY (id);


--
-- Name: note_attachments note_attachments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_attachments
    ADD CONSTRAINT note_attachments_pkey PRIMARY KEY (id);


--
-- Name: note_audit_logs note_audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_audit_logs
    ADD CONSTRAINT note_audit_logs_pkey PRIMARY KEY (id);


--
-- Name: note_comments note_comments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_comments
    ADD CONSTRAINT note_comments_pkey PRIMARY KEY (id);


--
-- Name: note_favorites note_favorites_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_favorites
    ADD CONSTRAINT note_favorites_pkey PRIMARY KEY (id);


--
-- Name: note_mentions note_mentions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_mentions
    ADD CONSTRAINT note_mentions_pkey PRIMARY KEY (id);


--
-- Name: note_permissions note_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_permissions
    ADD CONSTRAINT note_permissions_pkey PRIMARY KEY (id);


--
-- Name: note_portal_publications note_portal_publications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_portal_publications
    ADD CONSTRAINT note_portal_publications_pkey PRIMARY KEY (id);


--
-- Name: note_relations note_relations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_relations
    ADD CONSTRAINT note_relations_pkey PRIMARY KEY (id);


--
-- Name: note_revisions note_revisions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_revisions
    ADD CONSTRAINT note_revisions_pkey PRIMARY KEY (id);


--
-- Name: note_tasks note_tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_tasks
    ADD CONSTRAINT note_tasks_pkey PRIMARY KEY (id);


--
-- Name: notes notes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notes
    ADD CONSTRAINT notes_pkey PRIMARY KEY (id);


--
-- Name: notification_preferences notification_preferences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_preferences
    ADD CONSTRAINT notification_preferences_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: nps_surveys nps_surveys_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nps_surveys
    ADD CONSTRAINT nps_surveys_pkey PRIMARY KEY (id);


--
-- Name: nps_surveys nps_surveys_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nps_surveys
    ADD CONSTRAINT nps_surveys_token_key UNIQUE (token);


--
-- Name: operational_backup_registry operational_backup_registry_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.operational_backup_registry
    ADD CONSTRAINT operational_backup_registry_pkey PRIMARY KEY (table_name);


--
-- Name: organization_evidence organization_evidence_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organization_evidence
    ADD CONSTRAINT organization_evidence_pkey PRIMARY KEY (organization_id, article_id);


--
-- Name: organization_members organization_members_organization_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organization_members
    ADD CONSTRAINT organization_members_organization_id_user_id_key UNIQUE (organization_id, user_id);


--
-- Name: organization_members organization_members_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organization_members
    ADD CONSTRAINT organization_members_pkey PRIMARY KEY (id);


--
-- Name: organizations organizations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organizations
    ADD CONSTRAINT organizations_pkey PRIMARY KEY (id);


--
-- Name: organizations organizations_slug_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organizations
    ADD CONSTRAINT organizations_slug_unique UNIQUE (slug);


--
-- Name: package_session_log package_session_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.package_session_log
    ADD CONSTRAINT package_session_log_pkey PRIMARY KEY (id);


--
-- Name: package_usage package_usage_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.package_usage
    ADD CONSTRAINT package_usage_pkey PRIMARY KEY (id);


--
-- Name: pagamentos pagamentos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pagamentos
    ADD CONSTRAINT pagamentos_pkey PRIMARY KEY (id);


--
-- Name: pain_map_points pain_map_points_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pain_map_points
    ADD CONSTRAINT pain_map_points_pkey PRIMARY KEY (id);


--
-- Name: pain_maps pain_maps_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pain_maps
    ADD CONSTRAINT pain_maps_pkey PRIMARY KEY (id);


--
-- Name: participantes participantes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.participantes
    ADD CONSTRAINT participantes_pkey PRIMARY KEY (id);


--
-- Name: partner_companies partner_companies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.partner_companies
    ADD CONSTRAINT partner_companies_pkey PRIMARY KEY (id);


--
-- Name: partnerships partnerships_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.partnerships
    ADD CONSTRAINT partnerships_pkey PRIMARY KEY (id);


--
-- Name: pathologies pathologies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pathologies
    ADD CONSTRAINT pathologies_pkey PRIMARY KEY (id);


--
-- Name: pathology_required_measurements pathology_required_measurements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pathology_required_measurements
    ADD CONSTRAINT pathology_required_measurements_pkey PRIMARY KEY (id);


--
-- Name: patient_achievements patient_achievements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_achievements
    ADD CONSTRAINT patient_achievements_pkey PRIMARY KEY (id);


--
-- Name: patient_adherence_predictions patient_adherence_predictions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_adherence_predictions
    ADD CONSTRAINT patient_adherence_predictions_pkey PRIMARY KEY (id);


--
-- Name: patient_challenges patient_challenges_patient_challenge_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_challenges
    ADD CONSTRAINT patient_challenges_patient_challenge_unique UNIQUE (patient_id, challenge_id);


--
-- Name: patient_challenges patient_challenges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_challenges
    ADD CONSTRAINT patient_challenges_pkey PRIMARY KEY (id);


--
-- Name: patient_documents patient_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_documents
    ADD CONSTRAINT patient_documents_pkey PRIMARY KEY (id);


--
-- Name: patient_evaluation_responses patient_evaluation_responses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_evaluation_responses
    ADD CONSTRAINT patient_evaluation_responses_pkey PRIMARY KEY (id);


--
-- Name: patient_exam_files patient_exam_files_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_exam_files
    ADD CONSTRAINT patient_exam_files_pkey PRIMARY KEY (id);


--
-- Name: patient_exams patient_exams_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_exams
    ADD CONSTRAINT patient_exams_pkey PRIMARY KEY (id);


--
-- Name: patient_exercise_logs patient_exercise_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_exercise_logs
    ADD CONSTRAINT patient_exercise_logs_pkey PRIMARY KEY (id);


--
-- Name: patient_gamification patient_gamification_patient_id_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_gamification
    ADD CONSTRAINT patient_gamification_patient_id_unique UNIQUE (patient_id);


--
-- Name: patient_gamification patient_gamification_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_gamification
    ADD CONSTRAINT patient_gamification_pkey PRIMARY KEY (id);


--
-- Name: patient_goal_tracking patient_goal_tracking_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_goal_tracking
    ADD CONSTRAINT patient_goal_tracking_pkey PRIMARY KEY (id);


--
-- Name: patient_goals patient_goals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_goals
    ADD CONSTRAINT patient_goals_pkey PRIMARY KEY (id);


--
-- Name: patient_home_exercises patient_home_exercises_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_home_exercises
    ADD CONSTRAINT patient_home_exercises_pkey PRIMARY KEY (id);


--
-- Name: patient_insights patient_insights_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_insights
    ADD CONSTRAINT patient_insights_pkey PRIMARY KEY (id);


--
-- Name: patient_lifecycle_events patient_lifecycle_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_lifecycle_events
    ADD CONSTRAINT patient_lifecycle_events_pkey PRIMARY KEY (id);


--
-- Name: patient_longitudinal_summary patient_longitudinal_summary_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_longitudinal_summary
    ADD CONSTRAINT patient_longitudinal_summary_pkey PRIMARY KEY (id);


--
-- Name: patient_medical_returns patient_medical_returns_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_medical_returns
    ADD CONSTRAINT patient_medical_returns_pkey PRIMARY KEY (id);


--
-- Name: patient_objective_assignments patient_objective_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_objective_assignments
    ADD CONSTRAINT patient_objective_assignments_pkey PRIMARY KEY (id);


--
-- Name: patient_objectives patient_objectives_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_objectives
    ADD CONSTRAINT patient_objectives_pkey PRIMARY KEY (id);


--
-- Name: patient_outcome_measures patient_outcome_measures_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_outcome_measures
    ADD CONSTRAINT patient_outcome_measures_pkey PRIMARY KEY (id);


--
-- Name: patient_packages patient_packages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_packages
    ADD CONSTRAINT patient_packages_pkey PRIMARY KEY (id);


--
-- Name: patient_pathologies patient_pathologies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_pathologies
    ADD CONSTRAINT patient_pathologies_pkey PRIMARY KEY (id);


--
-- Name: patient_photos patient_photos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_photos
    ADD CONSTRAINT patient_photos_pkey PRIMARY KEY (id);


--
-- Name: patient_portal_users patient_portal_users_phone_organization_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_portal_users
    ADD CONSTRAINT patient_portal_users_phone_organization_id_key UNIQUE (phone, organization_id);


--
-- Name: patient_portal_users patient_portal_users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_portal_users
    ADD CONSTRAINT patient_portal_users_pkey PRIMARY KEY (id);


--
-- Name: patient_predictions patient_predictions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_predictions
    ADD CONSTRAINT patient_predictions_pkey PRIMARY KEY (id);


--
-- Name: patient_protocols patient_protocols_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_protocols
    ADD CONSTRAINT patient_protocols_pkey PRIMARY KEY (id);


--
-- Name: patient_self_assessments patient_self_assessments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_self_assessments
    ADD CONSTRAINT patient_self_assessments_pkey PRIMARY KEY (id);


--
-- Name: patient_session_metrics patient_session_metrics_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_session_metrics
    ADD CONSTRAINT patient_session_metrics_pkey PRIMARY KEY (id);


--
-- Name: patient_streaks patient_streaks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_streaks
    ADD CONSTRAINT patient_streaks_pkey PRIMARY KEY (patient_id);


--
-- Name: patient_surgeries patient_surgeries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_surgeries
    ADD CONSTRAINT patient_surgeries_pkey PRIMARY KEY (id);


--
-- Name: patient_videos patient_videos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_videos
    ADD CONSTRAINT patient_videos_pkey PRIMARY KEY (id);


--
-- Name: patients patients_cpf_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_cpf_unique UNIQUE (cpf);


--
-- Name: patients patients_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_pkey PRIMARY KEY (id);


--
-- Name: payment_methods payment_methods_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_methods
    ADD CONSTRAINT payment_methods_pkey PRIMARY KEY (id);


--
-- Name: payments payments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);


--
-- Name: physical_examinations physical_examinations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.physical_examinations
    ADD CONSTRAINT physical_examinations_pkey PRIMARY KEY (id);


--
-- Name: pre_registration_tokens pre_registration_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pre_registration_tokens
    ADD CONSTRAINT pre_registration_tokens_pkey PRIMARY KEY (id);


--
-- Name: pre_registration_tokens pre_registration_tokens_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pre_registration_tokens
    ADD CONSTRAINT pre_registration_tokens_token_key UNIQUE (token);


--
-- Name: pre_registrations pre_registrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pre_registrations
    ADD CONSTRAINT pre_registrations_pkey PRIMARY KEY (id);


--
-- Name: precadastro_tokens precadastro_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.precadastro_tokens
    ADD CONSTRAINT precadastro_tokens_pkey PRIMARY KEY (id);


--
-- Name: precadastro_tokens precadastro_tokens_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.precadastro_tokens
    ADD CONSTRAINT precadastro_tokens_token_key UNIQUE (token);


--
-- Name: precadastros precadastros_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.precadastros
    ADD CONSTRAINT precadastros_pkey PRIMARY KEY (id);


--
-- Name: prescribed_exercises prescribed_exercises_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescribed_exercises
    ADD CONSTRAINT prescribed_exercises_pkey PRIMARY KEY (id);


--
-- Name: prestadores prestadores_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prestadores
    ADD CONSTRAINT prestadores_pkey PRIMARY KEY (id);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: projects projects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_pkey PRIMARY KEY (id);


--
-- Name: protocol_exercises protocol_exercises_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.protocol_exercises
    ADD CONSTRAINT protocol_exercises_pkey PRIMARY KEY (id);


--
-- Name: public_booking_requests public_booking_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.public_booking_requests
    ADD CONSTRAINT public_booking_requests_pkey PRIMARY KEY (id);


--
-- Name: push_subscriptions push_subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_subscriptions
    ADD CONSTRAINT push_subscriptions_pkey PRIMARY KEY (id);


--
-- Name: push_tokens push_tokens_expo_push_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_tokens
    ADD CONSTRAINT push_tokens_expo_push_token_key UNIQUE (expo_push_token);


--
-- Name: push_tokens push_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_tokens
    ADD CONSTRAINT push_tokens_pkey PRIMARY KEY (id);


--
-- Name: quest_definitions quest_definitions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quest_definitions
    ADD CONSTRAINT quest_definitions_pkey PRIMARY KEY (id);


--
-- Name: rate_limits rate_limits_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rate_limits
    ADD CONSTRAINT rate_limits_key_key UNIQUE (key);


--
-- Name: rate_limits rate_limits_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rate_limits
    ADD CONSTRAINT rate_limits_pkey PRIMARY KEY (id);


--
-- Name: recibos recibos_org_numero_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recibos
    ADD CONSTRAINT recibos_org_numero_unique UNIQUE (organization_id, numero_recibo);


--
-- Name: recibos recibos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recibos
    ADD CONSTRAINT recibos_pkey PRIMARY KEY (id);


--
-- Name: recurring_series recurring_series_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurring_series
    ADD CONSTRAINT recurring_series_pkey PRIMARY KEY (id);


--
-- Name: referral_codes referral_codes_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_codes
    ADD CONSTRAINT referral_codes_code_key UNIQUE (code);


--
-- Name: referral_codes referral_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_codes
    ADD CONSTRAINT referral_codes_pkey PRIMARY KEY (id);


--
-- Name: referral_redemptions referral_redemptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_redemptions
    ADD CONSTRAINT referral_redemptions_pkey PRIMARY KEY (id);


--
-- Name: revenue_forecasts revenue_forecasts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.revenue_forecasts
    ADD CONSTRAINT revenue_forecasts_pkey PRIMARY KEY (id);


--
-- Name: rooms rooms_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rooms
    ADD CONSTRAINT rooms_pkey PRIMARY KEY (id);


--
-- Name: salas salas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.salas
    ADD CONSTRAINT salas_pkey PRIMARY KEY (id);


--
-- Name: satisfaction_surveys satisfaction_surveys_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.satisfaction_surveys
    ADD CONSTRAINT satisfaction_surveys_pkey PRIMARY KEY (id);


--
-- Name: schedule_booking_window schedule_booking_window_organization_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.schedule_booking_window
    ADD CONSTRAINT schedule_booking_window_organization_id_key UNIQUE (organization_id);


--
-- Name: schedule_booking_window schedule_booking_window_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.schedule_booking_window
    ADD CONSTRAINT schedule_booking_window_pkey PRIMARY KEY (id);


--
-- Name: schedule_capacity schedule_capacity_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.schedule_capacity
    ADD CONSTRAINT schedule_capacity_pkey PRIMARY KEY (id);


--
-- Name: schedule_no_show_policy schedule_no_show_policy_organization_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.schedule_no_show_policy
    ADD CONSTRAINT schedule_no_show_policy_organization_id_key UNIQUE (organization_id);


--
-- Name: schedule_no_show_policy schedule_no_show_policy_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.schedule_no_show_policy
    ADD CONSTRAINT schedule_no_show_policy_pkey PRIMARY KEY (id);


--
-- Name: schedule_slot_config schedule_slot_config_organization_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.schedule_slot_config
    ADD CONSTRAINT schedule_slot_config_organization_id_key UNIQUE (organization_id);


--
-- Name: schedule_slot_config schedule_slot_config_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.schedule_slot_config
    ADD CONSTRAINT schedule_slot_config_pkey PRIMARY KEY (id);


--
-- Name: scheduling_notification_settings scheduling_notification_settings_organization_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scheduling_notification_settings
    ADD CONSTRAINT scheduling_notification_settings_organization_id_key UNIQUE (organization_id);


--
-- Name: scheduling_notification_settings scheduling_notification_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scheduling_notification_settings
    ADD CONSTRAINT scheduling_notification_settings_pkey PRIMARY KEY (id);


--
-- Name: schema_migration_ledger schema_migration_ledger_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.schema_migration_ledger
    ADD CONSTRAINT schema_migration_ledger_pkey PRIMARY KEY (migration_key);


--
-- Name: security_events security_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.security_events
    ADD CONSTRAINT security_events_pkey PRIMARY KEY (id);


--
-- Name: servicos servicos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.servicos
    ADD CONSTRAINT servicos_pkey PRIMARY KEY (id);


--
-- Name: session_archive_runs session_archive_runs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_archive_runs
    ADD CONSTRAINT session_archive_runs_pkey PRIMARY KEY (id);


--
-- Name: session_attachments session_attachments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_attachments
    ADD CONSTRAINT session_attachments_pkey PRIMARY KEY (id);


--
-- Name: session_package_templates session_package_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_package_templates
    ADD CONSTRAINT session_package_templates_pkey PRIMARY KEY (id);


--
-- Name: session_packages session_packages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_packages
    ADD CONSTRAINT session_packages_pkey PRIMARY KEY (id);


--
-- Name: session_templates session_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_templates
    ADD CONSTRAINT session_templates_pkey PRIMARY KEY (id);


--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);


--
-- Name: shop_items shop_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shop_items
    ADD CONSTRAINT shop_items_pkey PRIMARY KEY (id);


--
-- Name: staff_blocks staff_blocks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff_blocks
    ADD CONSTRAINT staff_blocks_pkey PRIMARY KEY (id);


--
-- Name: staff_performance_metrics staff_performance_metrics_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff_performance_metrics
    ADD CONSTRAINT staff_performance_metrics_pkey PRIMARY KEY (id);


--
-- Name: staff_schedules staff_schedules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff_schedules
    ADD CONSTRAINT staff_schedules_pkey PRIMARY KEY (id);


--
-- Name: standardized_test_results standardized_test_results_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.standardized_test_results
    ADD CONSTRAINT standardized_test_results_pkey PRIMARY KEY (id);


--
-- Name: suppliers suppliers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.suppliers
    ADD CONSTRAINT suppliers_pkey PRIMARY KEY (id);


--
-- Name: surgeries surgeries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.surgeries
    ADD CONSTRAINT surgeries_pkey PRIMARY KEY (id);


--
-- Name: tarefa_comments tarefa_comments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tarefa_comments
    ADD CONSTRAINT tarefa_comments_pkey PRIMARY KEY (id);


--
-- Name: tarefa_notification_log tarefa_notification_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tarefa_notification_log
    ADD CONSTRAINT tarefa_notification_log_pkey PRIMARY KEY (tarefa_id, kind, sent_on);


--
-- Name: tarefa_templates tarefa_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tarefa_templates
    ADD CONSTRAINT tarefa_templates_pkey PRIMARY KEY (id);


--
-- Name: tarefas tarefas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tarefas
    ADD CONSTRAINT tarefas_pkey PRIMARY KEY (id);


--
-- Name: task_acknowledgments task_acknowledgments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_acknowledgments
    ADD CONSTRAINT task_acknowledgments_pkey PRIMARY KEY (id);


--
-- Name: task_assignments task_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_assignments
    ADD CONSTRAINT task_assignments_pkey PRIMARY KEY (id);


--
-- Name: task_audit_logs task_audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_audit_logs
    ADD CONSTRAINT task_audit_logs_pkey PRIMARY KEY (id);


--
-- Name: task_boards task_boards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_boards
    ADD CONSTRAINT task_boards_pkey PRIMARY KEY (id);


--
-- Name: task_columns task_columns_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_columns
    ADD CONSTRAINT task_columns_pkey PRIMARY KEY (id);


--
-- Name: task_visibility task_visibility_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_visibility
    ADD CONSTRAINT task_visibility_pkey PRIMARY KEY (id);


--
-- Name: tasks tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_pkey PRIMARY KEY (id);


--
-- Name: telemedicine_rooms telemedicine_rooms_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.telemedicine_rooms
    ADD CONSTRAINT telemedicine_rooms_pkey PRIMARY KEY (id);


--
-- Name: therapist_commissions therapist_commissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.therapist_commissions
    ADD CONSTRAINT therapist_commissions_pkey PRIMARY KEY (id);


--
-- Name: time_entries time_entries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.time_entries
    ADD CONSTRAINT time_entries_pkey PRIMARY KEY (id);


--
-- Name: timer_drafts timer_drafts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.timer_drafts
    ADD CONSTRAINT timer_drafts_pkey PRIMARY KEY (user_id);


--
-- Name: transacoes transacoes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transacoes
    ADD CONSTRAINT transacoes_pkey PRIMARY KEY (id);


--
-- Name: transactions transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_pkey PRIMARY KEY (id);


--
-- Name: treatment_cycles treatment_cycles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_cycles
    ADD CONSTRAINT treatment_cycles_pkey PRIMARY KEY (id);


--
-- Name: treatment_plans treatment_plans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_plans
    ADD CONSTRAINT treatment_plans_pkey PRIMARY KEY (id);


--
-- Name: treatment_sessions treatment_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_sessions
    ADD CONSTRAINT treatment_sessions_pkey PRIMARY KEY (id);


--
-- Name: patients unique_patient_email_org; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patients
    ADD CONSTRAINT unique_patient_email_org UNIQUE (organization_id, email);


--
-- Name: autocomplete_catalog uq_catalog_type_name; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.autocomplete_catalog
    ADD CONSTRAINT uq_catalog_type_name UNIQUE (type, name);


--
-- Name: commission_payouts uq_commission_payouts; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.commission_payouts
    ADD CONSTRAINT uq_commission_payouts UNIQUE (organization_id, therapist_id, period_start, period_end);


--
-- Name: user_agenda_appearance user_agenda_appearance_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_agenda_appearance
    ADD CONSTRAINT user_agenda_appearance_pkey PRIMARY KEY (id);


--
-- Name: user_inventory user_inventory_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_inventory
    ADD CONSTRAINT user_inventory_pkey PRIMARY KEY (id);


--
-- Name: user_inventory user_inventory_user_item_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_inventory
    ADD CONSTRAINT user_inventory_user_item_unique UNIQUE (user_id, item_id);


--
-- Name: user_invitations user_invitations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_invitations
    ADD CONSTRAINT user_invitations_pkey PRIMARY KEY (id);


--
-- Name: user_invitations user_invitations_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_invitations
    ADD CONSTRAINT user_invitations_token_key UNIQUE (token);


--
-- Name: user_vouchers user_vouchers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_vouchers
    ADD CONSTRAINT user_vouchers_pkey PRIMARY KEY (id);


--
-- Name: voucher_checkout_sessions voucher_checkout_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.voucher_checkout_sessions
    ADD CONSTRAINT voucher_checkout_sessions_pkey PRIMARY KEY (id);


--
-- Name: vouchers vouchers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vouchers
    ADD CONSTRAINT vouchers_pkey PRIMARY KEY (id);


--
-- Name: wa_assignments wa_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_assignments
    ADD CONSTRAINT wa_assignments_pkey PRIMARY KEY (id);


--
-- Name: wa_automation_rules wa_automation_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_automation_rules
    ADD CONSTRAINT wa_automation_rules_pkey PRIMARY KEY (id);


--
-- Name: wa_conversation_tags wa_conversation_tags_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_conversation_tags
    ADD CONSTRAINT wa_conversation_tags_pkey PRIMARY KEY (id);


--
-- Name: wa_conversations wa_conversations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_conversations
    ADD CONSTRAINT wa_conversations_pkey PRIMARY KEY (id);


--
-- Name: wa_dlq_messages wa_dlq_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_dlq_messages
    ADD CONSTRAINT wa_dlq_messages_pkey PRIMARY KEY (message_id);


--
-- Name: wa_internal_notes wa_internal_notes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_internal_notes
    ADD CONSTRAINT wa_internal_notes_pkey PRIMARY KEY (id);


--
-- Name: wa_messages wa_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_messages
    ADD CONSTRAINT wa_messages_pkey PRIMARY KEY (id);


--
-- Name: wa_opt_in_out wa_opt_in_out_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_opt_in_out
    ADD CONSTRAINT wa_opt_in_out_pkey PRIMARY KEY (id);


--
-- Name: wa_quick_replies wa_quick_replies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_quick_replies
    ADD CONSTRAINT wa_quick_replies_pkey PRIMARY KEY (id);


--
-- Name: wa_raw_events wa_raw_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_raw_events
    ADD CONSTRAINT wa_raw_events_pkey PRIMARY KEY (id);


--
-- Name: wa_sla_config wa_sla_config_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_sla_config
    ADD CONSTRAINT wa_sla_config_pkey PRIMARY KEY (id);


--
-- Name: wa_sla_tracking wa_sla_tracking_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_sla_tracking
    ADD CONSTRAINT wa_sla_tracking_pkey PRIMARY KEY (id);


--
-- Name: wa_tags wa_tags_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_tags
    ADD CONSTRAINT wa_tags_pkey PRIMARY KEY (id);


--
-- Name: wearable_data wearable_data_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wearable_data
    ADD CONSTRAINT wearable_data_pkey PRIMARY KEY (id);


--
-- Name: wearable_oauth_tokens wearable_oauth_tokens_patient_id_provider_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wearable_oauth_tokens
    ADD CONSTRAINT wearable_oauth_tokens_patient_id_provider_key UNIQUE (patient_id, provider);


--
-- Name: wearable_oauth_tokens wearable_oauth_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wearable_oauth_tokens
    ADD CONSTRAINT wearable_oauth_tokens_pkey PRIMARY KEY (id);


--
-- Name: weekly_challenges weekly_challenges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.weekly_challenges
    ADD CONSTRAINT weekly_challenges_pkey PRIMARY KEY (id);


--
-- Name: whatsapp_automation_log whatsapp_automation_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_automation_log
    ADD CONSTRAINT whatsapp_automation_log_pkey PRIMARY KEY (id);


--
-- Name: whatsapp_contacts whatsapp_contacts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_contacts
    ADD CONSTRAINT whatsapp_contacts_pkey PRIMARY KEY (id);


--
-- Name: whatsapp_exercise_queue whatsapp_exercise_queue_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_exercise_queue
    ADD CONSTRAINT whatsapp_exercise_queue_pkey PRIMARY KEY (id);


--
-- Name: whatsapp_messages whatsapp_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_messages
    ADD CONSTRAINT whatsapp_messages_pkey PRIMARY KEY (id);


--
-- Name: whatsapp_pending_replies whatsapp_pending_replies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_pending_replies
    ADD CONSTRAINT whatsapp_pending_replies_pkey PRIMARY KEY (id);


--
-- Name: wiki_categories wiki_categories_organization_id_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wiki_categories
    ADD CONSTRAINT wiki_categories_organization_id_slug_key UNIQUE (organization_id, slug);


--
-- Name: wiki_categories wiki_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wiki_categories
    ADD CONSTRAINT wiki_categories_pkey PRIMARY KEY (id);


--
-- Name: wiki_comments wiki_comments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wiki_comments
    ADD CONSTRAINT wiki_comments_pkey PRIMARY KEY (id);


--
-- Name: wiki_dictionary wiki_dictionary_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wiki_dictionary
    ADD CONSTRAINT wiki_dictionary_pkey PRIMARY KEY (id);


--
-- Name: wiki_page_versions wiki_page_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wiki_page_versions
    ADD CONSTRAINT wiki_page_versions_pkey PRIMARY KEY (id);


--
-- Name: wiki_pages wiki_pages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wiki_pages
    ADD CONSTRAINT wiki_pages_pkey PRIMARY KEY (id);


--
-- Name: wiki_pages wiki_pages_slug_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wiki_pages
    ADD CONSTRAINT wiki_pages_slug_unique UNIQUE (slug);


--
-- Name: xp_transactions xp_transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xp_transactions
    ADD CONSTRAINT xp_transactions_pkey PRIMARY KEY (id);


--
-- Name: zenfisio_artifact_cleanup_backup_20260730 zenfisio_artifact_cleanup_backup_20260730_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.zenfisio_artifact_cleanup_backup_20260730
    ADD CONSTRAINT zenfisio_artifact_cleanup_backup_20260730_pkey PRIMARY KEY (record_id);


--
-- Name: account_userId_idx; Type: INDEX; Schema: neon_auth; Owner: -
--

CREATE INDEX "account_userId_idx" ON neon_auth.account USING btree ("userId");


--
-- Name: invitation_email_idx; Type: INDEX; Schema: neon_auth; Owner: -
--

CREATE INDEX invitation_email_idx ON neon_auth.invitation USING btree (email);


--
-- Name: invitation_organizationId_idx; Type: INDEX; Schema: neon_auth; Owner: -
--

CREATE INDEX "invitation_organizationId_idx" ON neon_auth.invitation USING btree ("organizationId");


--
-- Name: member_organizationId_idx; Type: INDEX; Schema: neon_auth; Owner: -
--

CREATE INDEX "member_organizationId_idx" ON neon_auth.member USING btree ("organizationId");


--
-- Name: member_userId_idx; Type: INDEX; Schema: neon_auth; Owner: -
--

CREATE INDEX "member_userId_idx" ON neon_auth.member USING btree ("userId");


--
-- Name: organization_slug_uidx; Type: INDEX; Schema: neon_auth; Owner: -
--

CREATE UNIQUE INDEX organization_slug_uidx ON neon_auth.organization USING btree (slug);


--
-- Name: session_userId_idx; Type: INDEX; Schema: neon_auth; Owner: -
--

CREATE INDEX "session_userId_idx" ON neon_auth.session USING btree ("userId");


--
-- Name: verification_identifier_idx; Type: INDEX; Schema: neon_auth; Owner: -
--

CREATE INDEX verification_identifier_idx ON neon_auth.verification USING btree (identifier);


--
-- Name: agent_memories_org_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX agent_memories_org_idx ON public.agent_memories USING btree (organization_id);


--
-- Name: agent_memories_patient_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX agent_memories_patient_idx ON public.agent_memories USING btree (patient_id) WHERE (patient_id IS NOT NULL);


--
-- Name: agent_memories_vector_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX agent_memories_vector_idx ON public.agent_memories USING hnsw (embedding public.vector_cosine_ops) WITH (m='16', ef_construction='64');


--
-- Name: audio_transcription_budgets_org_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX audio_transcription_budgets_org_idx ON public.audio_transcription_budgets USING btree (organization_id, professional_user_id);


--
-- Name: audio_transcription_budgets_org_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX audio_transcription_budgets_org_unique ON public.audio_transcription_budgets USING btree (organization_id) WHERE (professional_user_id IS NULL);


--
-- Name: audio_transcription_budgets_professional_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX audio_transcription_budgets_professional_unique ON public.audio_transcription_budgets USING btree (organization_id, professional_user_id) WHERE (professional_user_id IS NOT NULL);


--
-- Name: clinical_embeddings_vector_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX clinical_embeddings_vector_idx ON public.clinical_embeddings USING hnsw (embedding public.vector_cosine_ops) WITH (m='16', ef_construction='64');


--
-- Name: clinical_extractions_unique_occurrence; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX clinical_extractions_unique_occurrence ON public.clinical_extractions USING btree (source_table, source_id, category, code, COALESCE(source_start, '-1'::integer));


--
-- Name: crm_campanhas_org_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX crm_campanhas_org_idx ON public.crm_campanhas USING btree (organization_id);


--
-- Name: crm_tarefas_lead_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX crm_tarefas_lead_idx ON public.crm_tarefas USING btree (lead_id);


--
-- Name: discharge_events_unique_dia_escopo; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX discharge_events_unique_dia_escopo ON public.discharge_events USING btree (patient_id, discharged_at, COALESCE(scope, ''::text));


--
-- Name: idx_achievements_log_patient_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_achievements_log_patient_id ON public.achievements_log USING btree (patient_id);


--
-- Name: idx_activity_lab_clinic_profiles_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_activity_lab_clinic_profiles_org ON public.activity_lab_clinic_profiles USING btree (organization_id);


--
-- Name: idx_activity_lab_sessions_org_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_activity_lab_sessions_org_created ON public.activity_lab_sessions USING btree (organization_id, created_at DESC);


--
-- Name: idx_activity_lab_sessions_org_patient_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_activity_lab_sessions_org_patient_created ON public.activity_lab_sessions USING btree (organization_id, patient_id, created_at DESC);


--
-- Name: idx_adherence_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_adherence_patient ON public.patient_adherence_predictions USING btree (patient_id);


--
-- Name: idx_ai_config_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ai_config_org ON public.ai_config USING btree (organization_id);


--
-- Name: idx_ai_models_available; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ai_models_available ON public.ai_models USING btree (is_available) WHERE (is_available = true);


--
-- Name: idx_ai_models_provider; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ai_models_provider ON public.ai_models USING btree (provider);


--
-- Name: idx_ai_usage_events_org_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ai_usage_events_org_created ON public.ai_usage_events USING btree (organization_id, created_at DESC);


--
-- Name: idx_ai_usage_events_task_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ai_usage_events_task_status ON public.ai_usage_events USING btree (task_type, status, created_at DESC);


--
-- Name: idx_ai_usage_logs_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ai_usage_logs_created ON public.ai_usage_logs USING btree (created_at);


--
-- Name: idx_ai_usage_logs_model; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ai_usage_logs_model ON public.ai_usage_logs USING btree (model_id);


--
-- Name: idx_ai_usage_logs_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ai_usage_logs_org ON public.ai_usage_logs USING btree (organization_id);


--
-- Name: idx_ai_usage_org_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ai_usage_org_created ON public.ai_usage USING btree (organization_id, created_at DESC);


--
-- Name: idx_announcement_reads_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_announcement_reads_user_id ON public.announcement_reads USING btree (user_id);


--
-- Name: idx_appointment_status_settings_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointment_status_settings_org ON public.appointment_status_settings USING btree (organization_id);


--
-- Name: idx_appointment_status_settings_org_active_sort; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointment_status_settings_org_active_sort ON public.appointment_status_settings USING btree (organization_id, is_active, sort_order);


--
-- Name: idx_appointment_types_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointment_types_org ON public.appointment_types USING btree (organization_id);


--
-- Name: idx_appointments_checkin_token; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_appointments_checkin_token ON public.appointments USING btree (checkin_token) WHERE (checkin_token IS NOT NULL);


--
-- Name: idx_appointments_contact_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_contact_id ON public.appointments USING btree (contact_id);


--
-- Name: idx_appointments_org_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_org_date ON public.appointments USING btree (organization_id, date DESC);


--
-- Name: idx_appointments_org_date_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_org_date_time ON public.appointments USING btree (organization_id, date, start_time);


--
-- Name: idx_appointments_org_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_org_patient ON public.appointments USING btree (organization_id, patient_id);


--
-- Name: idx_appointments_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_organization_id ON public.appointments USING btree (organization_id);


--
-- Name: idx_appointments_patient_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_patient_date ON public.appointments USING btree (patient_id, date DESC);


--
-- Name: idx_appointments_patient_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_patient_id ON public.appointments USING btree (patient_id);


--
-- Name: idx_appointments_patient_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_patient_org ON public.appointments USING btree (patient_id, organization_id, date DESC);


--
-- Name: idx_appointments_room_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_room_id ON public.appointments USING btree (room_id);


--
-- Name: idx_appointments_stats; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_stats ON public.appointments USING btree (organization_id, patient_id, date DESC, status) WHERE (((status)::text = ANY ((ARRAY['completed'::character varying, 'scheduled'::character varying, 'confirmed'::character varying, 'realizado'::character varying, 'agendado'::character varying, 'confirmado'::character varying])::text[])) OR (status IS NULL));


--
-- Name: idx_appointments_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_status ON public.appointments USING btree (organization_id, status);


--
-- Name: idx_appointments_therapist_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_therapist_date ON public.appointments USING btree (therapist_id, date);


--
-- Name: idx_appointments_time_conflict; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_time_conflict ON public.appointments USING btree (therapist_id, date, start_time, end_time) WHERE ((status)::text <> ALL ((ARRAY['cancelled'::character varying, 'no_show'::character varying, 'rescheduled'::character varying, 'cancelado'::character varying, 'faltou'::character varying, 'remarcado'::character varying])::text[]));


--
-- Name: idx_appt_reminder_log_sent_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appt_reminder_log_sent_at ON public.appointment_reminder_log USING btree (sent_at);


--
-- Name: idx_articles_org_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_articles_org_id ON public.articles USING btree (organization_id);


--
-- Name: idx_asset_annotations_asset; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_asset_annotations_asset ON public.asset_annotations USING btree (asset_id, version DESC);


--
-- Name: idx_atestado_templates_org_nome; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_atestado_templates_org_nome ON public.atestado_templates USING btree (organization_id, nome);


--
-- Name: idx_audit_logs_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_logs_entity ON public.audit_logs USING btree (entity_type, entity_id, created_at DESC);


--
-- Name: idx_audit_logs_org_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_logs_org_created ON public.audit_logs USING btree (organization_id, created_at DESC);


--
-- Name: idx_audit_logs_org_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_logs_org_date ON public.audit_logs USING btree (organization_id, created_at);


--
-- Name: idx_autocomplete_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_autocomplete_name ON public.autocomplete_catalog USING btree (name);


--
-- Name: idx_autocomplete_type_approved; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_autocomplete_type_approved ON public.autocomplete_catalog USING btree (type, is_approved);


--
-- Name: idx_automation_logs_org_started; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_automation_logs_org_started ON public.automation_logs USING btree (organization_id, started_at DESC);


--
-- Name: idx_automation_logs_org_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_automation_logs_org_status ON public.automation_logs USING btree (organization_id, status, started_at DESC);


--
-- Name: idx_automations_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_automations_org ON public.automations USING btree (org_id);


--
-- Name: idx_automations_trigger; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_automations_trigger ON public.automations USING btree (org_id, trigger_event) WHERE (enabled = true);


--
-- Name: idx_bio_annotations_assessment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bio_annotations_assessment ON public.biomechanics_annotations USING btree (assessment_id);


--
-- Name: idx_bio_annotations_media; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bio_annotations_media ON public.biomechanics_annotations USING btree (media_id);


--
-- Name: idx_bio_events_assessment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bio_events_assessment ON public.biomechanics_events USING btree (assessment_id);


--
-- Name: idx_bio_events_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bio_events_type ON public.biomechanics_events USING btree (event_type);


--
-- Name: idx_bio_frames_assessment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bio_frames_assessment ON public.biomechanics_frames USING btree (assessment_id);


--
-- Name: idx_bio_frames_media; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bio_frames_media ON public.biomechanics_frames USING btree (media_id);


--
-- Name: idx_bio_jobs_assessment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bio_jobs_assessment ON public.biomechanics_jobs USING btree (assessment_id);


--
-- Name: idx_bio_jobs_org_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bio_jobs_org_status ON public.biomechanics_jobs USING btree (organization_id, status);


--
-- Name: idx_bio_jobs_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bio_jobs_patient ON public.biomechanics_jobs USING btree (patient_id);


--
-- Name: idx_bio_media_assessment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bio_media_assessment ON public.biomechanics_media USING btree (assessment_id);


--
-- Name: idx_bio_media_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bio_media_org ON public.biomechanics_media USING btree (organization_id);


--
-- Name: idx_bio_media_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bio_media_patient ON public.biomechanics_media USING btree (patient_id);


--
-- Name: idx_bio_metric_live; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bio_metric_live ON public.biomechanics_metrics USING btree (assessment_id) WHERE (superseded_at IS NULL);


--
-- Name: idx_bio_protocol_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bio_protocol_category ON public.biomechanics_protocols USING btree (category);


--
-- Name: idx_bio_protocol_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bio_protocol_org ON public.biomechanics_protocols USING btree (organization_id);


--
-- Name: idx_bio_protocol_org_slug_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_bio_protocol_org_slug_unique ON public.biomechanics_protocols USING btree (organization_id, slug) WHERE (organization_id IS NOT NULL);


--
-- Name: idx_bio_protocol_slug; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bio_protocol_slug ON public.biomechanics_protocols USING btree (slug);


--
-- Name: idx_bio_protocol_system_slug_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_bio_protocol_system_slug_unique ON public.biomechanics_protocols USING btree (slug) WHERE (organization_id IS NULL);


--
-- Name: idx_bio_review_assessment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bio_review_assessment ON public.biomechanics_review_actions USING btree (assessment_id);


--
-- Name: idx_bio_review_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bio_review_org ON public.biomechanics_review_actions USING btree (organization_id);


--
-- Name: idx_biomechanics_job_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_biomechanics_job_id ON public.biomechanics_assessments USING btree (job_id);


--
-- Name: idx_biomechanics_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_biomechanics_organization_id ON public.biomechanics_assessments USING btree (organization_id);


--
-- Name: idx_biomechanics_patient_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_biomechanics_patient_id ON public.biomechanics_assessments USING btree (patient_id);


--
-- Name: idx_biomechanics_primary_media_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_biomechanics_primary_media_id ON public.biomechanics_assessments USING btree (primary_media_id);


--
-- Name: idx_biomechanics_protocol_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_biomechanics_protocol_id ON public.biomechanics_assessments USING btree (protocol_id);


--
-- Name: idx_biomechanics_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_biomechanics_type ON public.biomechanics_assessments USING btree (type);


--
-- Name: idx_blocked_slots_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_blocked_slots_organization_id ON public.blocked_slots USING btree (organization_id);


--
-- Name: idx_blocked_slots_room_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_blocked_slots_room_date ON public.blocked_slots USING btree (room_id, date);


--
-- Name: idx_blocked_slots_therapist_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_blocked_slots_therapist_date ON public.blocked_slots USING btree (therapist_id, date);


--
-- Name: idx_blocked_times_org_dates; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_blocked_times_org_dates ON public.blocked_times USING btree (organization_id, start_date, end_date);


--
-- Name: idx_board_automations_board_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_board_automations_board_active ON public.board_automations USING btree (board_id, is_active);


--
-- Name: idx_board_automations_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_board_automations_org ON public.board_automations USING btree (organization_id);


--
-- Name: idx_board_columns_board_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_board_columns_board_id ON public.board_columns USING btree (board_id);


--
-- Name: idx_board_labels_board; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_board_labels_board ON public.board_labels USING btree (board_id);


--
-- Name: idx_board_labels_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_board_labels_org ON public.board_labels USING btree (organization_id);


--
-- Name: idx_boards_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_boards_organization_id ON public.boards USING btree (organization_id);


--
-- Name: idx_business_hours_org_day; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_business_hours_org_day ON public.business_hours USING btree (organization_id, day_of_week);


--
-- Name: idx_business_metrics_org_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_business_metrics_org_date ON public.business_metrics USING btree (organization_id, metric_date);


--
-- Name: idx_campanha_envios_meta_message_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_campanha_envios_meta_message_id ON public.crm_campanha_envios USING btree (meta_message_id);


--
-- Name: idx_cancellation_rules_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cancellation_rules_org ON public.cancellation_rules USING btree (organization_id);


--
-- Name: idx_centros_custo_org_nome; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_centros_custo_org_nome ON public.centros_custo USING btree (organization_id, nome);


--
-- Name: idx_checklist_templates_board; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_checklist_templates_board ON public.board_checklist_templates USING btree (board_id);


--
-- Name: idx_checklist_templates_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_checklist_templates_org ON public.board_checklist_templates USING btree (organization_id);


--
-- Name: idx_clinic_inventory_org_active_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clinic_inventory_org_active_name ON public.clinic_inventory USING btree (organization_id, is_active, item_name);


--
-- Name: idx_clinical_access_logs_org_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clinical_access_logs_org_created ON public.clinical_access_logs USING btree (organization_id, created_at DESC);


--
-- Name: idx_clinical_access_logs_patient_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clinical_access_logs_patient_created ON public.clinical_access_logs USING btree (patient_id, created_at DESC) WHERE (patient_id IS NOT NULL);


--
-- Name: idx_clinical_access_logs_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clinical_access_logs_session ON public.clinical_access_logs USING btree (session_id) WHERE (session_id IS NOT NULL);


--
-- Name: idx_clinical_access_logs_user_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clinical_access_logs_user_created ON public.clinical_access_logs USING btree (user_id, created_at DESC);


--
-- Name: idx_clinical_alerts_patient_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clinical_alerts_patient_pending ON public.clinical_alerts USING btree (patient_id, created_at DESC) WHERE ((status)::text = 'pending'::text);


--
-- Name: idx_clinical_alerts_status_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clinical_alerts_status_created ON public.clinical_alerts USING btree (status, created_at DESC);


--
-- Name: idx_clinical_benchmarks_category_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clinical_benchmarks_category_name ON public.clinical_benchmarks USING btree (benchmark_category, benchmark_name);


--
-- Name: idx_clinical_extractions_code; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clinical_extractions_code ON public.clinical_extractions USING btree (organization_id, category, code) WHERE (rejected = false);


--
-- Name: idx_clinical_extractions_lexicon; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clinical_extractions_lexicon ON public.clinical_extractions USING btree (lexicon_version) WHERE (method = 'parser'::text);


--
-- Name: idx_clinical_extractions_metricas; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clinical_extractions_metricas ON public.clinical_extractions USING btree (source_id, category, value_numeric) WHERE ((source_table = 'sessions'::text) AND (rejected = false) AND (category = ANY (ARRAY['carga'::text, 'eva'::text])));


--
-- Name: idx_clinical_extractions_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clinical_extractions_patient ON public.clinical_extractions USING btree (organization_id, patient_id, category);


--
-- Name: idx_clinical_extractions_plateau; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clinical_extractions_plateau ON public.clinical_extractions USING btree (source_id, code) WHERE ((source_table = 'sessions'::text) AND (rejected = false) AND (category = ANY (ARRAY['conduta'::text, 'regiao'::text])));


--
-- Name: idx_clinical_extractions_source; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clinical_extractions_source ON public.clinical_extractions USING btree (source_table, source_id);


--
-- Name: idx_clinical_test_templates_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clinical_test_templates_name ON public.clinical_test_templates USING btree (name);


--
-- Name: idx_clinical_test_templates_org_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clinical_test_templates_org_name ON public.clinical_test_templates USING btree (organization_id, name);


--
-- Name: idx_commission_payouts_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_commission_payouts_org ON public.commission_payouts USING btree (organization_id);


--
-- Name: idx_commission_payouts_therapist; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_commission_payouts_therapist ON public.commission_payouts USING btree (therapist_id);


--
-- Name: idx_communication_logs_org_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_communication_logs_org_created ON public.communication_logs USING btree (organization_id, created_at DESC);


--
-- Name: idx_communication_logs_org_type_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_communication_logs_org_type_status ON public.communication_logs USING btree (organization_id, type, status);


--
-- Name: idx_communication_logs_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_communication_logs_patient ON public.communication_logs USING btree (patient_id, created_at DESC);


--
-- Name: idx_contact_activities_contact_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_contact_activities_contact_created ON public.contact_activities USING btree (contact_id, created_at DESC);


--
-- Name: idx_contact_activities_org_tipo; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_contact_activities_org_tipo ON public.contact_activities USING btree (organization_id, tipo);


--
-- Name: idx_contact_scores_contact_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_contact_scores_contact_created ON public.contact_scores USING btree (contact_id, created_at DESC);


--
-- Name: idx_contacts_metadata_gin; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_contacts_metadata_gin ON public.contacts USING gin (metadata jsonb_path_ops);


--
-- Name: idx_contacts_org_owner; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_contacts_org_owner ON public.contacts USING btree (organization_id, owner_id);


--
-- Name: idx_contacts_org_stage; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_contacts_org_stage ON public.contacts USING btree (organization_id, lifecycle_stage);


--
-- Name: idx_contacts_org_temp; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_contacts_org_temp ON public.contacts USING btree (organization_id, score_temperature);


--
-- Name: idx_contacts_org_updated; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_contacts_org_updated ON public.contacts USING btree (organization_id, updated_at DESC);


--
-- Name: idx_contas_financeiras_org_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_contas_financeiras_org_patient ON public.contas_financeiras USING btree (organization_id, patient_id);


--
-- Name: idx_contas_financeiras_org_status_vencimento; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_contas_financeiras_org_status_vencimento ON public.contas_financeiras USING btree (organization_id, status, data_vencimento);


--
-- Name: idx_contas_financeiras_org_tipo; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_contas_financeiras_org_tipo ON public.contas_financeiras USING btree (organization_id, tipo);


--
-- Name: idx_content_calendar_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_content_calendar_org ON public.content_calendar USING btree (organization_id);


--
-- Name: idx_contrato_templates_org_nome; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_contrato_templates_org_nome ON public.contrato_templates USING btree (organization_id, nome);


--
-- Name: idx_convenio_reports_org_emissao; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_convenio_reports_org_emissao ON public.convenio_reports USING btree (organization_id, data_emissao DESC);


--
-- Name: idx_convenio_reports_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_convenio_reports_patient ON public.convenio_reports USING btree (patient_id, data_emissao DESC);


--
-- Name: idx_convenios_org_nome; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_convenios_org_nome ON public.convenios USING btree (organization_id, nome);


--
-- Name: idx_crm_auto_exec_contact; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_crm_auto_exec_contact ON public.crm_automation_executions USING btree (contact_id, created_at DESC);


--
-- Name: idx_crm_auto_exec_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_crm_auto_exec_pending ON public.crm_automation_executions USING btree (scheduled_for) WHERE (status = 'pending'::text);


--
-- Name: idx_crm_auto_exec_rule_contact_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_crm_auto_exec_rule_contact_created ON public.crm_automation_executions USING btree (rule_id, contact_id, created_at DESC);


--
-- Name: idx_crm_auto_rules_org_trig; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_crm_auto_rules_org_trig ON public.crm_automation_rules USING btree (organization_id, gatilho_tipo) WHERE ativo;


--
-- Name: idx_crm_tarefas_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_crm_tarefas_org ON public.crm_tarefas USING btree (organization_id);


--
-- Name: idx_daily_quests_org_patient_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_daily_quests_org_patient_date ON public.daily_quests USING btree (organization_id, patient_id, date);


--
-- Name: idx_discharge_events_org_data; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_discharge_events_org_data ON public.discharge_events USING btree (organization_id, discharged_at DESC);


--
-- Name: idx_discharge_events_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_discharge_events_patient ON public.discharge_events USING btree (patient_id, discharged_at DESC);


--
-- Name: idx_discharge_events_pendentes; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_discharge_events_pendentes ON public.discharge_events USING btree (organization_id) WHERE ((origin = 'texto'::text) AND (confirmed_by IS NULL));


--
-- Name: idx_doctors_name_trgm; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_doctors_name_trgm ON public.doctors USING gin (name public.gin_trgm_ops);


--
-- Name: idx_doctors_org_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_doctors_org_active ON public.doctors USING btree (organization_id, is_active);


--
-- Name: idx_doctors_specialty; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_doctors_specialty ON public.doctors USING btree (specialty) WHERE (specialty IS NOT NULL);


--
-- Name: idx_doctors_tsv; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_doctors_tsv ON public.doctors USING gin (to_tsvector('portuguese'::regconfig, ((((name || ' '::text) || COALESCE(specialty, ''::text)) || ' '::text) || COALESCE(clinic_name, ''::text))));


--
-- Name: idx_document_signatures_doc; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_document_signatures_doc ON public.document_signatures USING btree (document_id, signed_at DESC);


--
-- Name: idx_document_signatures_hash; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_document_signatures_hash ON public.document_signatures USING btree (document_id, signature_hash);


--
-- Name: idx_empresas_parceiras_org_nome; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_empresas_parceiras_org_nome ON public.empresas_parceiras USING btree (organization_id, nome);


--
-- Name: idx_evaluation_form_fields_form_ordem; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_evaluation_form_fields_form_ordem ON public.evaluation_form_fields USING btree (form_id, ordem);


--
-- Name: idx_evaluation_forms_org_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_evaluation_forms_org_created ON public.evaluation_forms USING btree (organization_id, created_at DESC);


--
-- Name: idx_evaluation_forms_org_nome; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_evaluation_forms_org_nome ON public.evaluation_forms USING btree (organization_id, nome);


--
-- Name: idx_evento_templates_org_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_evento_templates_org_created ON public.evento_templates USING btree (organization_id, created_at DESC);


--
-- Name: idx_eventos_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_eventos_org ON public.eventos USING btree (organization_id);


--
-- Name: idx_evidence_collection_items_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_evidence_collection_items_order ON public.evidence_collection_items USING btree (organization_id, collection_id, "position", created_at) WHERE (deleted_at IS NULL);


--
-- Name: idx_evidence_collections_workspace; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_evidence_collections_workspace ON public.evidence_collections USING btree (organization_id, updated_at DESC, id DESC) WHERE (deleted_at IS NULL);


--
-- Name: idx_evidence_comparisons_workspace; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_evidence_comparisons_workspace ON public.evidence_comparisons USING btree (organization_id, updated_at DESC, id DESC) WHERE (deleted_at IS NULL);


--
-- Name: idx_evidence_links_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_evidence_links_org ON public.evidence_links USING btree (org_id);


--
-- Name: idx_evidence_links_target; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_evidence_links_target ON public.evidence_links USING btree (org_id, target_type, target_id);


--
-- Name: idx_evidence_reviews_workspace; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_evidence_reviews_workspace ON public.evidence_reviews USING btree (organization_id, article_id, updated_at DESC) WHERE (deleted_at IS NULL);


--
-- Name: idx_evolution_measurements_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_evolution_measurements_patient ON public.evolution_measurements USING btree (organization_id, patient_id, measured_at DESC);


--
-- Name: idx_evolution_templates_org_nome; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_evolution_templates_org_nome ON public.evolution_templates USING btree (organization_id, nome);


--
-- Name: idx_evolution_templates_org_tipo_ativo; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_evolution_templates_org_tipo_ativo ON public.evolution_templates USING btree (organization_id, tipo, ativo, created_at DESC);


--
-- Name: idx_evolution_versions_record; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_evolution_versions_record ON public.evolution_versions USING btree (soap_record_id, saved_at DESC);


--
-- Name: idx_exercise_categories_org_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_categories_org_id ON public.exercise_categories USING btree (organization_id);


--
-- Name: idx_exercise_categories_parent_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_categories_parent_id ON public.exercise_categories USING btree (parent_id);


--
-- Name: idx_exercise_categories_slug; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_categories_slug ON public.exercise_categories USING btree (slug);


--
-- Name: idx_exercise_evidence_exercise; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_evidence_exercise ON public.exercise_evidence USING btree (exercise_id);


--
-- Name: idx_exercise_evidence_level; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_evidence_level ON public.exercise_evidence USING btree (evidence_level);


--
-- Name: idx_exercise_favorites_exercise_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_favorites_exercise_id ON public.exercise_favorites USING btree (exercise_id);


--
-- Name: idx_exercise_favorites_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_favorites_organization_id ON public.exercise_favorites USING btree (organization_id);


--
-- Name: idx_exercise_favorites_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_favorites_user_id ON public.exercise_favorites USING btree (user_id);


--
-- Name: idx_exercise_media_exercise_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_media_exercise_id ON public.exercise_media_attachments USING btree (exercise_id);


--
-- Name: idx_exercise_media_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_media_order ON public.exercise_media_attachments USING btree (order_index);


--
-- Name: idx_exercise_plan_items_plan; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_plan_items_plan ON public.exercise_plan_items USING btree (plan_id, order_index);


--
-- Name: idx_exercise_plans_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_plans_patient ON public.exercise_plans USING btree (patient_id, created_at DESC);


--
-- Name: idx_exercise_prescriptions_org_patient_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_prescriptions_org_patient_created ON public.exercise_prescriptions USING btree (organization_id, patient_id, created_at DESC);


--
-- Name: idx_exercise_prescriptions_org_status_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_prescriptions_org_status_created ON public.exercise_prescriptions USING btree (organization_id, status, created_at DESC);


--
-- Name: idx_exercise_prescriptions_qr_code; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_prescriptions_qr_code ON public.exercise_prescriptions USING btree (qr_code);


--
-- Name: idx_exercise_protocols_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_protocols_organization_id ON public.exercise_protocols USING btree (organization_id);


--
-- Name: idx_exercise_protocols_protocol_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_protocols_protocol_type ON public.exercise_protocols USING btree (protocol_type);


--
-- Name: idx_exercise_protocols_slug; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_protocols_slug ON public.exercise_protocols USING btree (slug);


--
-- Name: idx_exercise_sessions_exercise; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_sessions_exercise ON public.exercise_sessions USING btree (exercise_id, created_at DESC);


--
-- Name: idx_exercise_sessions_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_sessions_patient ON public.exercise_sessions USING btree (patient_id, created_at DESC);


--
-- Name: idx_exercise_template_items_template_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_template_items_template_id ON public.exercise_template_items USING btree (template_id);


--
-- Name: idx_exercise_templates_org_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_templates_org_id ON public.exercise_templates USING btree (organization_id);


--
-- Name: idx_exercise_videos_exercise_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_videos_exercise_created ON public.exercise_videos USING btree (exercise_id, created_at DESC);


--
-- Name: idx_exercise_videos_org_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercise_videos_org_created ON public.exercise_videos USING btree (organization_id, created_at DESC);


--
-- Name: idx_exercise_videos_stream_id; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_exercise_videos_stream_id ON public.exercise_videos USING btree (stream_id) WHERE (stream_id IS NOT NULL);


--
-- Name: idx_exercises_active_public; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercises_active_public ON public.exercises USING btree (is_active, is_public);


--
-- Name: idx_exercises_category_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercises_category_id ON public.exercises USING btree (category_id);


--
-- Name: idx_exercises_is_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercises_is_active ON public.exercises USING btree (is_active);


--
-- Name: idx_exercises_name_search; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercises_name_search ON public.exercises USING gin (to_tsvector('portuguese'::regconfig, (name)::text));


--
-- Name: idx_exercises_name_trgm; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercises_name_trgm ON public.exercises USING gin (name public.gin_trgm_ops);


--
-- Name: idx_exercises_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercises_organization_id ON public.exercises USING btree (organization_id);


--
-- Name: idx_exercises_slug; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercises_slug ON public.exercises USING btree (slug);


--
-- Name: idx_feriados_org_data; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_feriados_org_data ON public.feriados USING btree (organization_id, data);


--
-- Name: idx_fisio_link_analytics_slug; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_fisio_link_analytics_slug ON public.fisio_link_analytics USING btree (slug);


--
-- Name: idx_force_sessions_org_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_force_sessions_org_created_at ON public.force_sessions USING btree (organization_id, created_at DESC);


--
-- Name: idx_formas_pagamento_org_nome; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_formas_pagamento_org_nome ON public.formas_pagamento USING btree (organization_id, nome);


--
-- Name: idx_fornecedores_org_razao_social; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_fornecedores_org_razao_social ON public.fornecedores USING btree (organization_id, razao_social);


--
-- Name: idx_gamification_notifications_patient_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_gamification_notifications_patient_created ON public.gamification_notifications USING btree (patient_id, created_at DESC);


--
-- Name: idx_gamification_notifications_patient_read; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_gamification_notifications_patient_read ON public.gamification_notifications USING btree (patient_id, read, created_at DESC);


--
-- Name: idx_generated_reports_org_patient_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_generated_reports_org_patient_created ON public.generated_reports USING btree (organization_id, patient_id, created_at DESC);


--
-- Name: idx_generated_reports_org_type_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_generated_reports_org_type_created ON public.generated_reports USING btree (organization_id, report_type, created_at DESC);


--
-- Name: idx_goal_profiles_org_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_goal_profiles_org_status ON public.goal_profiles USING btree (organization_id, status, updated_at DESC);


--
-- Name: idx_goals_medical_record_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_goals_medical_record_id ON public.goals USING btree (medical_record_id);


--
-- Name: idx_goals_org_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_goals_org_id ON public.goals USING btree (organization_id);


--
-- Name: idx_goals_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_goals_status ON public.goals USING btree (status);


--
-- Name: idx_google_integrations_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_google_integrations_user ON public.google_integrations USING btree (user_id);


--
-- Name: idx_google_sync_logs_integration; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_google_sync_logs_integration ON public.google_sync_logs USING btree (integration_id);


--
-- Name: idx_group_checkins_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_group_checkins_session ON public.group_checkins USING btree (session_id);


--
-- Name: idx_group_classes_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_group_classes_org ON public.group_classes USING btree (organization_id) WHERE (deleted_at IS NULL);


--
-- Name: idx_group_enrollments_class; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_group_enrollments_class ON public.group_enrollments USING btree (class_id) WHERE (unenrolled_at IS NULL);


--
-- Name: idx_group_sessions_class_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_group_sessions_class_date ON public.group_sessions USING btree (class_id, date) WHERE (deleted_at IS NULL);


--
-- Name: idx_group_sessions_org_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_group_sessions_org_date ON public.group_sessions USING btree (organization_id, date) WHERE (deleted_at IS NULL);


--
-- Name: idx_group_waitlist_class; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_group_waitlist_class ON public.group_waitlist USING btree (class_id, "position") WHERE (status = 'waiting'::text);


--
-- Name: idx_identity_history_contact; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_identity_history_contact ON public.identity_history USING btree (contact_id);


--
-- Name: idx_identity_history_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_identity_history_org ON public.identity_history USING btree (organization_id);


--
-- Name: idx_import_candidates_dedup; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_import_candidates_dedup ON public.exercise_import_candidates USING btree (dedup_key);


--
-- Name: idx_import_candidates_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_import_candidates_status ON public.exercise_import_candidates USING btree (status);


--
-- Name: idx_inventory_movements_org_inventory_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inventory_movements_org_inventory_created ON public.inventory_movements USING btree (organization_id, inventory_id, created_at DESC);


--
-- Name: idx_jules_learnings_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_jules_learnings_category ON public.jules_learnings USING btree (category);


--
-- Name: idx_jules_learnings_org_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_jules_learnings_org_id ON public.jules_learnings USING btree (organization_id);


--
-- Name: idx_jules_pr_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_jules_pr_created_at ON public.jules_pr_reviews USING btree (created_at);


--
-- Name: idx_jules_pr_org_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_jules_pr_org_id ON public.jules_pr_reviews USING btree (organization_id);


--
-- Name: idx_jules_pr_repo_number; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_jules_pr_repo_number ON public.jules_pr_reviews USING btree (repo_name, pr_number);


--
-- Name: idx_knowledge_annotations_org_scope_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_knowledge_annotations_org_scope_user ON public.knowledge_annotations USING btree (organization_id, scope, user_id, updated_at DESC);


--
-- Name: idx_knowledge_articles_org_updated; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_knowledge_articles_org_updated ON public.knowledge_articles USING btree (organization_id, updated_at DESC);


--
-- Name: idx_knowledge_assignments_queue; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_knowledge_assignments_queue ON public.knowledge_assignments USING btree (organization_id, assignee_id, due_at) WHERE (completed_at IS NULL);


--
-- Name: idx_knowledge_audit_events_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_knowledge_audit_events_entity ON public.knowledge_audit_events USING btree (organization_id, entity_type, entity_id, created_at DESC);


--
-- Name: idx_knowledge_audit_org_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_knowledge_audit_org_created ON public.knowledge_audit USING btree (organization_id, created_at DESC);


--
-- Name: idx_knowledge_capability_grants_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_knowledge_capability_grants_active ON public.knowledge_capability_grants USING btree (organization_id, user_id, capability) WHERE (revoked_at IS NULL);


--
-- Name: idx_knowledge_curation_org_updated; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_knowledge_curation_org_updated ON public.knowledge_curation USING btree (organization_id, updated_at DESC);


--
-- Name: idx_knowledge_idempotency_cleanup; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_knowledge_idempotency_cleanup ON public.knowledge_idempotency_keys USING btree (expires_at);


--
-- Name: idx_knowledge_idempotency_expiry; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_knowledge_idempotency_expiry ON public.knowledge_idempotency_keys USING btree (organization_id, expires_at);


--
-- Name: idx_knowledge_items_queue; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_knowledge_items_queue ON public.knowledge_items USING btree (organization_id, updated_at DESC, id DESC) WHERE (deleted_at IS NULL);


--
-- Name: idx_knowledge_notes_article_user_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_knowledge_notes_article_user_created ON public.knowledge_notes USING btree (organization_id, article_id, user_id, created_at DESC);


--
-- Name: idx_knowledge_reviews_item; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_knowledge_reviews_item ON public.knowledge_reviews USING btree (organization_id, item_id, created_at DESC);


--
-- Name: idx_knowledge_reviews_version_latest; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_knowledge_reviews_version_latest ON public.knowledge_reviews USING btree (organization_id, version_id, created_at DESC) INCLUDE (valid_until, action);


--
-- Name: idx_knowledge_source_map_item; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_knowledge_source_map_item ON public.knowledge_source_map USING btree (organization_id, knowledge_item_id);


--
-- Name: idx_knowledge_sources_item; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_knowledge_sources_item ON public.knowledge_sources USING btree (organization_id, item_id, version_id);


--
-- Name: idx_knowledge_versions_queue; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_knowledge_versions_queue ON public.knowledge_item_versions USING btree (organization_id, editorial_status, created_at DESC, id DESC);


--
-- Name: idx_lead_historico_lead; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lead_historico_lead ON public.lead_historico USING btree (lead_id);


--
-- Name: idx_leads_contact_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_leads_contact_id ON public.leads USING btree (contact_id);


--
-- Name: idx_leads_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_leads_org ON public.leads USING btree (organization_id);


--
-- Name: idx_lgpd_consents_user_updated; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lgpd_consents_user_updated ON public.lgpd_consents USING btree (user_id, updated_at DESC);


--
-- Name: idx_lgpd_deletion_requests_org_due; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lgpd_deletion_requests_org_due ON public.lgpd_deletion_requests USING btree (organization_id, due_at) WHERE ((status)::text <> ALL ((ARRAY['completed'::character varying, 'rejected'::character varying, 'denied_clinical_retention'::character varying])::text[]));


--
-- Name: idx_lgpd_deletion_requests_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lgpd_deletion_requests_patient ON public.lgpd_deletion_requests USING btree (patient_id) WHERE (patient_id IS NOT NULL);


--
-- Name: idx_lgpd_export_requests_org_due; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lgpd_export_requests_org_due ON public.lgpd_export_requests USING btree (organization_id, due_at) WHERE ((status)::text <> ALL ((ARRAY['completed'::character varying, 'rejected'::character varying])::text[]));


--
-- Name: idx_lgpd_export_requests_requester; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lgpd_export_requests_requester ON public.lgpd_export_requests USING btree (requester_user_id, created_at DESC);


--
-- Name: idx_marketing_consents_patient_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_marketing_consents_patient_org ON public.marketing_consents USING btree (patient_id, organization_id);


--
-- Name: idx_marketing_exports_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_marketing_exports_org ON public.marketing_exports USING btree (organization_id);


--
-- Name: idx_marketing_recall_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_marketing_recall_org ON public.marketing_recall_campaigns USING btree (organization_id);


--
-- Name: idx_media_gallery_folder; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_media_gallery_folder ON public.media_gallery USING btree (folder);


--
-- Name: idx_media_gallery_org_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_media_gallery_org_id ON public.media_gallery USING btree (organization_id);


--
-- Name: idx_media_gallery_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_media_gallery_type ON public.media_gallery USING btree (type);


--
-- Name: idx_medical_attachments_patient_uploaded; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_medical_attachments_patient_uploaded ON public.medical_attachments USING btree (patient_id, uploaded_at DESC);


--
-- Name: idx_medical_attachments_record_uploaded; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_medical_attachments_record_uploaded ON public.medical_attachments USING btree (record_id, uploaded_at DESC);


--
-- Name: idx_medical_records_patient_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_medical_records_patient_id ON public.medical_records USING btree (patient_id);


--
-- Name: idx_medical_report_templates_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_medical_report_templates_org ON public.medical_report_templates USING btree (organization_id, created_at DESC);


--
-- Name: idx_medical_reports_org_emissao; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_medical_reports_org_emissao ON public.medical_reports USING btree (organization_id, data_emissao DESC);


--
-- Name: idx_medical_reports_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_medical_reports_patient ON public.medical_reports USING btree (patient_id, data_emissao DESC);


--
-- Name: idx_medical_request_files_request_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_medical_request_files_request_created ON public.medical_request_files USING btree (medical_request_id, created_at DESC);


--
-- Name: idx_medical_requests_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_medical_requests_org ON public.medical_requests USING btree (organization_id);


--
-- Name: idx_medical_requests_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_medical_requests_patient ON public.medical_requests USING btree (patient_id, created_at DESC);


--
-- Name: idx_medical_requests_patient_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_medical_requests_patient_date ON public.medical_requests USING btree (organization_id, patient_id, request_date DESC, created_at DESC);


--
-- Name: idx_messages_participants_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_messages_participants_created ON public.messages USING btree (sender_id, recipient_id, created_at DESC);


--
-- Name: idx_messages_recipient_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_messages_recipient_status ON public.messages USING btree (recipient_id, status, created_at DESC);


--
-- Name: idx_messages_sender_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_messages_sender_created ON public.messages USING btree (sender_id, created_at DESC);


--
-- Name: idx_mfa_enrollments_user_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mfa_enrollments_user_created ON public.mfa_enrollments USING btree (user_id, created_at DESC);


--
-- Name: idx_mfa_settings_org_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mfa_settings_org_user ON public.mfa_settings USING btree (organization_id, user_id);


--
-- Name: idx_ml_training_data_org_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ml_training_data_org_created_at ON public.ml_training_data USING btree (organization_id, created_at DESC);


--
-- Name: idx_ml_training_data_org_hash; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_ml_training_data_org_hash ON public.ml_training_data USING btree (organization_id, patient_hash);


--
-- Name: idx_ml_training_data_org_pathology; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ml_training_data_org_pathology ON public.ml_training_data USING btree (organization_id, primary_pathology);


--
-- Name: idx_nfse_org_data_emissao; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_nfse_org_data_emissao ON public.nfse USING btree (organization_id, data_emissao DESC, created_at DESC);


--
-- Name: idx_nfse_records_data_emissao; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_nfse_records_data_emissao ON public.nfse_records USING btree (data_emissao DESC);


--
-- Name: idx_nfse_records_focus_ref; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_nfse_records_focus_ref ON public.nfse_records USING btree (focus_nfe_ref) WHERE (focus_nfe_ref IS NOT NULL);


--
-- Name: idx_nfse_records_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_nfse_records_org ON public.nfse_records USING btree (organization_id);


--
-- Name: idx_nfse_records_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_nfse_records_patient ON public.nfse_records USING btree (patient_id);


--
-- Name: idx_nfse_records_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_nfse_records_status ON public.nfse_records USING btree (status);


--
-- Name: idx_note_attachments_note; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_note_attachments_note ON public.note_attachments USING btree (note_id, sort_order);


--
-- Name: idx_note_attachments_storage_key; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_note_attachments_storage_key ON public.note_attachments USING btree (storage_key);


--
-- Name: idx_note_audit_logs_actor_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_note_audit_logs_actor_created ON public.note_audit_logs USING btree (actor_id, created_at);


--
-- Name: idx_note_audit_logs_org_note_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_note_audit_logs_org_note_created ON public.note_audit_logs USING btree (organization_id, note_id, created_at);


--
-- Name: idx_note_audit_logs_org_patient_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_note_audit_logs_org_patient_created ON public.note_audit_logs USING btree (organization_id, patient_id, created_at);


--
-- Name: idx_note_comments_note_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_note_comments_note_status ON public.note_comments USING btree (note_id, status, created_at);


--
-- Name: idx_note_comments_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_note_comments_parent ON public.note_comments USING btree (parent_comment_id);


--
-- Name: idx_note_favorites_user_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_note_favorites_user_created ON public.note_favorites USING btree (organization_id, user_id, created_at);


--
-- Name: idx_note_favorites_user_note; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_note_favorites_user_note ON public.note_favorites USING btree (organization_id, user_id, note_id);


--
-- Name: idx_note_mentions_note; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_note_mentions_note ON public.note_mentions USING btree (note_id, block_id);


--
-- Name: idx_note_mentions_target; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_note_mentions_target ON public.note_mentions USING btree (organization_id, mention_type, target_id);


--
-- Name: idx_note_permissions_active_subject_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_note_permissions_active_subject_unique ON public.note_permissions USING btree (note_id, subject_type, subject_id) NULLS NOT DISTINCT WHERE (revoked_at IS NULL);


--
-- Name: idx_note_permissions_note; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_note_permissions_note ON public.note_permissions USING btree (note_id);


--
-- Name: idx_note_permissions_principal; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_note_permissions_principal ON public.note_permissions USING btree (organization_id, subject_type, subject_id);


--
-- Name: idx_note_portal_publications_note; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_note_portal_publications_note ON public.note_portal_publications USING btree (organization_id, note_id, created_at);


--
-- Name: idx_note_portal_publications_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_note_portal_publications_patient ON public.note_portal_publications USING btree (organization_id, patient_id, expires_at);


--
-- Name: idx_note_relations_source; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_note_relations_source ON public.note_relations USING btree (source_note_id);


--
-- Name: idx_note_relations_target; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_note_relations_target ON public.note_relations USING btree (organization_id, target_type, target_id);


--
-- Name: idx_note_revisions_note_version; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_note_revisions_note_version ON public.note_revisions USING btree (note_id, version_number);


--
-- Name: idx_note_revisions_org_note; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_note_revisions_org_note ON public.note_revisions USING btree (organization_id, note_id);


--
-- Name: idx_note_tasks_note_task; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_note_tasks_note_task ON public.note_tasks USING btree (note_id, task_id);


--
-- Name: idx_note_tasks_task; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_note_tasks_task ON public.note_tasks USING btree (organization_id, task_id);


--
-- Name: idx_notes_active_appointment_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_notes_active_appointment_unique ON public.notes USING btree (organization_id, appointment_id) WHERE ((appointment_id IS NOT NULL) AND (deleted_at IS NULL));


--
-- Name: idx_notes_active_session_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_notes_active_session_unique ON public.notes USING btree (organization_id, session_id) WHERE ((session_id IS NOT NULL) AND (deleted_at IS NULL));


--
-- Name: idx_notes_org_owner_updated; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notes_org_owner_updated ON public.notes USING btree (organization_id, owner_id, updated_at);


--
-- Name: idx_notes_org_patient_updated; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notes_org_patient_updated ON public.notes USING btree (organization_id, patient_id, updated_at);


--
-- Name: idx_notes_org_status_updated; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notes_org_status_updated ON public.notes USING btree (organization_id, status, updated_at);


--
-- Name: idx_notes_org_updated; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notes_org_updated ON public.notes USING btree (organization_id, updated_at);


--
-- Name: idx_notes_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notes_parent ON public.notes USING btree (parent_note_id);


--
-- Name: idx_notification_preferences_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_notification_preferences_user_id ON public.notification_preferences USING btree (user_id);


--
-- Name: idx_notifications_user_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_user_created_at ON public.notifications USING btree (user_id, created_at DESC);


--
-- Name: idx_notifications_user_unread; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_user_unread ON public.notifications USING btree (user_id, is_read, created_at DESC);


--
-- Name: idx_nps_classification; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_nps_classification ON public.nps_surveys USING btree (organization_id, classification) WHERE (classification IS NOT NULL);


--
-- Name: idx_nps_contact; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_nps_contact ON public.nps_surveys USING btree (contact_id, sent_at DESC);


--
-- Name: idx_nps_org_responded; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_nps_org_responded ON public.nps_surveys USING btree (organization_id, responded_at DESC) WHERE (responded_at IS NOT NULL);


--
-- Name: idx_nps_org_sent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_nps_org_sent ON public.nps_surveys USING btree (organization_id, sent_at DESC);


--
-- Name: idx_org_members_org_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_org_members_org_id ON public.organization_members USING btree (organization_id, active, role, joined_at DESC);


--
-- Name: idx_org_members_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_org_members_user_id ON public.organization_members USING btree (user_id, active, joined_at DESC);


--
-- Name: idx_organization_evidence_workspace; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_organization_evidence_workspace ON public.organization_evidence USING btree (organization_id, updated_at DESC, article_id DESC);


--
-- Name: idx_package_session_log_pkg; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_package_session_log_pkg ON public.package_session_log USING btree (patient_package_id);


--
-- Name: idx_package_usage_package_used_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_package_usage_package_used_at ON public.package_usage USING btree (patient_package_id, used_at DESC);


--
-- Name: idx_pagamentos_org_pago_em; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pagamentos_org_pago_em ON public.pagamentos USING btree (organization_id, pago_em DESC, created_at DESC);


--
-- Name: idx_pagamentos_org_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pagamentos_org_patient ON public.pagamentos USING btree (organization_id, patient_id);


--
-- Name: idx_pain_map_points_map_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pain_map_points_map_created ON public.pain_map_points USING btree (pain_map_id, created_at);


--
-- Name: idx_pain_maps_org_evolution_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pain_maps_org_evolution_created ON public.pain_maps USING btree (organization_id, evolution_id, created_at DESC);


--
-- Name: idx_pain_maps_org_patient_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pain_maps_org_patient_created ON public.pain_maps USING btree (organization_id, patient_id, created_at DESC);


--
-- Name: idx_pain_maps_patient_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pain_maps_patient_id ON public.pain_maps USING btree (patient_id);


--
-- Name: idx_partnerships_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_partnerships_org ON public.partnerships USING btree (organization_id);


--
-- Name: idx_pathologies_medical_record_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pathologies_medical_record_id ON public.pathologies USING btree (medical_record_id);


--
-- Name: idx_pathologies_org_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pathologies_org_id ON public.pathologies USING btree (organization_id);


--
-- Name: idx_pathologies_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pathologies_status ON public.pathologies USING btree (status);


--
-- Name: idx_pathology_required_measurements; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pathology_required_measurements ON public.pathology_required_measurements USING btree (organization_id, pathology_name, measurement_name);


--
-- Name: idx_patient_challenges_patient_completed; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_challenges_patient_completed ON public.patient_challenges USING btree (patient_id, completed, updated_at DESC);


--
-- Name: idx_patient_documents_patient_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_documents_patient_created ON public.patient_documents USING btree (organization_id, patient_id, created_at DESC);


--
-- Name: idx_patient_evaluation_responses_form_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_evaluation_responses_form_created ON public.patient_evaluation_responses USING btree (form_id, created_at DESC);


--
-- Name: idx_patient_evaluation_responses_org_form_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_evaluation_responses_org_form_created ON public.patient_evaluation_responses USING btree (organization_id, form_id, created_at DESC);


--
-- Name: idx_patient_evaluation_responses_patient_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_evaluation_responses_patient_created ON public.patient_evaluation_responses USING btree (patient_id, created_at DESC);


--
-- Name: idx_patient_evaluation_responses_patient_status_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_evaluation_responses_patient_status_date ON public.patient_evaluation_responses USING btree (patient_id, status, scheduled_for DESC, created_at DESC);


--
-- Name: idx_patient_exam_files_exam_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_exam_files_exam_created ON public.patient_exam_files USING btree (exam_id, created_at DESC);


--
-- Name: idx_patient_exams_patient_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_exams_patient_date ON public.patient_exams USING btree (organization_id, patient_id, exam_date DESC, created_at DESC);


--
-- Name: idx_patient_gamification_org_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_gamification_org_patient ON public.patient_gamification USING btree (organization_id, patient_id);


--
-- Name: idx_patient_goal_tracking_org_patient_target; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_goal_tracking_org_patient_target ON public.patient_goal_tracking USING btree (organization_id, patient_id, target_date, created_at);


--
-- Name: idx_patient_goal_tracking_org_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_goal_tracking_org_status ON public.patient_goal_tracking USING btree (organization_id, status, created_at DESC);


--
-- Name: idx_patient_goals_icf; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_goals_icf ON public.patient_goals USING btree (organization_id, icf_class) WHERE (deleted_at IS NULL);


--
-- Name: idx_patient_goals_patient_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_goals_patient_org ON public.patient_goals USING btree (patient_id, organization_id);


--
-- Name: idx_patient_home_exercises_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_home_exercises_org ON public.patient_home_exercises USING btree (organization_id);


--
-- Name: idx_patient_home_exercises_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_home_exercises_patient ON public.patient_home_exercises USING btree (patient_id);


--
-- Name: idx_patient_insights_org_patient_ack; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_insights_org_patient_ack ON public.patient_insights USING btree (organization_id, patient_id, is_acknowledged, created_at DESC);


--
-- Name: idx_patient_insights_org_patient_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_insights_org_patient_created ON public.patient_insights USING btree (organization_id, patient_id, created_at DESC);


--
-- Name: idx_patient_lifecycle_events_org_patient_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_lifecycle_events_org_patient_date ON public.patient_lifecycle_events USING btree (organization_id, patient_id, event_date, created_at);


--
-- Name: idx_patient_medical_returns_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_medical_returns_patient ON public.patient_medical_returns USING btree (organization_id, patient_id, return_date DESC);


--
-- Name: idx_patient_objective_assignments_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_objective_assignments_patient ON public.patient_objective_assignments USING btree (patient_id, prioridade, created_at DESC);


--
-- Name: idx_patient_objectives_org_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_objectives_org_active ON public.patient_objectives USING btree (organization_id, ativo, categoria, nome);


--
-- Name: idx_patient_outcome_measures_org_patient_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_outcome_measures_org_patient_date ON public.patient_outcome_measures USING btree (organization_id, patient_id, measurement_date DESC, created_at DESC);


--
-- Name: idx_patient_outcome_measures_org_type_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_outcome_measures_org_type_name ON public.patient_outcome_measures USING btree (organization_id, measure_type, measure_name);


--
-- Name: idx_patient_packages_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_packages_org ON public.patient_packages USING btree (organization_id);


--
-- Name: idx_patient_packages_org_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_packages_org_patient ON public.patient_packages USING btree (organization_id, patient_id, created_at DESC);


--
-- Name: idx_patient_packages_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_packages_patient ON public.patient_packages USING btree (patient_id, status);


--
-- Name: idx_patient_packages_patient_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_packages_patient_id ON public.patient_packages USING btree (patient_id);


--
-- Name: idx_patient_packages_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_packages_status ON public.patient_packages USING btree (status);


--
-- Name: idx_patient_pathologies_org_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_pathologies_org_patient ON public.patient_pathologies USING btree (organization_id, patient_id);


--
-- Name: idx_patient_pathologies_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_pathologies_patient ON public.patient_pathologies USING btree (organization_id, patient_id, created_at DESC);


--
-- Name: idx_patient_photos_comparison_title; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_photos_comparison_title ON public.patient_photos USING btree (comparison_group_title) WHERE (comparison_group_title IS NOT NULL);


--
-- Name: idx_patient_photos_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_photos_org ON public.patient_photos USING btree (organization_id);


--
-- Name: idx_patient_photos_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_photos_patient ON public.patient_photos USING btree (patient_id, created_at DESC);


--
-- Name: idx_patient_photos_series; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_photos_series ON public.patient_photos USING btree (series_id) WHERE (series_id IS NOT NULL);


--
-- Name: idx_patient_photos_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_photos_type ON public.patient_photos USING btree (photo_type, patient_id);


--
-- Name: idx_patient_predictions_org_patient_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_predictions_org_patient_active ON public.patient_predictions USING btree (organization_id, patient_id, is_active);


--
-- Name: idx_patient_predictions_org_patient_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_predictions_org_patient_date ON public.patient_predictions USING btree (organization_id, patient_id, prediction_date DESC);


--
-- Name: idx_patient_predictions_org_type_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_predictions_org_type_date ON public.patient_predictions USING btree (organization_id, prediction_type, prediction_date DESC);


--
-- Name: idx_patient_protocols_org_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_protocols_org_patient ON public.patient_protocols USING btree (organization_id, patient_id) WHERE (deleted_at IS NULL);


--
-- Name: idx_patient_protocols_org_protocol; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_protocols_org_protocol ON public.patient_protocols USING btree (organization_id, protocol_id) WHERE (deleted_at IS NULL);


--
-- Name: idx_patient_self_assessments_org_patient_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_self_assessments_org_patient_created ON public.patient_self_assessments USING btree (organization_id, patient_id, created_at DESC);


--
-- Name: idx_patient_session_metrics_org_patient_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_session_metrics_org_patient_date ON public.patient_session_metrics USING btree (organization_id, patient_id, session_date DESC, created_at DESC);


--
-- Name: idx_patient_session_metrics_patient_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_session_metrics_patient_session ON public.patient_session_metrics USING btree (patient_id, session_id);


--
-- Name: idx_patient_streaks_last_activity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_streaks_last_activity ON public.patient_streaks USING btree (last_activity_date);


--
-- Name: idx_patient_surgeries_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_surgeries_patient ON public.patient_surgeries USING btree (organization_id, patient_id, surgery_date DESC, created_at DESC);


--
-- Name: idx_patient_videos_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_videos_org ON public.patient_videos USING btree (organization_id);


--
-- Name: idx_patient_videos_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_videos_patient ON public.patient_videos USING btree (patient_id, created_at DESC);


--
-- Name: idx_patient_videos_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_videos_type ON public.patient_videos USING btree (video_type, patient_id);


--
-- Name: idx_patients_contact_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patients_contact_id ON public.patients USING btree (contact_id);


--
-- Name: idx_patients_cpf; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patients_cpf ON public.patients USING btree (cpf);


--
-- Name: idx_patients_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patients_email ON public.patients USING btree (email);


--
-- Name: idx_patients_full_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patients_full_name ON public.patients USING btree (full_name);


--
-- Name: idx_patients_is_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patients_is_active ON public.patients USING btree (is_active);


--
-- Name: idx_patients_name_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patients_name_org ON public.patients USING btree (organization_id, full_name);


--
-- Name: idx_patients_name_trgm; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patients_name_trgm ON public.patients USING gin (full_name public.gin_trgm_ops);


--
-- Name: idx_patients_org_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patients_org_active ON public.patients USING btree (organization_id, is_active);


--
-- Name: idx_patients_org_incomplete; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patients_org_incomplete ON public.patients USING btree (organization_id, incomplete_registration, created_at DESC);


--
-- Name: idx_patients_org_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patients_org_name ON public.patients USING btree (organization_id, full_name);


--
-- Name: idx_patients_org_origin; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patients_org_origin ON public.patients USING btree (organization_id, origin);


--
-- Name: idx_patients_org_partner_company; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patients_org_partner_company ON public.patients USING btree (organization_id, partner_company_name);


--
-- Name: idx_patients_org_payer_model; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patients_org_payer_model ON public.patients USING btree (organization_id, payer_model);


--
-- Name: idx_patients_org_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patients_org_status ON public.patients USING btree (organization_id, status);


--
-- Name: idx_patients_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patients_organization_id ON public.patients USING btree (organization_id);


--
-- Name: idx_patients_professional_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patients_professional_id ON public.patients USING btree (professional_id);


--
-- Name: idx_patients_profile_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patients_profile_id ON public.patients USING btree (profile_id);


--
-- Name: idx_patients_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patients_user_id ON public.patients USING btree (user_id);


--
-- Name: idx_physical_examinations_patient_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_physical_examinations_patient_date ON public.physical_examinations USING btree (patient_id, record_date DESC, created_at DESC);


--
-- Name: idx_precadastro_tokens_org_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_precadastro_tokens_org_created ON public.precadastro_tokens USING btree (organization_id, created_at DESC);


--
-- Name: idx_precadastro_tokens_token; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_precadastro_tokens_token ON public.precadastro_tokens USING btree (token);


--
-- Name: idx_precadastros_org_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_precadastros_org_created ON public.precadastros USING btree (organization_id, created_at DESC);


--
-- Name: idx_precadastros_token; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_precadastros_token ON public.precadastros USING btree (token_id, created_at DESC);


--
-- Name: idx_prescribed_exercises_org_exercise; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prescribed_exercises_org_exercise ON public.prescribed_exercises USING btree (organization_id, exercise_id);


--
-- Name: idx_prescribed_exercises_org_patient_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prescribed_exercises_org_patient_active ON public.prescribed_exercises USING btree (organization_id, patient_id, is_active, created_at DESC);


--
-- Name: idx_prescribed_exercises_patient_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prescribed_exercises_patient_id ON public.prescribed_exercises USING btree (patient_id);


--
-- Name: idx_prestadores_evento_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prestadores_evento_created ON public.prestadores USING btree (evento_id, created_at DESC);


--
-- Name: idx_prestadores_evento_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prestadores_evento_status ON public.prestadores USING btree (evento_id, status_pagamento, updated_at DESC);


--
-- Name: idx_profiles_email_not_null; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_profiles_email_not_null ON public.profiles USING btree (email) WHERE (email IS NOT NULL);


--
-- Name: idx_profiles_is_public; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_profiles_is_public ON public.profiles USING btree (is_public, organization_id) WHERE (is_public = true);


--
-- Name: idx_profiles_roles; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_profiles_roles ON public.profiles USING gin (roles);


--
-- Name: idx_profiles_slug; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_profiles_slug ON public.profiles USING btree (slug) WHERE (slug IS NOT NULL);


--
-- Name: idx_profiles_user_id_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_profiles_user_id_unique ON public.profiles USING btree (user_id);


--
-- Name: idx_projects_org_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_projects_org_created ON public.projects USING btree (organization_id, created_at DESC);


--
-- Name: idx_projects_org_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_projects_org_status ON public.projects USING btree (organization_id, status);


--
-- Name: idx_protocol_exercises_exercise_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_protocol_exercises_exercise_id ON public.protocol_exercises USING btree (exercise_id);


--
-- Name: idx_protocol_exercises_org_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_protocol_exercises_org_id ON public.protocol_exercises USING btree (organization_id);


--
-- Name: idx_protocol_exercises_protocol_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_protocol_exercises_protocol_id ON public.protocol_exercises USING btree (protocol_id);


--
-- Name: idx_public_booking_requests_org_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_public_booking_requests_org_created ON public.public_booking_requests USING btree (organization_id, created_at DESC);


--
-- Name: idx_public_booking_requests_slug_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_public_booking_requests_slug_date ON public.public_booking_requests USING btree (slug, requested_date, requested_time);


--
-- Name: idx_push_subscriptions_endpoint_user; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_push_subscriptions_endpoint_user ON public.push_subscriptions USING btree (endpoint, user_id);


--
-- Name: idx_push_subscriptions_user_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_push_subscriptions_user_active ON public.push_subscriptions USING btree (user_id, active);


--
-- Name: idx_push_tokens_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_push_tokens_active ON public.push_tokens USING btree (user_id, is_active);


--
-- Name: idx_push_tokens_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_push_tokens_user ON public.push_tokens USING btree (user_id);


--
-- Name: idx_quest_definitions_active_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_quest_definitions_active_created ON public.quest_definitions USING btree (is_active, created_at DESC);


--
-- Name: idx_quest_definitions_code; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_quest_definitions_code ON public.quest_definitions USING btree (code) WHERE (code IS NOT NULL);


--
-- Name: idx_recibos_org_numero; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recibos_org_numero ON public.recibos USING btree (organization_id, numero_recibo DESC);


--
-- Name: idx_recurring_series_org_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recurring_series_org_patient ON public.recurring_series USING btree (organization_id, patient_id, is_active);


--
-- Name: idx_referral_codes_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_referral_codes_org ON public.referral_codes USING btree (organization_id);


--
-- Name: idx_revenue_forecasts_org_forecast_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_revenue_forecasts_org_forecast_date ON public.revenue_forecasts USING btree (organization_id, forecast_date DESC);


--
-- Name: idx_rooms_is_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rooms_is_active ON public.rooms USING btree (is_active);


--
-- Name: idx_rooms_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rooms_organization_id ON public.rooms USING btree (organization_id);


--
-- Name: idx_salas_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_salas_org ON public.salas USING btree (organization_id);


--
-- Name: idx_satisfaction_surveys_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_satisfaction_surveys_org ON public.satisfaction_surveys USING btree (organization_id, created_at DESC);


--
-- Name: idx_satisfaction_surveys_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_satisfaction_surveys_patient ON public.satisfaction_surveys USING btree (patient_id, created_at DESC);


--
-- Name: idx_schedule_capacity_org_day; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_schedule_capacity_org_day ON public.schedule_capacity USING btree (organization_id, day_of_week, start_time);


--
-- Name: idx_schedule_capacity_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_schedule_capacity_type ON public.schedule_capacity USING btree (organization_id, appointment_type_id);


--
-- Name: idx_scheduling_notification_settings_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_scheduling_notification_settings_org ON public.scheduling_notification_settings USING btree (organization_id);


--
-- Name: idx_security_events_user_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_security_events_user_created ON public.security_events USING btree (user_id, created_at DESC);


--
-- Name: idx_servicos_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_servicos_org ON public.servicos USING btree (organization_id);


--
-- Name: idx_session_archive_runs_started; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_session_archive_runs_started ON public.session_archive_runs USING btree (started_at DESC);


--
-- Name: idx_session_attachments_org_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_session_attachments_org_id ON public.session_attachments USING btree (organization_id);


--
-- Name: idx_session_attachments_patient_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_session_attachments_patient_id ON public.session_attachments USING btree (patient_id);


--
-- Name: idx_session_attachments_session_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_session_attachments_session_id ON public.session_attachments USING btree (session_id);


--
-- Name: idx_session_package_templates_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_session_package_templates_org ON public.session_package_templates USING btree (organization_id, sessions_count, created_at DESC);


--
-- Name: idx_session_packages_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_session_packages_org ON public.session_packages USING btree (organization_id) WHERE (is_active = true);


--
-- Name: idx_session_templates_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_session_templates_organization_id ON public.session_templates USING btree (organization_id);


--
-- Name: idx_session_templates_therapist_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_session_templates_therapist_id ON public.session_templates USING btree (therapist_id);


--
-- Name: idx_sessions_appointment_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessions_appointment_id ON public.sessions USING btree (appointment_id);


--
-- Name: idx_sessions_archive_eligible; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessions_archive_eligible ON public.sessions USING btree (created_at) WHERE ((archived_at IS NULL) AND (deleted_at IS NULL));


--
-- Name: idx_sessions_contact_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessions_contact_id ON public.sessions USING btree (contact_id);


--
-- Name: idx_sessions_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessions_date ON public.sessions USING btree (date);


--
-- Name: idx_sessions_observacao_tsv; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessions_observacao_tsv ON public.sessions USING gin (observacao_tsv);


--
-- Name: idx_sessions_org_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessions_org_date ON public.sessions USING btree (organization_id, date);


--
-- Name: idx_sessions_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessions_organization_id ON public.sessions USING btree (organization_id);


--
-- Name: idx_sessions_patient_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessions_patient_id ON public.sessions USING btree (patient_id);


--
-- Name: idx_sessions_therapist_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessions_therapist_id ON public.sessions USING btree (therapist_id);


--
-- Name: idx_shop_items_active_cost; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_shop_items_active_cost ON public.shop_items USING btree (is_active, cost, created_at DESC);


--
-- Name: idx_shop_items_code; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_shop_items_code ON public.shop_items USING btree (code) WHERE (code IS NOT NULL);


--
-- Name: idx_staff_blocks_org_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_staff_blocks_org_date ON public.staff_blocks USING btree (organization_id, block_date);


--
-- Name: idx_staff_performance_org_therapist_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_staff_performance_org_therapist_date ON public.staff_performance_metrics USING btree (organization_id, therapist_id, metric_date DESC);


--
-- Name: idx_staff_schedules_org_therapist; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_staff_schedules_org_therapist ON public.staff_schedules USING btree (organization_id, therapist_id);


--
-- Name: idx_standardized_test_results_org_patient_applied; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_standardized_test_results_org_patient_applied ON public.standardized_test_results USING btree (organization_id, patient_id, applied_at DESC, created_at DESC);


--
-- Name: idx_standardized_test_results_org_scale; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_standardized_test_results_org_scale ON public.standardized_test_results USING btree (organization_id, scale_name);


--
-- Name: idx_standardized_test_results_patient_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_standardized_test_results_patient_created ON public.standardized_test_results USING btree (patient_id, created_at DESC);


--
-- Name: idx_surgeries_medical_record_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_surgeries_medical_record_id ON public.surgeries USING btree (medical_record_id);


--
-- Name: idx_surgeries_org_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_surgeries_org_id ON public.surgeries USING btree (organization_id);


--
-- Name: idx_tarefa_comments_tarefa; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tarefa_comments_tarefa ON public.tarefa_comments USING btree (tarefa_id, created_at);


--
-- Name: idx_tarefa_templates_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tarefa_templates_org ON public.tarefa_templates USING btree (organization_id, created_at DESC);


--
-- Name: idx_tarefas_board_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tarefas_board_id ON public.tarefas USING btree (board_id);


--
-- Name: idx_tarefas_column_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tarefas_column_id ON public.tarefas USING btree (column_id);


--
-- Name: idx_tarefas_label_ids; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tarefas_label_ids ON public.tarefas USING gin (label_ids);


--
-- Name: idx_tarefas_linked_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tarefas_linked_entity ON public.tarefas USING btree (linked_entity_type, linked_entity_id) WHERE (linked_entity_id IS NOT NULL);


--
-- Name: idx_tarefas_org_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tarefas_org_status ON public.tarefas USING btree (organization_id, status, order_index);


--
-- Name: idx_tarefas_project; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tarefas_project ON public.tarefas USING btree (project_id, order_index);


--
-- Name: idx_tarefas_recurrence_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tarefas_recurrence_parent ON public.tarefas USING btree (recurrence_parent_id) WHERE (recurrence_parent_id IS NOT NULL);


--
-- Name: idx_telemedicine_rooms_org_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_telemedicine_rooms_org_created_at ON public.telemedicine_rooms USING btree (organization_id, created_at DESC);


--
-- Name: idx_telemedicine_rooms_org_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_telemedicine_rooms_org_status ON public.telemedicine_rooms USING btree (organization_id, status);


--
-- Name: idx_therapist_commissions_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_therapist_commissions_org ON public.therapist_commissions USING btree (organization_id);


--
-- Name: idx_therapist_commissions_therapist; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_therapist_commissions_therapist ON public.therapist_commissions USING btree (therapist_id);


--
-- Name: idx_time_entries_org_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_time_entries_org_user ON public.time_entries USING btree (organization_id, user_id, start_time DESC);


--
-- Name: idx_time_entries_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_time_entries_patient ON public.time_entries USING btree (patient_id, start_time DESC);


--
-- Name: idx_time_entries_task_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_time_entries_task_id ON public.time_entries USING btree (task_id) WHERE (task_id IS NOT NULL);


--
-- Name: idx_timer_drafts_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_timer_drafts_user_id ON public.timer_drafts USING btree (user_id);


--
-- Name: idx_transacoes_org_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_transacoes_org_created_at ON public.transacoes USING btree (organization_id, created_at DESC);


--
-- Name: idx_transacoes_org_tipo_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_transacoes_org_tipo_status ON public.transacoes USING btree (organization_id, tipo, status);


--
-- Name: idx_treatment_cycles_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_treatment_cycles_patient ON public.treatment_cycles USING btree (patient_id, created_at DESC);


--
-- Name: idx_treatment_plans_patient_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_treatment_plans_patient_date ON public.treatment_plans USING btree (patient_id, record_date DESC, created_at DESC);


--
-- Name: idx_treatment_sessions_appointment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_treatment_sessions_appointment ON public.treatment_sessions USING btree (organization_id, appointment_id);


--
-- Name: idx_treatment_sessions_patient_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_treatment_sessions_patient_date ON public.treatment_sessions USING btree (organization_id, patient_id, session_date DESC, created_at DESC);


--
-- Name: idx_user_agenda_appearance_profile; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_agenda_appearance_profile ON public.user_agenda_appearance USING btree (profile_id, organization_id);


--
-- Name: idx_user_agenda_appearance_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_user_agenda_appearance_unique ON public.user_agenda_appearance USING btree (profile_id, organization_id);


--
-- Name: idx_user_inventory_user_updated; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_inventory_user_updated ON public.user_inventory USING btree (user_id, updated_at DESC);


--
-- Name: idx_user_invitations_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_invitations_email ON public.user_invitations USING btree (email, used_at);


--
-- Name: idx_user_invitations_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_invitations_org ON public.user_invitations USING btree (organization_id, created_at DESC);


--
-- Name: idx_user_vouchers_user_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_vouchers_user_org ON public.user_vouchers USING btree (user_id, organization_id, data_compra DESC);


--
-- Name: idx_voucher_checkout_sessions_user_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_voucher_checkout_sessions_user_org ON public.voucher_checkout_sessions USING btree (user_id, organization_id, created_at DESC);


--
-- Name: idx_vouchers_org_ativo_preco; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_vouchers_org_ativo_preco ON public.vouchers USING btree (organization_id, ativo, preco);


--
-- Name: idx_wa_assign_assigned_to; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_assign_assigned_to ON public.wa_assignments USING btree (assigned_to);


--
-- Name: idx_wa_assign_conversation_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_assign_conversation_id ON public.wa_assignments USING btree (conversation_id);


--
-- Name: idx_wa_automation_log_org_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_automation_log_org_created ON public.whatsapp_automation_log USING btree (organization_id, created_at DESC);


--
-- Name: idx_wa_automation_rules_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_automation_rules_org ON public.wa_automation_rules USING btree (organization_id);


--
-- Name: idx_wa_automation_rules_org_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_automation_rules_org_active ON public.wa_automation_rules USING btree (organization_id, is_active);


--
-- Name: idx_wa_automation_rules_trigger; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_automation_rules_trigger ON public.wa_automation_rules USING btree (trigger_type, is_active);


--
-- Name: idx_wa_contacts_bsuid; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_contacts_bsuid ON public.whatsapp_contacts USING btree (bsuid);


--
-- Name: idx_wa_contacts_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_contacts_organization_id ON public.whatsapp_contacts USING btree (organization_id);


--
-- Name: idx_wa_contacts_wa_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_contacts_wa_id ON public.whatsapp_contacts USING btree (wa_id);


--
-- Name: idx_wa_conv_assigned_to; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_conv_assigned_to ON public.wa_conversations USING btree (assigned_to);


--
-- Name: idx_wa_conv_contact_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_conv_contact_id ON public.wa_conversations USING btree (contact_id);


--
-- Name: idx_wa_conv_org_assigned; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_conv_org_assigned ON public.wa_conversations USING btree (organization_id, assigned_to);


--
-- Name: idx_wa_conv_org_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_conv_org_created ON public.wa_conversations USING btree (organization_id, created_at);


--
-- Name: idx_wa_conv_org_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_conv_org_status ON public.wa_conversations USING btree (organization_id, status);


--
-- Name: idx_wa_conv_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_conv_organization_id ON public.wa_conversations USING btree (organization_id);


--
-- Name: idx_wa_conv_patient_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_conv_patient_id ON public.wa_conversations USING btree (patient_id);


--
-- Name: idx_wa_conv_tags_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_wa_conv_tags_unique ON public.wa_conversation_tags USING btree (conversation_id, tag_id);


--
-- Name: idx_wa_conversations_channel; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_conversations_channel ON public.wa_conversations USING btree (organization_id, channel);


--
-- Name: idx_wa_conversations_snoozed; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_conversations_snoozed ON public.wa_conversations USING btree (snoozed_until) WHERE (snoozed_until IS NOT NULL);


--
-- Name: idx_wa_events_idempotency_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_wa_events_idempotency_key ON public.wa_raw_events USING btree (idempotency_key);


--
-- Name: idx_wa_events_meta_message_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_events_meta_message_id ON public.wa_raw_events USING btree (meta_message_id);


--
-- Name: idx_wa_events_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_events_organization_id ON public.wa_raw_events USING btree (organization_id);


--
-- Name: idx_wa_events_phone_number_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_events_phone_number_id ON public.wa_raw_events USING btree (phone_number_id);


--
-- Name: idx_wa_events_processing_state; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_events_processing_state ON public.wa_raw_events USING btree (processing_state, created_at DESC);


--
-- Name: idx_wa_events_provider_event_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_events_provider_event_id ON public.wa_raw_events USING btree (provider_event_id);


--
-- Name: idx_wa_messages_inbound_conv_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_messages_inbound_conv_created ON public.wa_messages USING btree (conversation_id, created_at) WHERE ((direction)::text = 'inbound'::text);


--
-- Name: idx_wa_msgs_contact_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_msgs_contact_id ON public.wa_messages USING btree (contact_id);


--
-- Name: idx_wa_msgs_conv_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_msgs_conv_created ON public.wa_messages USING btree (conversation_id, created_at);


--
-- Name: idx_wa_msgs_conversation_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_msgs_conversation_id ON public.wa_messages USING btree (conversation_id);


--
-- Name: idx_wa_msgs_meta_message_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_msgs_meta_message_id ON public.wa_messages USING btree (meta_message_id);


--
-- Name: idx_wa_msgs_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_msgs_organization_id ON public.wa_messages USING btree (organization_id);


--
-- Name: idx_wa_notes_conversation_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_notes_conversation_id ON public.wa_internal_notes USING btree (conversation_id);


--
-- Name: idx_wa_opt_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_opt_organization_id ON public.wa_opt_in_out USING btree (organization_id);


--
-- Name: idx_wa_replies_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_replies_organization_id ON public.wa_quick_replies USING btree (organization_id);


--
-- Name: idx_wa_rules_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_rules_organization_id ON public.wa_automation_rules USING btree (organization_id);


--
-- Name: idx_wa_sla_cfg_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_sla_cfg_organization_id ON public.wa_sla_config USING btree (organization_id);


--
-- Name: idx_wa_sla_conv_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_sla_conv_id ON public.wa_sla_tracking USING btree (conversation_id);


--
-- Name: idx_wa_tags_organization_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_tags_organization_id ON public.wa_tags USING btree (organization_id);


--
-- Name: idx_waitlist_org_date_slot; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_waitlist_org_date_slot ON public.appointment_waitlist USING btree (organization_id, target_date, target_slot, status);


--
-- Name: idx_wearable_data_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wearable_data_patient ON public.wearable_data USING btree (patient_id, "timestamp" DESC);


--
-- Name: idx_wearable_data_patient_source; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wearable_data_patient_source ON public.wearable_data USING btree (patient_id, source, "timestamp" DESC);


--
-- Name: idx_wearable_oauth_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wearable_oauth_patient ON public.wearable_oauth_tokens USING btree (patient_id, provider) WHERE (is_active = true);


--
-- Name: idx_weekly_challenges_active_dates; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_weekly_challenges_active_dates ON public.weekly_challenges USING btree (is_active, start_date DESC, end_date DESC);


--
-- Name: idx_whatsapp_exercise_queue_org_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_whatsapp_exercise_queue_org_created ON public.whatsapp_exercise_queue USING btree (organization_id, created_at DESC);


--
-- Name: idx_whatsapp_messages_message_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_whatsapp_messages_message_id ON public.whatsapp_messages USING btree (message_id);


--
-- Name: idx_whatsapp_messages_org; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_whatsapp_messages_org ON public.whatsapp_messages USING btree (organization_id);


--
-- Name: idx_whatsapp_messages_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_whatsapp_messages_patient ON public.whatsapp_messages USING btree (patient_id);


--
-- Name: idx_wiki_categories_org_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wiki_categories_org_order ON public.wiki_categories USING btree (organization_id, order_index, name);


--
-- Name: idx_wiki_comments_page_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wiki_comments_page_created ON public.wiki_comments USING btree (organization_id, page_id, created_at);


--
-- Name: idx_wiki_comments_parent_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wiki_comments_parent_created ON public.wiki_comments USING btree (parent_comment_id, created_at);


--
-- Name: idx_wiki_page_versions_page_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wiki_page_versions_page_id ON public.wiki_page_versions USING btree (page_id);


--
-- Name: idx_wiki_pages_patient_visible; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wiki_pages_patient_visible ON public.wiki_pages USING btree (patient_visible) WHERE (patient_visible = true);


--
-- Name: idx_xp_transactions_org_patient_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_xp_transactions_org_patient_created ON public.xp_transactions USING btree (organization_id, patient_id, created_at DESC);


--
-- Name: idx_xp_transactions_patient_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_xp_transactions_patient_id ON public.xp_transactions USING btree (patient_id);


--
-- Name: lead_historico_lead_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX lead_historico_lead_idx ON public.lead_historico USING btree (lead_id);


--
-- Name: leads_estagio_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX leads_estagio_idx ON public.leads USING btree (estagio);


--
-- Name: leads_org_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX leads_org_idx ON public.leads USING btree (organization_id);


--
-- Name: uq_bio_jobs_idempotency; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_bio_jobs_idempotency ON public.biomechanics_jobs USING btree (assessment_id, phase, input_digest) WHERE (input_digest IS NOT NULL);


--
-- Name: uq_contacts_org_cpf; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_contacts_org_cpf ON public.contacts USING btree (organization_id, cpf) WHERE ((cpf IS NOT NULL) AND (deleted_at IS NULL));


--
-- Name: uq_contacts_org_email; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_contacts_org_email ON public.contacts USING btree (organization_id, lower(email)) WHERE ((email IS NOT NULL) AND (deleted_at IS NULL));


--
-- Name: uq_contacts_org_phone; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_contacts_org_phone ON public.contacts USING btree (organization_id, telefone) WHERE ((telefone IS NOT NULL) AND (deleted_at IS NULL));


--
-- Name: uq_evidence_collection_items_active; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_evidence_collection_items_active ON public.evidence_collection_items USING btree (organization_id, collection_id, article_id) WHERE (deleted_at IS NULL);


--
-- Name: uq_evidence_resources_doi; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_evidence_resources_doi ON public.evidence_resources USING btree (doi) WHERE (doi IS NOT NULL);


--
-- Name: uq_evidence_resources_pmid; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_evidence_resources_pmid ON public.evidence_resources USING btree (pmid) WHERE (pmid IS NOT NULL);


--
-- Name: uq_evidence_resources_sha256; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_evidence_resources_sha256 ON public.evidence_resources USING btree (sha256) WHERE (sha256 IS NOT NULL);


--
-- Name: uq_import_candidates_source; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_import_candidates_source ON public.exercise_import_candidates USING btree (source, source_id);


--
-- Name: uq_knowledge_assignments_active; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_knowledge_assignments_active ON public.knowledge_assignments USING btree (organization_id, version_id, assignment_type) WHERE (completed_at IS NULL);


--
-- Name: uq_knowledge_items_slug_active; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_knowledge_items_slug_active ON public.knowledge_items USING btree (organization_id, slug) WHERE ((slug IS NOT NULL) AND (deleted_at IS NULL));


--
-- Name: uq_knowledge_sources_version_source; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_knowledge_sources_version_source ON public.knowledge_sources USING btree (organization_id, version_id, source_type, source_id) WHERE ((version_id IS NOT NULL) AND (source_id IS NOT NULL));


--
-- Name: uq_nfse_records_org_numero_rps; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_nfse_records_org_numero_rps ON public.nfse_records USING btree (organization_id, numero_rps);


--
-- Name: uq_organization_evidence_org_article; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_organization_evidence_org_article ON public.organization_evidence USING btree (organization_id, article_id);


--
-- Name: uq_patient_protocols_active; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_patient_protocols_active ON public.patient_protocols USING btree (organization_id, patient_id, protocol_id) WHERE ((status = 'active'::public.patient_protocol_status) AND (deleted_at IS NULL));


--
-- Name: whatsapp_pending_replies_org_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX whatsapp_pending_replies_org_status_idx ON public.whatsapp_pending_replies USING btree (organization_id, status, created_at DESC);


--
-- Name: biomechanics_metrics trg_bio_block_metric_mutation_when_signed; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_bio_block_metric_mutation_when_signed BEFORE DELETE OR UPDATE ON public.biomechanics_metrics FOR EACH ROW EXECUTE FUNCTION public.bio_block_metric_mutation_when_signed();


--
-- Name: biomechanics_assessments trg_bio_block_synthetic_on_signed; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_bio_block_synthetic_on_signed BEFORE UPDATE OF status ON public.biomechanics_assessments FOR EACH ROW EXECUTE FUNCTION public.bio_block_synthetic_on_signed();


--
-- Name: contacts trg_contacts_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_contacts_set_updated_at BEFORE UPDATE ON public.contacts FOR EACH ROW EXECUTE FUNCTION public.contacts_set_updated_at();


--
-- Name: crm_automation_rules trg_crm_automation_rules_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_crm_automation_rules_touch BEFORE UPDATE ON public.crm_automation_rules FOR EACH ROW EXECUTE FUNCTION public.crm_automation_rules_touch();


--
-- Name: leads trg_lead_efetivado_to_patient; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_lead_efetivado_to_patient AFTER INSERT OR UPDATE OF estagio ON public.leads FOR EACH ROW EXECUTE FUNCTION public.lead_efetivado_to_patient();


--
-- Name: leads trg_lead_stage_to_contact_lifecycle; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_lead_stage_to_contact_lifecycle AFTER INSERT OR UPDATE OF estagio ON public.leads FOR EACH ROW EXECUTE FUNCTION public.lead_stage_to_contact_lifecycle();


--
-- Name: nps_surveys trg_nps_on_response; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_nps_on_response BEFORE UPDATE OF score ON public.nps_surveys FOR EACH ROW WHEN ((old.score IS DISTINCT FROM new.score)) EXECUTE FUNCTION public.nps_on_response();


--
-- Name: nps_surveys trg_nps_surveys_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_nps_surveys_touch BEFORE UPDATE ON public.nps_surveys FOR EACH ROW EXECUTE FUNCTION public.nps_surveys_touch();


--
-- Name: doctors update_doctors_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_doctors_updated_at BEFORE UPDATE ON public.doctors FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: account account_userId_fkey; Type: FK CONSTRAINT; Schema: neon_auth; Owner: -
--

ALTER TABLE ONLY neon_auth.account
    ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES neon_auth."user"(id) ON DELETE CASCADE;


--
-- Name: invitation invitation_inviterId_fkey; Type: FK CONSTRAINT; Schema: neon_auth; Owner: -
--

ALTER TABLE ONLY neon_auth.invitation
    ADD CONSTRAINT "invitation_inviterId_fkey" FOREIGN KEY ("inviterId") REFERENCES neon_auth."user"(id) ON DELETE CASCADE;


--
-- Name: invitation invitation_organizationId_fkey; Type: FK CONSTRAINT; Schema: neon_auth; Owner: -
--

ALTER TABLE ONLY neon_auth.invitation
    ADD CONSTRAINT "invitation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES neon_auth.organization(id) ON DELETE CASCADE;


--
-- Name: member member_organizationId_fkey; Type: FK CONSTRAINT; Schema: neon_auth; Owner: -
--

ALTER TABLE ONLY neon_auth.member
    ADD CONSTRAINT "member_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES neon_auth.organization(id) ON DELETE CASCADE;


--
-- Name: member member_userId_fkey; Type: FK CONSTRAINT; Schema: neon_auth; Owner: -
--

ALTER TABLE ONLY neon_auth.member
    ADD CONSTRAINT "member_userId_fkey" FOREIGN KEY ("userId") REFERENCES neon_auth."user"(id) ON DELETE CASCADE;


--
-- Name: session session_userId_fkey; Type: FK CONSTRAINT; Schema: neon_auth; Owner: -
--

ALTER TABLE ONLY neon_auth.session
    ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES neon_auth."user"(id) ON DELETE CASCADE;


--
-- Name: achievements_log achievements_log_achievement_id_achievements_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.achievements_log
    ADD CONSTRAINT achievements_log_achievement_id_achievements_id_fk FOREIGN KEY (achievement_id) REFERENCES public.achievements(id);


--
-- Name: achievements_log achievements_log_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.achievements_log
    ADD CONSTRAINT achievements_log_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: activity_lab_clinic_profiles activity_lab_clinic_profiles_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_lab_clinic_profiles
    ADD CONSTRAINT activity_lab_clinic_profiles_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: activity_lab_sessions activity_lab_sessions_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_lab_sessions
    ADD CONSTRAINT activity_lab_sessions_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: activity_lab_sessions activity_lab_sessions_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_lab_sessions
    ADD CONSTRAINT activity_lab_sessions_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: ai_config ai_config_default_analysis_model_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_config
    ADD CONSTRAINT ai_config_default_analysis_model_fkey FOREIGN KEY (default_analysis_model) REFERENCES public.ai_models(id);


--
-- Name: ai_config ai_config_default_chat_model_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_config
    ADD CONSTRAINT ai_config_default_chat_model_fkey FOREIGN KEY (default_chat_model) REFERENCES public.ai_models(id);


--
-- Name: ai_config ai_config_default_transcription_model_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_config
    ADD CONSTRAINT ai_config_default_transcription_model_fkey FOREIGN KEY (default_transcription_model) REFERENCES public.ai_models(id);


--
-- Name: ai_config ai_config_default_vision_model_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_config
    ADD CONSTRAINT ai_config_default_vision_model_fkey FOREIGN KEY (default_vision_model) REFERENCES public.ai_models(id);


--
-- Name: ai_config ai_config_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_config
    ADD CONSTRAINT ai_config_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: ai_usage_events ai_usage_events_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_usage_events
    ADD CONSTRAINT ai_usage_events_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: ai_usage_events ai_usage_events_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_usage_events
    ADD CONSTRAINT ai_usage_events_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: ai_usage_logs ai_usage_logs_model_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_usage_logs
    ADD CONSTRAINT ai_usage_logs_model_id_fkey FOREIGN KEY (model_id) REFERENCES public.ai_models(id);


--
-- Name: ai_usage_logs ai_usage_logs_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_usage_logs
    ADD CONSTRAINT ai_usage_logs_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: ai_usage_logs ai_usage_logs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_usage_logs
    ADD CONSTRAINT ai_usage_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE SET NULL;


--
-- Name: announcement_reads announcement_reads_announcement_id_announcements_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcement_reads
    ADD CONSTRAINT announcement_reads_announcement_id_announcements_id_fk FOREIGN KEY (announcement_id) REFERENCES public.announcements(id);


--
-- Name: announcements announcements_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: appointment_waitlist appointment_waitlist_contact_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointment_waitlist
    ADD CONSTRAINT appointment_waitlist_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES public.contacts(id) ON DELETE SET NULL;


--
-- Name: appointment_waitlist appointment_waitlist_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointment_waitlist
    ADD CONSTRAINT appointment_waitlist_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: appointment_waitlist appointment_waitlist_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointment_waitlist
    ADD CONSTRAINT appointment_waitlist_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE SET NULL;


--
-- Name: appointments appointments_organization_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_organization_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: appointments appointments_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: audio_transcription_budgets audio_transcription_budgets_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audio_transcription_budgets
    ADD CONSTRAINT audio_transcription_budgets_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: autocomplete_catalog autocomplete_catalog_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.autocomplete_catalog
    ADD CONSTRAINT autocomplete_catalog_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: biomechanics_annotations biomechanics_annotations_assessment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_annotations
    ADD CONSTRAINT biomechanics_annotations_assessment_id_fkey FOREIGN KEY (assessment_id) REFERENCES public.biomechanics_assessments(id);


--
-- Name: biomechanics_annotations biomechanics_annotations_media_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_annotations
    ADD CONSTRAINT biomechanics_annotations_media_id_fkey FOREIGN KEY (media_id) REFERENCES public.biomechanics_media(id);


--
-- Name: biomechanics_assessments biomechanics_assessments_amends_assessment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_assessments
    ADD CONSTRAINT biomechanics_assessments_amends_assessment_id_fkey FOREIGN KEY (amends_assessment_id) REFERENCES public.biomechanics_assessments(id);


--
-- Name: biomechanics_assessments biomechanics_assessments_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_assessments
    ADD CONSTRAINT biomechanics_assessments_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: biomechanics_assessments biomechanics_assessments_superseded_by_assessment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_assessments
    ADD CONSTRAINT biomechanics_assessments_superseded_by_assessment_id_fkey FOREIGN KEY (superseded_by_assessment_id) REFERENCES public.biomechanics_assessments(id);


--
-- Name: biomechanics_events biomechanics_events_assessment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_events
    ADD CONSTRAINT biomechanics_events_assessment_id_fkey FOREIGN KEY (assessment_id) REFERENCES public.biomechanics_assessments(id);


--
-- Name: biomechanics_events biomechanics_events_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_events
    ADD CONSTRAINT biomechanics_events_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.biomechanics_jobs(id);


--
-- Name: biomechanics_events biomechanics_events_media_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_events
    ADD CONSTRAINT biomechanics_events_media_id_fkey FOREIGN KEY (media_id) REFERENCES public.biomechanics_media(id);


--
-- Name: biomechanics_frames biomechanics_frames_assessment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_frames
    ADD CONSTRAINT biomechanics_frames_assessment_id_fkey FOREIGN KEY (assessment_id) REFERENCES public.biomechanics_assessments(id);


--
-- Name: biomechanics_frames biomechanics_frames_media_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_frames
    ADD CONSTRAINT biomechanics_frames_media_id_fkey FOREIGN KEY (media_id) REFERENCES public.biomechanics_media(id);


--
-- Name: biomechanics_jobs biomechanics_jobs_assessment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_jobs
    ADD CONSTRAINT biomechanics_jobs_assessment_id_fkey FOREIGN KEY (assessment_id) REFERENCES public.biomechanics_assessments(id);


--
-- Name: biomechanics_jobs biomechanics_jobs_media_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_jobs
    ADD CONSTRAINT biomechanics_jobs_media_id_fkey FOREIGN KEY (media_id) REFERENCES public.biomechanics_media(id);


--
-- Name: biomechanics_jobs biomechanics_jobs_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_jobs
    ADD CONSTRAINT biomechanics_jobs_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: biomechanics_jobs biomechanics_jobs_supersedes_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_jobs
    ADD CONSTRAINT biomechanics_jobs_supersedes_job_id_fkey FOREIGN KEY (supersedes_job_id) REFERENCES public.biomechanics_jobs(id);


--
-- Name: biomechanics_media biomechanics_media_assessment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_media
    ADD CONSTRAINT biomechanics_media_assessment_id_fkey FOREIGN KEY (assessment_id) REFERENCES public.biomechanics_assessments(id);


--
-- Name: biomechanics_media biomechanics_media_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_media
    ADD CONSTRAINT biomechanics_media_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: biomechanics_metrics biomechanics_metrics_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_metrics
    ADD CONSTRAINT biomechanics_metrics_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.biomechanics_jobs(id);


--
-- Name: biomechanics_metrics biomechanics_metrics_media_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_metrics
    ADD CONSTRAINT biomechanics_metrics_media_id_fkey FOREIGN KEY (media_id) REFERENCES public.biomechanics_media(id);


--
-- Name: biomechanics_metrics biomechanics_metrics_superseded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_metrics
    ADD CONSTRAINT biomechanics_metrics_superseded_by_fkey FOREIGN KEY (superseded_by) REFERENCES public.biomechanics_metrics(id);


--
-- Name: biomechanics_review_actions biomechanics_review_actions_assessment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_review_actions
    ADD CONSTRAINT biomechanics_review_actions_assessment_id_fkey FOREIGN KEY (assessment_id) REFERENCES public.biomechanics_assessments(id);


--
-- Name: board_automations board_automations_board_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.board_automations
    ADD CONSTRAINT board_automations_board_id_fkey FOREIGN KEY (board_id) REFERENCES public.boards(id) ON DELETE CASCADE;


--
-- Name: board_checklist_templates board_checklist_templates_board_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.board_checklist_templates
    ADD CONSTRAINT board_checklist_templates_board_id_fkey FOREIGN KEY (board_id) REFERENCES public.boards(id) ON DELETE CASCADE;


--
-- Name: board_columns board_columns_board_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.board_columns
    ADD CONSTRAINT board_columns_board_id_fkey FOREIGN KEY (board_id) REFERENCES public.boards(id) ON DELETE CASCADE;


--
-- Name: board_labels board_labels_board_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.board_labels
    ADD CONSTRAINT board_labels_board_id_fkey FOREIGN KEY (board_id) REFERENCES public.boards(id) ON DELETE CASCADE;


--
-- Name: centros_custo centros_custo_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.centros_custo
    ADD CONSTRAINT centros_custo_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: centros_custo centros_custo_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.centros_custo
    ADD CONSTRAINT centros_custo_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: checklist_items checklist_items_evento_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.checklist_items
    ADD CONSTRAINT checklist_items_evento_id_fkey FOREIGN KEY (evento_id) REFERENCES public.eventos(id) ON DELETE CASCADE;


--
-- Name: clinical_access_logs clinical_access_logs_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinical_access_logs
    ADD CONSTRAINT clinical_access_logs_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: clinical_access_logs clinical_access_logs_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinical_access_logs
    ADD CONSTRAINT clinical_access_logs_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: clinical_access_logs clinical_access_logs_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinical_access_logs
    ADD CONSTRAINT clinical_access_logs_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id);


--
-- Name: clinical_alerts clinical_alerts_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinical_alerts
    ADD CONSTRAINT clinical_alerts_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: clinical_scribe_logs clinical_scribe_logs_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinical_scribe_logs
    ADD CONSTRAINT clinical_scribe_logs_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: clinical_scribe_logs clinical_scribe_logs_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinical_scribe_logs
    ADD CONSTRAINT clinical_scribe_logs_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: contact_activities contact_activities_contact_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contact_activities
    ADD CONSTRAINT contact_activities_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES public.contacts(id) ON DELETE CASCADE;


--
-- Name: contact_scores contact_scores_contact_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contact_scores
    ADD CONSTRAINT contact_scores_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES public.contacts(id) ON DELETE CASCADE;


--
-- Name: contas_financeiras contas_financeiras_appointment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contas_financeiras
    ADD CONSTRAINT contas_financeiras_appointment_id_fkey FOREIGN KEY (appointment_id) REFERENCES public.appointments(id) ON DELETE SET NULL;


--
-- Name: contas_financeiras contas_financeiras_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contas_financeiras
    ADD CONSTRAINT contas_financeiras_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: contas_financeiras contas_financeiras_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contas_financeiras
    ADD CONSTRAINT contas_financeiras_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: contas_financeiras contas_financeiras_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contas_financeiras
    ADD CONSTRAINT contas_financeiras_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE SET NULL;


--
-- Name: convenios convenios_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.convenios
    ADD CONSTRAINT convenios_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: convenios convenios_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.convenios
    ADD CONSTRAINT convenios_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: crm_automation_executions crm_automation_executions_contact_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.crm_automation_executions
    ADD CONSTRAINT crm_automation_executions_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES public.contacts(id) ON DELETE CASCADE;


--
-- Name: crm_automation_executions crm_automation_executions_rule_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.crm_automation_executions
    ADD CONSTRAINT crm_automation_executions_rule_id_fkey FOREIGN KEY (rule_id) REFERENCES public.crm_automation_rules(id) ON DELETE CASCADE;


--
-- Name: crm_campanha_envios crm_campanha_envios_campanha_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.crm_campanha_envios
    ADD CONSTRAINT crm_campanha_envios_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES public.crm_campanhas(id) ON DELETE CASCADE;


--
-- Name: crm_tarefas crm_tarefas_lead_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.crm_tarefas
    ADD CONSTRAINT crm_tarefas_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES public.leads(id) ON DELETE SET NULL;


--
-- Name: daily_quests daily_quests_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.daily_quests
    ADD CONSTRAINT daily_quests_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: doctors doctors_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doctors
    ADD CONSTRAINT doctors_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(user_id);


--
-- Name: doctors doctors_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doctors
    ADD CONSTRAINT doctors_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: empresas_parceiras empresas_parceiras_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.empresas_parceiras
    ADD CONSTRAINT empresas_parceiras_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: empresas_parceiras empresas_parceiras_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.empresas_parceiras
    ADD CONSTRAINT empresas_parceiras_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: evaluation_form_fields evaluation_form_fields_form_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evaluation_form_fields
    ADD CONSTRAINT evaluation_form_fields_form_id_fkey FOREIGN KEY (form_id) REFERENCES public.evaluation_forms(id) ON DELETE CASCADE;


--
-- Name: evaluation_forms evaluation_forms_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evaluation_forms
    ADD CONSTRAINT evaluation_forms_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: evento_contratados evento_contratados_contratado_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evento_contratados
    ADD CONSTRAINT evento_contratados_contratado_id_fkey FOREIGN KEY (contratado_id) REFERENCES public.contratados(id) ON DELETE CASCADE;


--
-- Name: evento_contratados evento_contratados_evento_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evento_contratados
    ADD CONSTRAINT evento_contratados_evento_id_fkey FOREIGN KEY (evento_id) REFERENCES public.eventos(id) ON DELETE CASCADE;


--
-- Name: evidence_collection_items evidence_collection_items_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_collection_items
    ADD CONSTRAINT evidence_collection_items_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: evidence_collections evidence_collections_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_collections
    ADD CONSTRAINT evidence_collections_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: evidence_comparison_items evidence_comparison_items_organization_id_article_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_comparison_items
    ADD CONSTRAINT evidence_comparison_items_organization_id_article_id_fkey FOREIGN KEY (organization_id, article_id) REFERENCES public.organization_evidence(organization_id, article_id) ON DELETE RESTRICT;


--
-- Name: evidence_comparison_items evidence_comparison_items_organization_id_comparison_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_comparison_items
    ADD CONSTRAINT evidence_comparison_items_organization_id_comparison_id_fkey FOREIGN KEY (organization_id, comparison_id) REFERENCES public.evidence_comparisons(organization_id, id) ON DELETE CASCADE;


--
-- Name: evidence_comparison_items evidence_comparison_items_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_comparison_items
    ADD CONSTRAINT evidence_comparison_items_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: evidence_comparisons evidence_comparisons_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_comparisons
    ADD CONSTRAINT evidence_comparisons_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: evidence_links evidence_links_article_pmid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_links
    ADD CONSTRAINT evidence_links_article_pmid_fkey FOREIGN KEY (article_pmid) REFERENCES public.evidence_articles(pmid) ON DELETE CASCADE;


--
-- Name: evidence_reviews evidence_reviews_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_reviews
    ADD CONSTRAINT evidence_reviews_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: evolution_measurements evolution_measurements_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evolution_measurements
    ADD CONSTRAINT evolution_measurements_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(user_id);


--
-- Name: evolution_measurements evolution_measurements_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evolution_measurements
    ADD CONSTRAINT evolution_measurements_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: evolution_measurements evolution_measurements_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evolution_measurements
    ADD CONSTRAINT evolution_measurements_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: evolution_templates evolution_templates_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evolution_templates
    ADD CONSTRAINT evolution_templates_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: exercise_evidence exercise_evidence_exercise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_evidence
    ADD CONSTRAINT exercise_evidence_exercise_id_fkey FOREIGN KEY (exercise_id) REFERENCES public.exercises(id) ON DELETE CASCADE;


--
-- Name: exercise_favorites exercise_favorites_exercise_id_exercises_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_favorites
    ADD CONSTRAINT exercise_favorites_exercise_id_exercises_id_fk FOREIGN KEY (exercise_id) REFERENCES public.exercises(id);


--
-- Name: exercise_import_candidates exercise_import_candidates_promoted_exercise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_import_candidates
    ADD CONSTRAINT exercise_import_candidates_promoted_exercise_id_fkey FOREIGN KEY (promoted_exercise_id) REFERENCES public.exercises(id) ON DELETE SET NULL;


--
-- Name: exercise_media_attachments exercise_media_attachments_exercise_id_exercises_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_media_attachments
    ADD CONSTRAINT exercise_media_attachments_exercise_id_exercises_id_fk FOREIGN KEY (exercise_id) REFERENCES public.exercises(id) ON DELETE CASCADE;


--
-- Name: exercise_media_attachments exercise_media_attachments_media_id_media_gallery_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_media_attachments
    ADD CONSTRAINT exercise_media_attachments_media_id_media_gallery_id_fk FOREIGN KEY (media_id) REFERENCES public.media_gallery(id) ON DELETE SET NULL;


--
-- Name: exercise_plan_items exercise_plan_items_exercise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_plan_items
    ADD CONSTRAINT exercise_plan_items_exercise_id_fkey FOREIGN KEY (exercise_id) REFERENCES public.exercises(id) ON DELETE SET NULL;


--
-- Name: exercise_plan_items exercise_plan_items_plan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_plan_items
    ADD CONSTRAINT exercise_plan_items_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.exercise_plans(id) ON DELETE CASCADE;


--
-- Name: exercise_prescriptions exercise_prescriptions_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_prescriptions
    ADD CONSTRAINT exercise_prescriptions_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: exercise_prescriptions exercise_prescriptions_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_prescriptions
    ADD CONSTRAINT exercise_prescriptions_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: exercise_prescriptions exercise_prescriptions_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_prescriptions
    ADD CONSTRAINT exercise_prescriptions_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: exercise_sessions exercise_sessions_exercise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_sessions
    ADD CONSTRAINT exercise_sessions_exercise_id_fkey FOREIGN KEY (exercise_id) REFERENCES public.exercises(id) ON DELETE SET NULL;


--
-- Name: exercise_slug_backup exercise_slug_backup_exercise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_slug_backup
    ADD CONSTRAINT exercise_slug_backup_exercise_id_fkey FOREIGN KEY (exercise_id) REFERENCES public.exercises(id) ON DELETE CASCADE;


--
-- Name: exercise_template_items exercise_template_items_template_id_exercise_templates_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_template_items
    ADD CONSTRAINT exercise_template_items_template_id_exercise_templates_id_fk FOREIGN KEY (template_id) REFERENCES public.exercise_templates(id);


--
-- Name: exercises exercises_category_id_exercise_categories_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercises
    ADD CONSTRAINT exercises_category_id_exercise_categories_id_fk FOREIGN KEY (category_id) REFERENCES public.exercise_categories(id);


--
-- Name: appointments fk_appointments_contact_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT fk_appointments_contact_id FOREIGN KEY (contact_id) REFERENCES public.contacts(id) ON DELETE SET NULL;


--
-- Name: biomechanics_assessments fk_biomechanics_assessments_job_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_assessments
    ADD CONSTRAINT fk_biomechanics_assessments_job_id FOREIGN KEY (job_id) REFERENCES public.biomechanics_jobs(id) ON DELETE SET NULL;


--
-- Name: biomechanics_assessments fk_biomechanics_assessments_primary_media_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_assessments
    ADD CONSTRAINT fk_biomechanics_assessments_primary_media_id FOREIGN KEY (primary_media_id) REFERENCES public.biomechanics_media(id) ON DELETE SET NULL;


--
-- Name: biomechanics_assessments fk_biomechanics_assessments_protocol_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biomechanics_assessments
    ADD CONSTRAINT fk_biomechanics_assessments_protocol_id FOREIGN KEY (protocol_id) REFERENCES public.biomechanics_protocols(id) ON DELETE SET NULL;


--
-- Name: evidence_collection_items fk_evidence_collection_items_article; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_collection_items
    ADD CONSTRAINT fk_evidence_collection_items_article FOREIGN KEY (organization_id, article_id) REFERENCES public.organization_evidence(organization_id, article_id) ON DELETE CASCADE;


--
-- Name: evidence_collection_items fk_evidence_collection_items_collection; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_collection_items
    ADD CONSTRAINT fk_evidence_collection_items_collection FOREIGN KEY (organization_id, collection_id) REFERENCES public.evidence_collections(organization_id, id) ON DELETE CASCADE;


--
-- Name: evidence_reviews fk_evidence_reviews_article; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_reviews
    ADD CONSTRAINT fk_evidence_reviews_article FOREIGN KEY (organization_id, article_id) REFERENCES public.organization_evidence(organization_id, article_id) ON DELETE CASCADE;


--
-- Name: knowledge_items fk_knowledge_items_approved_version; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_items
    ADD CONSTRAINT fk_knowledge_items_approved_version FOREIGN KEY (organization_id, id, approved_version_id) REFERENCES public.knowledge_item_versions(organization_id, item_id, id) DEFERRABLE INITIALLY DEFERRED;


--
-- Name: knowledge_items fk_knowledge_items_published_version; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_items
    ADD CONSTRAINT fk_knowledge_items_published_version FOREIGN KEY (organization_id, id, published_version_id) REFERENCES public.knowledge_item_versions(organization_id, item_id, id) DEFERRABLE INITIALLY DEFERRED;


--
-- Name: leads fk_leads_contact_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT fk_leads_contact_id FOREIGN KEY (contact_id) REFERENCES public.contacts(id) ON DELETE SET NULL;


--
-- Name: patients fk_patients_contact_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patients
    ADD CONSTRAINT fk_patients_contact_id FOREIGN KEY (contact_id) REFERENCES public.contacts(id) ON DELETE SET NULL;


--
-- Name: sessions fk_sessions_contact_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT fk_sessions_contact_id FOREIGN KEY (contact_id) REFERENCES public.contacts(id) ON DELETE SET NULL;


--
-- Name: formas_pagamento formas_pagamento_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.formas_pagamento
    ADD CONSTRAINT formas_pagamento_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: formas_pagamento formas_pagamento_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.formas_pagamento
    ADD CONSTRAINT formas_pagamento_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: fornecedores fornecedores_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fornecedores
    ADD CONSTRAINT fornecedores_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: fornecedores fornecedores_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fornecedores
    ADD CONSTRAINT fornecedores_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: generated_reports generated_reports_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.generated_reports
    ADD CONSTRAINT generated_reports_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: generated_reports generated_reports_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.generated_reports
    ADD CONSTRAINT generated_reports_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: generated_reports generated_reports_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.generated_reports
    ADD CONSTRAINT generated_reports_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: goals goals_medical_record_id_medical_records_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.goals
    ADD CONSTRAINT goals_medical_record_id_medical_records_id_fk FOREIGN KEY (medical_record_id) REFERENCES public.medical_records(id);


--
-- Name: google_sync_logs google_sync_logs_integration_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.google_sync_logs
    ADD CONSTRAINT google_sync_logs_integration_id_fkey FOREIGN KEY (integration_id) REFERENCES public.google_integrations(id) ON DELETE CASCADE;


--
-- Name: group_checkins group_checkins_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_checkins
    ADD CONSTRAINT group_checkins_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.group_sessions(id) ON DELETE CASCADE;


--
-- Name: group_class_schedules group_class_schedules_class_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_class_schedules
    ADD CONSTRAINT group_class_schedules_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.group_classes(id) ON DELETE CASCADE;


--
-- Name: group_enrollments group_enrollments_class_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_enrollments
    ADD CONSTRAINT group_enrollments_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.group_classes(id) ON DELETE CASCADE;


--
-- Name: group_sessions group_sessions_class_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_sessions
    ADD CONSTRAINT group_sessions_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.group_classes(id) ON DELETE CASCADE;


--
-- Name: group_waitlist group_waitlist_class_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_waitlist
    ADD CONSTRAINT group_waitlist_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.group_classes(id) ON DELETE CASCADE;


--
-- Name: identity_history identity_history_contact_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.identity_history
    ADD CONSTRAINT identity_history_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES public.whatsapp_contacts(id) ON DELETE CASCADE;


--
-- Name: jules_learnings jules_learnings_pr_review_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.jules_learnings
    ADD CONSTRAINT jules_learnings_pr_review_id_fkey FOREIGN KEY (pr_review_id) REFERENCES public.jules_pr_reviews(id) ON DELETE SET NULL;


--
-- Name: jules_learnings jules_learnings_pr_review_id_jules_pr_reviews_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.jules_learnings
    ADD CONSTRAINT jules_learnings_pr_review_id_jules_pr_reviews_id_fk FOREIGN KEY (pr_review_id) REFERENCES public.jules_pr_reviews(id) ON DELETE SET NULL;


--
-- Name: knowledge_annotations knowledge_annotations_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_annotations
    ADD CONSTRAINT knowledge_annotations_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: knowledge_articles knowledge_articles_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_articles
    ADD CONSTRAINT knowledge_articles_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: knowledge_assignments knowledge_assignments_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_assignments
    ADD CONSTRAINT knowledge_assignments_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: knowledge_assignments knowledge_assignments_organization_id_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_assignments
    ADD CONSTRAINT knowledge_assignments_organization_id_item_id_fkey FOREIGN KEY (organization_id, item_id) REFERENCES public.knowledge_items(organization_id, id) ON DELETE CASCADE;


--
-- Name: knowledge_assignments knowledge_assignments_organization_id_item_id_version_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_assignments
    ADD CONSTRAINT knowledge_assignments_organization_id_item_id_version_id_fkey FOREIGN KEY (organization_id, item_id, version_id) REFERENCES public.knowledge_item_versions(organization_id, item_id, id) ON DELETE CASCADE;


--
-- Name: knowledge_audit_events knowledge_audit_events_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_audit_events
    ADD CONSTRAINT knowledge_audit_events_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: knowledge_audit knowledge_audit_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_audit
    ADD CONSTRAINT knowledge_audit_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: knowledge_capability_grants knowledge_capability_grants_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_capability_grants
    ADD CONSTRAINT knowledge_capability_grants_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: knowledge_curation knowledge_curation_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_curation
    ADD CONSTRAINT knowledge_curation_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: knowledge_idempotency_keys knowledge_idempotency_keys_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_idempotency_keys
    ADD CONSTRAINT knowledge_idempotency_keys_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: knowledge_item_versions knowledge_item_versions_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_item_versions
    ADD CONSTRAINT knowledge_item_versions_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: knowledge_item_versions knowledge_item_versions_organization_id_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_item_versions
    ADD CONSTRAINT knowledge_item_versions_organization_id_item_id_fkey FOREIGN KEY (organization_id, item_id) REFERENCES public.knowledge_items(organization_id, id) ON DELETE CASCADE;


--
-- Name: knowledge_items knowledge_items_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_items
    ADD CONSTRAINT knowledge_items_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: knowledge_notes knowledge_notes_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_notes
    ADD CONSTRAINT knowledge_notes_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: knowledge_reviews knowledge_reviews_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_reviews
    ADD CONSTRAINT knowledge_reviews_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: knowledge_reviews knowledge_reviews_organization_id_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_reviews
    ADD CONSTRAINT knowledge_reviews_organization_id_item_id_fkey FOREIGN KEY (organization_id, item_id) REFERENCES public.knowledge_items(organization_id, id) ON DELETE CASCADE;


--
-- Name: knowledge_reviews knowledge_reviews_organization_id_item_id_version_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_reviews
    ADD CONSTRAINT knowledge_reviews_organization_id_item_id_version_id_fkey FOREIGN KEY (organization_id, item_id, version_id) REFERENCES public.knowledge_item_versions(organization_id, item_id, id) ON DELETE CASCADE;


--
-- Name: knowledge_source_map knowledge_source_map_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_source_map
    ADD CONSTRAINT knowledge_source_map_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: knowledge_source_map knowledge_source_map_organization_id_knowledge_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_source_map
    ADD CONSTRAINT knowledge_source_map_organization_id_knowledge_item_id_fkey FOREIGN KEY (organization_id, knowledge_item_id) REFERENCES public.knowledge_items(organization_id, id) ON DELETE CASCADE;


--
-- Name: knowledge_sources knowledge_sources_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_sources
    ADD CONSTRAINT knowledge_sources_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: knowledge_sources knowledge_sources_organization_id_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_sources
    ADD CONSTRAINT knowledge_sources_organization_id_item_id_fkey FOREIGN KEY (organization_id, item_id) REFERENCES public.knowledge_items(organization_id, id) ON DELETE CASCADE;


--
-- Name: knowledge_sources knowledge_sources_organization_id_item_id_version_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_sources
    ADD CONSTRAINT knowledge_sources_organization_id_item_id_version_id_fkey FOREIGN KEY (organization_id, item_id, version_id) REFERENCES public.knowledge_item_versions(organization_id, item_id, id) ON DELETE CASCADE;


--
-- Name: lead_historico lead_historico_lead_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lead_historico
    ADD CONSTRAINT lead_historico_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES public.leads(id) ON DELETE CASCADE;


--
-- Name: lgpd_deletion_requests lgpd_deletion_requests_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lgpd_deletion_requests
    ADD CONSTRAINT lgpd_deletion_requests_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: lgpd_deletion_requests lgpd_deletion_requests_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lgpd_deletion_requests
    ADD CONSTRAINT lgpd_deletion_requests_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: lgpd_export_requests lgpd_export_requests_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lgpd_export_requests
    ADD CONSTRAINT lgpd_export_requests_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: marketing_consents marketing_consents_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.marketing_consents
    ADD CONSTRAINT marketing_consents_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: marketing_exports marketing_exports_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.marketing_exports
    ADD CONSTRAINT marketing_exports_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE SET NULL;


--
-- Name: media_gallery media_gallery_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.media_gallery
    ADD CONSTRAINT media_gallery_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: medical_attachments medical_attachments_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_attachments
    ADD CONSTRAINT medical_attachments_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: medical_records medical_records_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_records
    ADD CONSTRAINT medical_records_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: medical_request_files medical_request_files_medical_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_request_files
    ADD CONSTRAINT medical_request_files_medical_request_id_fkey FOREIGN KEY (medical_request_id) REFERENCES public.medical_requests(id) ON DELETE CASCADE;


--
-- Name: medical_request_files medical_request_files_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_request_files
    ADD CONSTRAINT medical_request_files_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: medical_requests medical_requests_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_requests
    ADD CONSTRAINT medical_requests_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: medical_requests medical_requests_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_requests
    ADD CONSTRAINT medical_requests_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: nfse_config nfse_config_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nfse_config
    ADD CONSTRAINT nfse_config_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: nfse_config nfse_config_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nfse_config
    ADD CONSTRAINT nfse_config_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: nfse nfse_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nfse
    ADD CONSTRAINT nfse_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: nfse nfse_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nfse
    ADD CONSTRAINT nfse_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: nfse_records nfse_records_appointment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nfse_records
    ADD CONSTRAINT nfse_records_appointment_id_fkey FOREIGN KEY (appointment_id) REFERENCES public.appointments(id) ON DELETE SET NULL;


--
-- Name: nfse_records nfse_records_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nfse_records
    ADD CONSTRAINT nfse_records_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE SET NULL;


--
-- Name: note_attachments note_attachments_note_id_notes_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_attachments
    ADD CONSTRAINT note_attachments_note_id_notes_id_fk FOREIGN KEY (note_id) REFERENCES public.notes(id) ON DELETE CASCADE;


--
-- Name: note_attachments note_attachments_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_attachments
    ADD CONSTRAINT note_attachments_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: note_audit_logs note_audit_logs_note_id_notes_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_audit_logs
    ADD CONSTRAINT note_audit_logs_note_id_notes_id_fk FOREIGN KEY (note_id) REFERENCES public.notes(id) ON DELETE CASCADE;


--
-- Name: note_audit_logs note_audit_logs_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_audit_logs
    ADD CONSTRAINT note_audit_logs_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: note_audit_logs note_audit_logs_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_audit_logs
    ADD CONSTRAINT note_audit_logs_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE SET NULL;


--
-- Name: note_comments note_comments_note_id_notes_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_comments
    ADD CONSTRAINT note_comments_note_id_notes_id_fk FOREIGN KEY (note_id) REFERENCES public.notes(id) ON DELETE CASCADE;


--
-- Name: note_comments note_comments_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_comments
    ADD CONSTRAINT note_comments_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: note_comments note_comments_parent_comment_id_note_comments_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_comments
    ADD CONSTRAINT note_comments_parent_comment_id_note_comments_id_fk FOREIGN KEY (parent_comment_id) REFERENCES public.note_comments(id) ON DELETE SET NULL;


--
-- Name: note_favorites note_favorites_note_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_favorites
    ADD CONSTRAINT note_favorites_note_id_fkey FOREIGN KEY (note_id) REFERENCES public.notes(id) ON DELETE CASCADE;


--
-- Name: note_favorites note_favorites_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_favorites
    ADD CONSTRAINT note_favorites_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: note_mentions note_mentions_note_id_notes_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_mentions
    ADD CONSTRAINT note_mentions_note_id_notes_id_fk FOREIGN KEY (note_id) REFERENCES public.notes(id) ON DELETE CASCADE;


--
-- Name: note_mentions note_mentions_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_mentions
    ADD CONSTRAINT note_mentions_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: note_permissions note_permissions_note_id_notes_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_permissions
    ADD CONSTRAINT note_permissions_note_id_notes_id_fk FOREIGN KEY (note_id) REFERENCES public.notes(id) ON DELETE CASCADE;


--
-- Name: note_permissions note_permissions_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_permissions
    ADD CONSTRAINT note_permissions_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: note_portal_publications note_portal_publications_note_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_portal_publications
    ADD CONSTRAINT note_portal_publications_note_id_fkey FOREIGN KEY (note_id) REFERENCES public.notes(id) ON DELETE CASCADE;


--
-- Name: note_portal_publications note_portal_publications_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_portal_publications
    ADD CONSTRAINT note_portal_publications_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: note_portal_publications note_portal_publications_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_portal_publications
    ADD CONSTRAINT note_portal_publications_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: note_relations note_relations_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_relations
    ADD CONSTRAINT note_relations_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: note_relations note_relations_source_note_id_notes_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_relations
    ADD CONSTRAINT note_relations_source_note_id_notes_id_fk FOREIGN KEY (source_note_id) REFERENCES public.notes(id) ON DELETE CASCADE;


--
-- Name: note_revisions note_revisions_note_id_notes_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_revisions
    ADD CONSTRAINT note_revisions_note_id_notes_id_fk FOREIGN KEY (note_id) REFERENCES public.notes(id) ON DELETE CASCADE;


--
-- Name: note_revisions note_revisions_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_revisions
    ADD CONSTRAINT note_revisions_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: note_revisions note_revisions_restored_from_revision_id_note_revisions_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_revisions
    ADD CONSTRAINT note_revisions_restored_from_revision_id_note_revisions_id_fk FOREIGN KEY (restored_from_revision_id) REFERENCES public.note_revisions(id) ON DELETE SET NULL;


--
-- Name: note_tasks note_tasks_note_id_notes_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_tasks
    ADD CONSTRAINT note_tasks_note_id_notes_id_fk FOREIGN KEY (note_id) REFERENCES public.notes(id) ON DELETE CASCADE;


--
-- Name: note_tasks note_tasks_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_tasks
    ADD CONSTRAINT note_tasks_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: notes notes_appointment_id_appointments_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notes
    ADD CONSTRAINT notes_appointment_id_appointments_id_fk FOREIGN KEY (appointment_id) REFERENCES public.appointments(id) ON DELETE SET NULL;


--
-- Name: notes notes_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notes
    ADD CONSTRAINT notes_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: notes notes_parent_note_id_notes_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notes
    ADD CONSTRAINT notes_parent_note_id_notes_id_fk FOREIGN KEY (parent_note_id) REFERENCES public.notes(id) ON DELETE SET NULL;


--
-- Name: notes notes_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notes
    ADD CONSTRAINT notes_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE SET NULL;


--
-- Name: notes notes_session_id_sessions_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notes
    ADD CONSTRAINT notes_session_id_sessions_id_fk FOREIGN KEY (session_id) REFERENCES public.sessions(id) ON DELETE SET NULL;


--
-- Name: notes notes_template_source_id_notes_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notes
    ADD CONSTRAINT notes_template_source_id_notes_id_fk FOREIGN KEY (template_source_id) REFERENCES public.notes(id) ON DELETE SET NULL;


--
-- Name: nps_surveys nps_surveys_contact_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nps_surveys
    ADD CONSTRAINT nps_surveys_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES public.contacts(id) ON DELETE CASCADE;


--
-- Name: organization_evidence organization_evidence_article_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organization_evidence
    ADD CONSTRAINT organization_evidence_article_id_fkey FOREIGN KEY (article_id) REFERENCES public.evidence_resources(article_id) ON DELETE RESTRICT;


--
-- Name: organization_evidence organization_evidence_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organization_evidence
    ADD CONSTRAINT organization_evidence_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: organization_members organization_members_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organization_members
    ADD CONSTRAINT organization_members_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: package_session_log package_session_log_patient_package_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.package_session_log
    ADD CONSTRAINT package_session_log_patient_package_id_fkey FOREIGN KEY (patient_package_id) REFERENCES public.patient_packages(id);


--
-- Name: package_usage package_usage_appointment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.package_usage
    ADD CONSTRAINT package_usage_appointment_id_fkey FOREIGN KEY (appointment_id) REFERENCES public.appointments(id) ON DELETE SET NULL;


--
-- Name: package_usage package_usage_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.package_usage
    ADD CONSTRAINT package_usage_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: package_usage package_usage_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.package_usage
    ADD CONSTRAINT package_usage_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: package_usage package_usage_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.package_usage
    ADD CONSTRAINT package_usage_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: package_usage package_usage_patient_package_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.package_usage
    ADD CONSTRAINT package_usage_patient_package_id_fkey FOREIGN KEY (patient_package_id) REFERENCES public.patient_packages(id) ON DELETE CASCADE;


--
-- Name: package_usage package_usage_patient_package_id_patient_packages_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.package_usage
    ADD CONSTRAINT package_usage_patient_package_id_patient_packages_id_fk FOREIGN KEY (patient_package_id) REFERENCES public.patient_packages(id);


--
-- Name: pagamentos pagamentos_appointment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pagamentos
    ADD CONSTRAINT pagamentos_appointment_id_fkey FOREIGN KEY (appointment_id) REFERENCES public.appointments(id) ON DELETE SET NULL;


--
-- Name: pagamentos pagamentos_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pagamentos
    ADD CONSTRAINT pagamentos_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: pagamentos pagamentos_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pagamentos
    ADD CONSTRAINT pagamentos_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: pagamentos pagamentos_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pagamentos
    ADD CONSTRAINT pagamentos_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE SET NULL;


--
-- Name: pain_map_points pain_map_points_pain_map_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pain_map_points
    ADD CONSTRAINT pain_map_points_pain_map_id_fkey FOREIGN KEY (pain_map_id) REFERENCES public.pain_maps(id) ON DELETE CASCADE;


--
-- Name: pain_map_points pain_map_points_pain_map_id_pain_maps_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pain_map_points
    ADD CONSTRAINT pain_map_points_pain_map_id_pain_maps_id_fk FOREIGN KEY (pain_map_id) REFERENCES public.pain_maps(id);


--
-- Name: pain_maps pain_maps_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pain_maps
    ADD CONSTRAINT pain_maps_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: pain_maps pain_maps_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pain_maps
    ADD CONSTRAINT pain_maps_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: pain_maps pain_maps_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pain_maps
    ADD CONSTRAINT pain_maps_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: participantes participantes_evento_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.participantes
    ADD CONSTRAINT participantes_evento_id_fkey FOREIGN KEY (evento_id) REFERENCES public.eventos(id) ON DELETE CASCADE;


--
-- Name: pathologies pathologies_medical_record_id_medical_records_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pathologies
    ADD CONSTRAINT pathologies_medical_record_id_medical_records_id_fk FOREIGN KEY (medical_record_id) REFERENCES public.medical_records(id);


--
-- Name: pathology_required_measurements pathology_required_measurements_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pathology_required_measurements
    ADD CONSTRAINT pathology_required_measurements_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: patient_challenges patient_challenges_challenge_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_challenges
    ADD CONSTRAINT patient_challenges_challenge_id_fkey FOREIGN KEY (challenge_id) REFERENCES public.weekly_challenges(id) ON DELETE CASCADE;


--
-- Name: patient_documents patient_documents_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_documents
    ADD CONSTRAINT patient_documents_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: patient_documents patient_documents_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_documents
    ADD CONSTRAINT patient_documents_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: patient_evaluation_responses patient_evaluation_responses_form_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_evaluation_responses
    ADD CONSTRAINT patient_evaluation_responses_form_id_fkey FOREIGN KEY (form_id) REFERENCES public.evaluation_forms(id) ON DELETE CASCADE;


--
-- Name: patient_evaluation_responses patient_evaluation_responses_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_evaluation_responses
    ADD CONSTRAINT patient_evaluation_responses_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: patient_exam_files patient_exam_files_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_exam_files
    ADD CONSTRAINT patient_exam_files_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.patient_exams(id) ON DELETE CASCADE;


--
-- Name: patient_exam_files patient_exam_files_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_exam_files
    ADD CONSTRAINT patient_exam_files_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: patient_exams patient_exams_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_exams
    ADD CONSTRAINT patient_exams_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: patient_exams patient_exams_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_exams
    ADD CONSTRAINT patient_exams_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: patient_gamification patient_gamification_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_gamification
    ADD CONSTRAINT patient_gamification_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: patient_goal_tracking patient_goal_tracking_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_goal_tracking
    ADD CONSTRAINT patient_goal_tracking_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: patient_goal_tracking patient_goal_tracking_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_goal_tracking
    ADD CONSTRAINT patient_goal_tracking_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: patient_goals patient_goals_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_goals
    ADD CONSTRAINT patient_goals_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: patient_home_exercises patient_home_exercises_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_home_exercises
    ADD CONSTRAINT patient_home_exercises_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: patient_insights patient_insights_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_insights
    ADD CONSTRAINT patient_insights_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: patient_insights patient_insights_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_insights
    ADD CONSTRAINT patient_insights_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: patient_lifecycle_events patient_lifecycle_events_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_lifecycle_events
    ADD CONSTRAINT patient_lifecycle_events_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: patient_lifecycle_events patient_lifecycle_events_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_lifecycle_events
    ADD CONSTRAINT patient_lifecycle_events_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: patient_medical_returns patient_medical_returns_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_medical_returns
    ADD CONSTRAINT patient_medical_returns_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(user_id);


--
-- Name: patient_medical_returns patient_medical_returns_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_medical_returns
    ADD CONSTRAINT patient_medical_returns_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: patient_medical_returns patient_medical_returns_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_medical_returns
    ADD CONSTRAINT patient_medical_returns_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: patient_objective_assignments patient_objective_assignments_objective_id_patient_objectives_i; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_objective_assignments
    ADD CONSTRAINT patient_objective_assignments_objective_id_patient_objectives_i FOREIGN KEY (objective_id) REFERENCES public.patient_objectives(id);


--
-- Name: patient_objective_assignments patient_objective_assignments_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_objective_assignments
    ADD CONSTRAINT patient_objective_assignments_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: patient_outcome_measures patient_outcome_measures_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_outcome_measures
    ADD CONSTRAINT patient_outcome_measures_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: patient_outcome_measures patient_outcome_measures_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_outcome_measures
    ADD CONSTRAINT patient_outcome_measures_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: patient_packages patient_packages_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_packages
    ADD CONSTRAINT patient_packages_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: patient_packages patient_packages_package_template_id_session_package_templates_; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_packages
    ADD CONSTRAINT patient_packages_package_template_id_session_package_templates_ FOREIGN KEY (package_template_id) REFERENCES public.session_package_templates(id);


--
-- Name: patient_packages patient_packages_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_packages
    ADD CONSTRAINT patient_packages_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: patient_pathologies patient_pathologies_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_pathologies
    ADD CONSTRAINT patient_pathologies_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: patient_photos patient_photos_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_photos
    ADD CONSTRAINT patient_photos_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: patient_protocols patient_protocols_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_protocols
    ADD CONSTRAINT patient_protocols_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: patient_protocols patient_protocols_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_protocols
    ADD CONSTRAINT patient_protocols_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: patient_protocols patient_protocols_protocol_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_protocols
    ADD CONSTRAINT patient_protocols_protocol_id_fkey FOREIGN KEY (protocol_id) REFERENCES public.exercise_protocols(id) ON DELETE RESTRICT;


--
-- Name: patient_session_metrics patient_session_metrics_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_session_metrics
    ADD CONSTRAINT patient_session_metrics_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: patient_session_metrics patient_session_metrics_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_session_metrics
    ADD CONSTRAINT patient_session_metrics_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: patient_session_metrics patient_session_metrics_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_session_metrics
    ADD CONSTRAINT patient_session_metrics_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: patient_streaks patient_streaks_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_streaks
    ADD CONSTRAINT patient_streaks_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: patient_surgeries patient_surgeries_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_surgeries
    ADD CONSTRAINT patient_surgeries_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: patient_videos patient_videos_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_videos
    ADD CONSTRAINT patient_videos_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: patients patients_organization_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_organization_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: physical_examinations physical_examinations_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.physical_examinations
    ADD CONSTRAINT physical_examinations_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: pre_registrations pre_registrations_token_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pre_registrations
    ADD CONSTRAINT pre_registrations_token_id_fkey FOREIGN KEY (token_id) REFERENCES public.pre_registration_tokens(id);


--
-- Name: precadastros precadastros_token_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.precadastros
    ADD CONSTRAINT precadastros_token_id_fkey FOREIGN KEY (token_id) REFERENCES public.precadastro_tokens(id) ON DELETE CASCADE;


--
-- Name: precadastros precadastros_token_id_precadastro_tokens_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.precadastros
    ADD CONSTRAINT precadastros_token_id_precadastro_tokens_id_fk FOREIGN KEY (token_id) REFERENCES public.precadastro_tokens(id) ON DELETE CASCADE;


--
-- Name: prescribed_exercises prescribed_exercises_exercise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescribed_exercises
    ADD CONSTRAINT prescribed_exercises_exercise_id_fkey FOREIGN KEY (exercise_id) REFERENCES public.exercises(id) ON DELETE SET NULL;


--
-- Name: prescribed_exercises prescribed_exercises_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescribed_exercises
    ADD CONSTRAINT prescribed_exercises_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: prescribed_exercises prescribed_exercises_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescribed_exercises
    ADD CONSTRAINT prescribed_exercises_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: prescribed_exercises prescribed_exercises_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescribed_exercises
    ADD CONSTRAINT prescribed_exercises_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: protocol_exercises protocol_exercises_protocol_id_exercise_protocols_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.protocol_exercises
    ADD CONSTRAINT protocol_exercises_protocol_id_exercise_protocols_id_fk FOREIGN KEY (protocol_id) REFERENCES public.exercise_protocols(id);


--
-- Name: referral_codes referral_codes_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_codes
    ADD CONSTRAINT referral_codes_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: referral_redemptions referral_redemptions_referral_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_redemptions
    ADD CONSTRAINT referral_redemptions_referral_id_fkey FOREIGN KEY (referral_id) REFERENCES public.referral_codes(id) ON DELETE CASCADE;


--
-- Name: session_attachments session_attachments_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_attachments
    ADD CONSTRAINT session_attachments_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: session_attachments session_attachments_session_id_sessions_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_attachments
    ADD CONSTRAINT session_attachments_session_id_sessions_id_fk FOREIGN KEY (session_id) REFERENCES public.sessions(id);


--
-- Name: session_package_templates session_package_templates_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_package_templates
    ADD CONSTRAINT session_package_templates_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: session_package_templates session_package_templates_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_package_templates
    ADD CONSTRAINT session_package_templates_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: sessions sessions_appointment_id_appointments_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_appointment_id_appointments_id_fk FOREIGN KEY (appointment_id) REFERENCES public.appointments(id) ON DELETE SET NULL;


--
-- Name: sessions sessions_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: standardized_test_results standardized_test_results_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.standardized_test_results
    ADD CONSTRAINT standardized_test_results_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: standardized_test_results standardized_test_results_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.standardized_test_results
    ADD CONSTRAINT standardized_test_results_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: surgeries surgeries_medical_record_id_medical_records_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.surgeries
    ADD CONSTRAINT surgeries_medical_record_id_medical_records_id_fk FOREIGN KEY (medical_record_id) REFERENCES public.medical_records(id);


--
-- Name: tarefa_comments tarefa_comments_tarefa_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tarefa_comments
    ADD CONSTRAINT tarefa_comments_tarefa_id_fkey FOREIGN KEY (tarefa_id) REFERENCES public.tarefas(id) ON DELETE CASCADE;


--
-- Name: tarefas tarefas_board_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tarefas
    ADD CONSTRAINT tarefas_board_id_fkey FOREIGN KEY (board_id) REFERENCES public.boards(id) ON DELETE SET NULL;


--
-- Name: tarefas tarefas_column_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tarefas
    ADD CONSTRAINT tarefas_column_id_fkey FOREIGN KEY (column_id) REFERENCES public.board_columns(id) ON DELETE SET NULL;


--
-- Name: task_acknowledgments task_acknowledgments_task_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_acknowledgments
    ADD CONSTRAINT task_acknowledgments_task_id_fkey FOREIGN KEY (task_id) REFERENCES public.tasks(id);


--
-- Name: task_acknowledgments task_acknowledgments_task_id_tasks_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_acknowledgments
    ADD CONSTRAINT task_acknowledgments_task_id_tasks_id_fk FOREIGN KEY (task_id) REFERENCES public.tasks(id);


--
-- Name: task_assignments task_assignments_task_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_assignments
    ADD CONSTRAINT task_assignments_task_id_fkey FOREIGN KEY (task_id) REFERENCES public.tasks(id);


--
-- Name: task_assignments task_assignments_task_id_tasks_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_assignments
    ADD CONSTRAINT task_assignments_task_id_tasks_id_fk FOREIGN KEY (task_id) REFERENCES public.tasks(id);


--
-- Name: task_audit_logs task_audit_logs_task_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_audit_logs
    ADD CONSTRAINT task_audit_logs_task_id_fkey FOREIGN KEY (task_id) REFERENCES public.tasks(id);


--
-- Name: task_audit_logs task_audit_logs_task_id_tasks_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_audit_logs
    ADD CONSTRAINT task_audit_logs_task_id_tasks_id_fk FOREIGN KEY (task_id) REFERENCES public.tasks(id);


--
-- Name: task_columns task_columns_board_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_columns
    ADD CONSTRAINT task_columns_board_id_fkey FOREIGN KEY (board_id) REFERENCES public.task_boards(id);


--
-- Name: task_columns task_columns_board_id_task_boards_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_columns
    ADD CONSTRAINT task_columns_board_id_task_boards_id_fk FOREIGN KEY (board_id) REFERENCES public.task_boards(id);


--
-- Name: task_visibility task_visibility_task_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_visibility
    ADD CONSTRAINT task_visibility_task_id_fkey FOREIGN KEY (task_id) REFERENCES public.tasks(id);


--
-- Name: task_visibility task_visibility_task_id_tasks_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_visibility
    ADD CONSTRAINT task_visibility_task_id_tasks_id_fk FOREIGN KEY (task_id) REFERENCES public.tasks(id);


--
-- Name: tasks tasks_column_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_column_id_fkey FOREIGN KEY (column_id) REFERENCES public.task_columns(id);


--
-- Name: tasks tasks_column_id_task_columns_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_column_id_task_columns_id_fk FOREIGN KEY (column_id) REFERENCES public.task_columns(id);


--
-- Name: transacoes transacoes_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transacoes
    ADD CONSTRAINT transacoes_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: transacoes transacoes_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transacoes
    ADD CONSTRAINT transacoes_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: treatment_plans treatment_plans_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_plans
    ADD CONSTRAINT treatment_plans_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: treatment_sessions treatment_sessions_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_sessions
    ADD CONSTRAINT treatment_sessions_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: treatment_sessions treatment_sessions_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_sessions
    ADD CONSTRAINT treatment_sessions_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: user_inventory user_inventory_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_inventory
    ADD CONSTRAINT user_inventory_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.shop_items(id) ON DELETE CASCADE;


--
-- Name: user_vouchers user_vouchers_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_vouchers
    ADD CONSTRAINT user_vouchers_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: user_vouchers user_vouchers_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_vouchers
    ADD CONSTRAINT user_vouchers_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: user_vouchers user_vouchers_voucher_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_vouchers
    ADD CONSTRAINT user_vouchers_voucher_id_fkey FOREIGN KEY (voucher_id) REFERENCES public.vouchers(id) ON DELETE CASCADE;


--
-- Name: user_vouchers user_vouchers_voucher_id_vouchers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_vouchers
    ADD CONSTRAINT user_vouchers_voucher_id_vouchers_id_fk FOREIGN KEY (voucher_id) REFERENCES public.vouchers(id);


--
-- Name: voucher_checkout_sessions voucher_checkout_sessions_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.voucher_checkout_sessions
    ADD CONSTRAINT voucher_checkout_sessions_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: voucher_checkout_sessions voucher_checkout_sessions_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.voucher_checkout_sessions
    ADD CONSTRAINT voucher_checkout_sessions_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: voucher_checkout_sessions voucher_checkout_sessions_user_voucher_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.voucher_checkout_sessions
    ADD CONSTRAINT voucher_checkout_sessions_user_voucher_id_fkey FOREIGN KEY (user_voucher_id) REFERENCES public.user_vouchers(id) ON DELETE SET NULL;


--
-- Name: voucher_checkout_sessions voucher_checkout_sessions_voucher_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.voucher_checkout_sessions
    ADD CONSTRAINT voucher_checkout_sessions_voucher_id_fkey FOREIGN KEY (voucher_id) REFERENCES public.vouchers(id) ON DELETE CASCADE;


--
-- Name: voucher_checkout_sessions voucher_checkout_sessions_voucher_id_vouchers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.voucher_checkout_sessions
    ADD CONSTRAINT voucher_checkout_sessions_voucher_id_vouchers_id_fk FOREIGN KEY (voucher_id) REFERENCES public.vouchers(id);


--
-- Name: vouchers vouchers_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vouchers
    ADD CONSTRAINT vouchers_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: vouchers vouchers_organization_id_organizations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vouchers
    ADD CONSTRAINT vouchers_organization_id_organizations_id_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: wa_assignments wa_assignments_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_assignments
    ADD CONSTRAINT wa_assignments_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.wa_conversations(id);


--
-- Name: wa_assignments wa_assignments_conversation_id_wa_conversations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_assignments
    ADD CONSTRAINT wa_assignments_conversation_id_wa_conversations_id_fk FOREIGN KEY (conversation_id) REFERENCES public.wa_conversations(id);


--
-- Name: wa_conversation_tags wa_conversation_tags_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_conversation_tags
    ADD CONSTRAINT wa_conversation_tags_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.wa_conversations(id);


--
-- Name: wa_conversation_tags wa_conversation_tags_conversation_id_wa_conversations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_conversation_tags
    ADD CONSTRAINT wa_conversation_tags_conversation_id_wa_conversations_id_fk FOREIGN KEY (conversation_id) REFERENCES public.wa_conversations(id);


--
-- Name: wa_conversation_tags wa_conversation_tags_tag_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_conversation_tags
    ADD CONSTRAINT wa_conversation_tags_tag_id_fkey FOREIGN KEY (tag_id) REFERENCES public.wa_tags(id);


--
-- Name: wa_conversation_tags wa_conversation_tags_tag_id_wa_tags_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_conversation_tags
    ADD CONSTRAINT wa_conversation_tags_tag_id_wa_tags_id_fk FOREIGN KEY (tag_id) REFERENCES public.wa_tags(id);


--
-- Name: wa_conversations wa_conversations_contact_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_conversations
    ADD CONSTRAINT wa_conversations_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES public.whatsapp_contacts(id);


--
-- Name: wa_conversations wa_conversations_contact_id_whatsapp_contacts_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_conversations
    ADD CONSTRAINT wa_conversations_contact_id_whatsapp_contacts_id_fk FOREIGN KEY (contact_id) REFERENCES public.whatsapp_contacts(id);


--
-- Name: wa_conversations wa_conversations_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_conversations
    ADD CONSTRAINT wa_conversations_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE SET NULL;


--
-- Name: wa_conversations wa_conversations_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_conversations
    ADD CONSTRAINT wa_conversations_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE SET NULL;


--
-- Name: wa_internal_notes wa_internal_notes_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_internal_notes
    ADD CONSTRAINT wa_internal_notes_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.wa_conversations(id);


--
-- Name: wa_internal_notes wa_internal_notes_conversation_id_wa_conversations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_internal_notes
    ADD CONSTRAINT wa_internal_notes_conversation_id_wa_conversations_id_fk FOREIGN KEY (conversation_id) REFERENCES public.wa_conversations(id);


--
-- Name: wa_messages wa_messages_contact_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_messages
    ADD CONSTRAINT wa_messages_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES public.whatsapp_contacts(id);


--
-- Name: wa_messages wa_messages_contact_id_whatsapp_contacts_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_messages
    ADD CONSTRAINT wa_messages_contact_id_whatsapp_contacts_id_fk FOREIGN KEY (contact_id) REFERENCES public.whatsapp_contacts(id);


--
-- Name: wa_messages wa_messages_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_messages
    ADD CONSTRAINT wa_messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.wa_conversations(id);


--
-- Name: wa_messages wa_messages_conversation_id_wa_conversations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_messages
    ADD CONSTRAINT wa_messages_conversation_id_wa_conversations_id_fk FOREIGN KEY (conversation_id) REFERENCES public.wa_conversations(id);


--
-- Name: wa_messages wa_messages_quoted_message_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_messages
    ADD CONSTRAINT wa_messages_quoted_message_id_fkey FOREIGN KEY (quoted_message_id) REFERENCES public.wa_messages(id);


--
-- Name: wa_opt_in_out wa_opt_in_out_contact_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_opt_in_out
    ADD CONSTRAINT wa_opt_in_out_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES public.whatsapp_contacts(id);


--
-- Name: wa_opt_in_out wa_opt_in_out_contact_id_whatsapp_contacts_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_opt_in_out
    ADD CONSTRAINT wa_opt_in_out_contact_id_whatsapp_contacts_id_fk FOREIGN KEY (contact_id) REFERENCES public.whatsapp_contacts(id);


--
-- Name: wa_sla_tracking wa_sla_tracking_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_sla_tracking
    ADD CONSTRAINT wa_sla_tracking_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.wa_conversations(id);


--
-- Name: wa_sla_tracking wa_sla_tracking_conversation_id_wa_conversations_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_sla_tracking
    ADD CONSTRAINT wa_sla_tracking_conversation_id_wa_conversations_id_fk FOREIGN KEY (conversation_id) REFERENCES public.wa_conversations(id);


--
-- Name: wa_sla_tracking wa_sla_tracking_sla_config_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_sla_tracking
    ADD CONSTRAINT wa_sla_tracking_sla_config_id_fkey FOREIGN KEY (sla_config_id) REFERENCES public.wa_sla_config(id);


--
-- Name: wa_sla_tracking wa_sla_tracking_sla_config_id_wa_sla_config_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wa_sla_tracking
    ADD CONSTRAINT wa_sla_tracking_sla_config_id_wa_sla_config_id_fk FOREIGN KEY (sla_config_id) REFERENCES public.wa_sla_config(id);


--
-- Name: whatsapp_contacts whatsapp_contacts_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_contacts
    ADD CONSTRAINT whatsapp_contacts_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE SET NULL;


--
-- Name: whatsapp_contacts whatsapp_contacts_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_contacts
    ADD CONSTRAINT whatsapp_contacts_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE SET NULL;


--
-- Name: whatsapp_messages whatsapp_messages_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_messages
    ADD CONSTRAINT whatsapp_messages_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE SET NULL;


--
-- Name: wiki_categories wiki_categories_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wiki_categories
    ADD CONSTRAINT wiki_categories_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: wiki_categories wiki_categories_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wiki_categories
    ADD CONSTRAINT wiki_categories_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.wiki_categories(id) ON DELETE SET NULL;


--
-- Name: wiki_comments wiki_comments_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wiki_comments
    ADD CONSTRAINT wiki_comments_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: wiki_comments wiki_comments_page_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wiki_comments
    ADD CONSTRAINT wiki_comments_page_id_fkey FOREIGN KEY (page_id) REFERENCES public.wiki_pages(id) ON DELETE CASCADE;


--
-- Name: wiki_comments wiki_comments_parent_comment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wiki_comments
    ADD CONSTRAINT wiki_comments_parent_comment_id_fkey FOREIGN KEY (parent_comment_id) REFERENCES public.wiki_comments(id) ON DELETE CASCADE;


--
-- Name: wiki_page_versions wiki_page_versions_page_id_wiki_pages_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wiki_page_versions
    ADD CONSTRAINT wiki_page_versions_page_id_wiki_pages_id_fk FOREIGN KEY (page_id) REFERENCES public.wiki_pages(id);


--
-- Name: xp_transactions xp_transactions_patient_id_patients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xp_transactions
    ADD CONSTRAINT xp_transactions_patient_id_patients_id_fk FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: patient_home_exercises Patients can manage their own exercises; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Patients can manage their own exercises" ON public.patient_home_exercises USING ((patient_id = ( SELECT patients.id
   FROM public.patients
  WHERE (patients.user_id = current_setting('request.jwt.claim.sub'::text, true))
 LIMIT 1)));


--
-- Name: patient_home_exercises Professionals can view shared patient exercises; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Professionals can view shared patient exercises" ON public.patient_home_exercises FOR SELECT USING (((organization_id = ( SELECT profiles.organization_id
   FROM public.profiles
  WHERE (profiles.user_id = current_setting('request.jwt.claim.sub'::text, true))
 LIMIT 1)) AND (status = 'shared'::text)));


--
-- Name: achievements; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;

--
-- Name: achievements_log; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.achievements_log ENABLE ROW LEVEL SECURITY;

--
-- Name: activity_lab_clinic_profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.activity_lab_clinic_profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: activity_lab_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.activity_lab_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: agent_memories; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.agent_memories ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_config; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_config ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_config ai_config_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ai_config_read ON public.ai_config FOR SELECT USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM public.organization_members
  WHERE ((organization_members.user_id = (auth.jwt() ->> 'sub'::text)) AND (organization_members.active = true)))));


--
-- Name: ai_config ai_config_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ai_config_write ON public.ai_config USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM public.organization_members
  WHERE ((organization_members.user_id = (auth.jwt() ->> 'sub'::text)) AND (organization_members.active = true) AND (organization_members.role = ANY (ARRAY['owner'::text, 'admin'::text]))))));


--
-- Name: ai_models; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_models ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_models ai_models_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ai_models_read ON public.ai_models FOR SELECT USING (true);


--
-- Name: ai_peer_reviews; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_peer_reviews ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_usage; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_usage_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_usage_events ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_usage_events ai_usage_events_org_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ai_usage_events_org_insert ON public.ai_usage_events FOR INSERT WITH CHECK (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: ai_usage_events ai_usage_events_org_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ai_usage_events_org_select ON public.ai_usage_events FOR SELECT USING (((organization_id IS NOT NULL) AND ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: ai_usage_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_usage_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_usage_logs ai_usage_logs_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ai_usage_logs_insert ON public.ai_usage_logs FOR INSERT WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM public.organization_members
  WHERE ((organization_members.user_id = (auth.jwt() ->> 'sub'::text)) AND (organization_members.active = true)))));


--
-- Name: ai_usage_logs ai_usage_logs_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ai_usage_logs_read ON public.ai_usage_logs FOR SELECT USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM public.organization_members
  WHERE ((organization_members.user_id = (auth.jwt() ->> 'sub'::text)) AND (organization_members.active = true)))));


--
-- Name: ai_usage ai_usage_org_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ai_usage_org_insert ON public.ai_usage FOR INSERT WITH CHECK (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: ai_usage ai_usage_org_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ai_usage_org_select ON public.ai_usage FOR SELECT USING (((organization_id IS NOT NULL) AND ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: appointment_status_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.appointment_status_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: appointment_types; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.appointment_types ENABLE ROW LEVEL SECURITY;

--
-- Name: appointments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

--
-- Name: articles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;

--
-- Name: asset_annotations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.asset_annotations ENABLE ROW LEVEL SECURITY;

--
-- Name: atestado_templates; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.atestado_templates ENABLE ROW LEVEL SECURITY;

--
-- Name: audit_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: autocomplete_catalog; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.autocomplete_catalog ENABLE ROW LEVEL SECURITY;

--
-- Name: automation_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.automation_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: automations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.automations ENABLE ROW LEVEL SECURITY;

--
-- Name: automations automations_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY automations_org_isolation ON public.automations USING (((org_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: biomechanics_annotations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.biomechanics_annotations ENABLE ROW LEVEL SECURITY;

--
-- Name: biomechanics_assessments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.biomechanics_assessments ENABLE ROW LEVEL SECURITY;

--
-- Name: biomechanics_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.biomechanics_events ENABLE ROW LEVEL SECURITY;

--
-- Name: biomechanics_frames; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.biomechanics_frames ENABLE ROW LEVEL SECURITY;

--
-- Name: biomechanics_jobs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.biomechanics_jobs ENABLE ROW LEVEL SECURITY;

--
-- Name: biomechanics_media; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.biomechanics_media ENABLE ROW LEVEL SECURITY;

--
-- Name: biomechanics_metrics; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.biomechanics_metrics ENABLE ROW LEVEL SECURITY;

--
-- Name: biomechanics_protocols; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.biomechanics_protocols ENABLE ROW LEVEL SECURITY;

--
-- Name: biomechanics_review_actions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.biomechanics_review_actions ENABLE ROW LEVEL SECURITY;

--
-- Name: blocked_slots; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.blocked_slots ENABLE ROW LEVEL SECURITY;

--
-- Name: blocked_times; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.blocked_times ENABLE ROW LEVEL SECURITY;

--
-- Name: board_automations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.board_automations ENABLE ROW LEVEL SECURITY;

--
-- Name: board_checklist_templates; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.board_checklist_templates ENABLE ROW LEVEL SECURITY;

--
-- Name: board_columns; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.board_columns ENABLE ROW LEVEL SECURITY;

--
-- Name: board_labels; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.board_labels ENABLE ROW LEVEL SECURITY;

--
-- Name: boards; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.boards ENABLE ROW LEVEL SECURITY;

--
-- Name: business_hours; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.business_hours ENABLE ROW LEVEL SECURITY;

--
-- Name: business_metrics; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.business_metrics ENABLE ROW LEVEL SECURITY;

--
-- Name: cancellation_rules; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.cancellation_rules ENABLE ROW LEVEL SECURITY;

--
-- Name: card_patient_mappings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.card_patient_mappings ENABLE ROW LEVEL SECURITY;

--
-- Name: centros_custo; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.centros_custo ENABLE ROW LEVEL SECURITY;

--
-- Name: checklist_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.checklist_items ENABLE ROW LEVEL SECURITY;

--
-- Name: clinic_inventory; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.clinic_inventory ENABLE ROW LEVEL SECURITY;

--
-- Name: clinic_profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.clinic_profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: clinical_access_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.clinical_access_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: clinical_access_logs clinical_access_logs_insert_anyone; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY clinical_access_logs_insert_anyone ON public.clinical_access_logs FOR INSERT WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: clinical_access_logs clinical_access_logs_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY clinical_access_logs_org_isolation ON public.clinical_access_logs USING (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: clinical_alerts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.clinical_alerts ENABLE ROW LEVEL SECURITY;

--
-- Name: clinical_alerts clinical_alerts_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY clinical_alerts_org_isolation ON public.clinical_alerts USING ((patient_id IN ( SELECT patients.id
   FROM public.patients
  WHERE ((patients.organization_id)::text = current_setting('app.org_id'::text, true)))));


--
-- Name: clinical_benchmarks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.clinical_benchmarks ENABLE ROW LEVEL SECURITY;

--
-- Name: clinical_embeddings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.clinical_embeddings ENABLE ROW LEVEL SECURITY;

--
-- Name: clinical_extractions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.clinical_extractions ENABLE ROW LEVEL SECURITY;

--
-- Name: clinical_extractions clinical_extractions_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY clinical_extractions_org_isolation ON public.clinical_extractions USING (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: clinical_reasoning_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.clinical_reasoning_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: clinical_resource_suggestions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.clinical_resource_suggestions ENABLE ROW LEVEL SECURITY;

--
-- Name: clinical_scribe_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.clinical_scribe_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: commission_payouts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.commission_payouts ENABLE ROW LEVEL SECURITY;

--
-- Name: communication_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.communication_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: contact_activities; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.contact_activities ENABLE ROW LEVEL SECURITY;

--
-- Name: contact_scores; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.contact_scores ENABLE ROW LEVEL SECURITY;

--
-- Name: contacts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;

--
-- Name: contas_financeiras; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.contas_financeiras ENABLE ROW LEVEL SECURITY;

--
-- Name: content_calendar; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.content_calendar ENABLE ROW LEVEL SECURITY;

--
-- Name: contratados; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.contratados ENABLE ROW LEVEL SECURITY;

--
-- Name: contrato_templates; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.contrato_templates ENABLE ROW LEVEL SECURITY;

--
-- Name: convenio_reports; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.convenio_reports ENABLE ROW LEVEL SECURITY;

--
-- Name: convenios; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.convenios ENABLE ROW LEVEL SECURITY;

--
-- Name: cost_centers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.cost_centers ENABLE ROW LEVEL SECURITY;

--
-- Name: crm_automation_executions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.crm_automation_executions ENABLE ROW LEVEL SECURITY;

--
-- Name: crm_automation_rules; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.crm_automation_rules ENABLE ROW LEVEL SECURITY;

--
-- Name: crm_campanha_envios; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.crm_campanha_envios ENABLE ROW LEVEL SECURITY;

--
-- Name: crm_campanhas; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.crm_campanhas ENABLE ROW LEVEL SECURITY;

--
-- Name: crm_tarefas; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.crm_tarefas ENABLE ROW LEVEL SECURITY;

--
-- Name: daily_quests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.daily_quests ENABLE ROW LEVEL SECURITY;

--
-- Name: digital_twin_snapshots; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.digital_twin_snapshots ENABLE ROW LEVEL SECURITY;

--
-- Name: discharge_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.discharge_events ENABLE ROW LEVEL SECURITY;

--
-- Name: discharge_events discharge_events_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY discharge_events_org_isolation ON public.discharge_events USING (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: doctors; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;

--
-- Name: doctors doctors_org_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY doctors_org_policy ON public.doctors USING ((organization_id = (current_setting('app.organization_id'::text, true))::uuid));


--
-- Name: document_signatures; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.document_signatures ENABLE ROW LEVEL SECURITY;

--
-- Name: empresas_parceiras; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.empresas_parceiras ENABLE ROW LEVEL SECURITY;

--
-- Name: evaluation_form_fields; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.evaluation_form_fields ENABLE ROW LEVEL SECURITY;

--
-- Name: evaluation_forms; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.evaluation_forms ENABLE ROW LEVEL SECURITY;

--
-- Name: evaluation_templates; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.evaluation_templates ENABLE ROW LEVEL SECURITY;

--
-- Name: evento_contratados; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.evento_contratados ENABLE ROW LEVEL SECURITY;

--
-- Name: evento_templates; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.evento_templates ENABLE ROW LEVEL SECURITY;

--
-- Name: eventos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.eventos ENABLE ROW LEVEL SECURITY;

--
-- Name: evidence_collection_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.evidence_collection_items ENABLE ROW LEVEL SECURITY;

--
-- Name: evidence_collection_items evidence_collection_items_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY evidence_collection_items_org_isolation ON public.evidence_collection_items USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: evidence_collections; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.evidence_collections ENABLE ROW LEVEL SECURITY;

--
-- Name: evidence_collections evidence_collections_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY evidence_collections_org_isolation ON public.evidence_collections USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: evidence_comparison_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.evidence_comparison_items ENABLE ROW LEVEL SECURITY;

--
-- Name: evidence_comparison_items evidence_comparison_items_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY evidence_comparison_items_org_isolation ON public.evidence_comparison_items USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: evidence_comparisons; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.evidence_comparisons ENABLE ROW LEVEL SECURITY;

--
-- Name: evidence_comparisons evidence_comparisons_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY evidence_comparisons_org_isolation ON public.evidence_comparisons USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: evidence_links; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.evidence_links ENABLE ROW LEVEL SECURITY;

--
-- Name: evidence_links evidence_links_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY evidence_links_org_isolation ON public.evidence_links USING (((org_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: evidence_reviews; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.evidence_reviews ENABLE ROW LEVEL SECURITY;

--
-- Name: evidence_reviews evidence_reviews_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY evidence_reviews_org_isolation ON public.evidence_reviews USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: evolution_measurements; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.evolution_measurements ENABLE ROW LEVEL SECURITY;

--
-- Name: evolution_versions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.evolution_versions ENABLE ROW LEVEL SECURITY;

--
-- Name: exercise_plan_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exercise_plan_items ENABLE ROW LEVEL SECURITY;

--
-- Name: exercise_plans; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exercise_plans ENABLE ROW LEVEL SECURITY;

--
-- Name: exercise_protocols exercise_protocols_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY exercise_protocols_org_isolation ON public.exercise_protocols USING (((organization_id IS NULL) OR (organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid))) WITH CHECK (((organization_id IS NULL) OR (organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)));


--
-- Name: exercise_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exercise_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: exercise_template_categories; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exercise_template_categories ENABLE ROW LEVEL SECURITY;

--
-- Name: exercise_template_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exercise_template_items ENABLE ROW LEVEL SECURITY;

--
-- Name: exercise_templates; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exercise_templates ENABLE ROW LEVEL SECURITY;

--
-- Name: exercise_templates exercise_templates_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY exercise_templates_org_isolation ON public.exercise_templates USING (((organization_id IS NULL) OR (organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid))) WITH CHECK (((organization_id IS NULL) OR (organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)));


--
-- Name: exercise_videos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exercise_videos ENABLE ROW LEVEL SECURITY;

--
-- Name: exercises exercises_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY exercises_org_isolation ON public.exercises USING (((organization_id IS NULL) OR (organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid))) WITH CHECK (((organization_id IS NULL) OR (organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)));


--
-- Name: fcm_tokens; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fcm_tokens ENABLE ROW LEVEL SECURITY;

--
-- Name: feriados; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.feriados ENABLE ROW LEVEL SECURITY;

--
-- Name: financial_accounts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.financial_accounts ENABLE ROW LEVEL SECURITY;

--
-- Name: fisio_link_analytics; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fisio_link_analytics ENABLE ROW LEVEL SECURITY;

--
-- Name: fisio_links; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fisio_links ENABLE ROW LEVEL SECURITY;

--
-- Name: force_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.force_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: formas_pagamento; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.formas_pagamento ENABLE ROW LEVEL SECURITY;

--
-- Name: fornecedores; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fornecedores ENABLE ROW LEVEL SECURITY;

--
-- Name: gamification_notifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.gamification_notifications ENABLE ROW LEVEL SECURITY;

--
-- Name: gamification_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.gamification_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: goal_profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.goal_profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: google_drive_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.google_drive_items ENABLE ROW LEVEL SECURITY;

--
-- Name: google_integrations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.google_integrations ENABLE ROW LEVEL SECURITY;

--
-- Name: google_sync_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.google_sync_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: group_class_schedules; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.group_class_schedules ENABLE ROW LEVEL SECURITY;

--
-- Name: group_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.group_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: group_waitlist; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.group_waitlist ENABLE ROW LEVEL SECURITY;

--
-- Name: health_insurances; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.health_insurances ENABLE ROW LEVEL SECURITY;

--
-- Name: identity_history; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.identity_history ENABLE ROW LEVEL SECURITY;

--
-- Name: inventory_movements; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;

--
-- Name: activity_lab_clinic_profiles isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.activity_lab_clinic_profiles TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: activity_lab_sessions isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.activity_lab_sessions TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: atestado_templates isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.atestado_templates TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: audit_logs isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.audit_logs TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: automation_logs isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.automation_logs TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: business_metrics isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.business_metrics TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: checklist_items isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.checklist_items TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: clinic_inventory isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.clinic_inventory TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: clinic_profiles isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.clinic_profiles TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: commission_payouts isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.commission_payouts TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: communication_logs isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.communication_logs TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: content_calendar isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.content_calendar TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: contrato_templates isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.contrato_templates TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: convenio_reports isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.convenio_reports TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: cost_centers isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.cost_centers TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: crm_campanhas isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.crm_campanhas TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: crm_tarefas isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.crm_tarefas TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: daily_quests isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.daily_quests TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: evaluation_forms isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.evaluation_forms TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: evento_contratados isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.evento_contratados TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: evento_templates isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.evento_templates TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: financial_accounts isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.financial_accounts TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: force_sessions isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.force_sessions TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: google_drive_items isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.google_drive_items TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: google_integrations isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.google_integrations TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: health_insurances isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.health_insurances TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: identity_history isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.identity_history TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: inventory_movements isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.inventory_movements TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: knowledge_annotations isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.knowledge_annotations TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: knowledge_articles isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.knowledge_articles TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: knowledge_audit isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.knowledge_audit TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: knowledge_curation isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.knowledge_curation TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: knowledge_notes isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.knowledge_notes TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: lgpd_consents isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.lgpd_consents TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: marketing_birthday_configs isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.marketing_birthday_configs TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: marketing_consents isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.marketing_consents TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: marketing_exports isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.marketing_exports TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: marketing_recall_campaigns isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.marketing_recall_campaigns TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: marketing_review_configs isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.marketing_review_configs TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: medical_attachments isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.medical_attachments TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: medical_report_templates isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.medical_report_templates TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: medical_reports isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.medical_reports TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: medical_request_files isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.medical_request_files TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: mfa_enrollments isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.mfa_enrollments TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: mfa_settings isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.mfa_settings TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: ml_training_data isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.ml_training_data TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: organization_members isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.organization_members TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: partner_companies isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.partner_companies TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: pathology_required_measurements isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.pathology_required_measurements TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: patient_adherence_predictions isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.patient_adherence_predictions TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: patient_documents isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.patient_documents TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: patient_evaluation_responses isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.patient_evaluation_responses TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: patient_exam_files isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.patient_exam_files TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: patient_exams isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.patient_exams TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: patient_goal_tracking isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.patient_goal_tracking TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: patient_lifecycle_events isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.patient_lifecycle_events TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: patient_medical_returns isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.patient_medical_returns TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: patient_outcome_measures isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.patient_outcome_measures TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: patient_predictions isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.patient_predictions TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: patient_self_assessments isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.patient_self_assessments TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: patient_surgeries isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.patient_surgeries TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: payment_methods isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.payment_methods TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: payments isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.payments TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: physical_examinations isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.physical_examinations TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: referral_codes isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.referral_codes TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: referral_redemptions isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.referral_redemptions TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: revenue_forecasts isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.revenue_forecasts TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: satisfaction_surveys isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.satisfaction_surveys TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: security_events isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.security_events TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: staff_performance_metrics isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.staff_performance_metrics TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: suppliers isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.suppliers TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: therapist_commissions isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.therapist_commissions TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: time_entries isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.time_entries TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: treatment_plans isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.treatment_plans TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: treatment_sessions isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.treatment_sessions TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: user_invitations isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.user_invitations TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: wearable_data isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.wearable_data TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: whatsapp_exercise_queue isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.whatsapp_exercise_queue TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: whatsapp_messages isolation_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY isolation_policy ON public.whatsapp_messages TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: knowledge_annotations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.knowledge_annotations ENABLE ROW LEVEL SECURITY;

--
-- Name: knowledge_articles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.knowledge_articles ENABLE ROW LEVEL SECURITY;

--
-- Name: knowledge_assignments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.knowledge_assignments ENABLE ROW LEVEL SECURITY;

--
-- Name: knowledge_assignments knowledge_assignments_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY knowledge_assignments_org_isolation ON public.knowledge_assignments USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: knowledge_audit; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.knowledge_audit ENABLE ROW LEVEL SECURITY;

--
-- Name: knowledge_audit_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.knowledge_audit_events ENABLE ROW LEVEL SECURITY;

--
-- Name: knowledge_audit_events knowledge_audit_events_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY knowledge_audit_events_org_isolation ON public.knowledge_audit_events USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: knowledge_capability_grants; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.knowledge_capability_grants ENABLE ROW LEVEL SECURITY;

--
-- Name: knowledge_capability_grants knowledge_capability_grants_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY knowledge_capability_grants_org_isolation ON public.knowledge_capability_grants USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: knowledge_curation; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.knowledge_curation ENABLE ROW LEVEL SECURITY;

--
-- Name: knowledge_idempotency_keys; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.knowledge_idempotency_keys ENABLE ROW LEVEL SECURITY;

--
-- Name: knowledge_idempotency_keys knowledge_idempotency_keys_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY knowledge_idempotency_keys_org_isolation ON public.knowledge_idempotency_keys USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: knowledge_item_versions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.knowledge_item_versions ENABLE ROW LEVEL SECURITY;

--
-- Name: knowledge_item_versions knowledge_item_versions_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY knowledge_item_versions_org_isolation ON public.knowledge_item_versions USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: knowledge_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.knowledge_items ENABLE ROW LEVEL SECURITY;

--
-- Name: knowledge_items knowledge_items_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY knowledge_items_org_isolation ON public.knowledge_items USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: knowledge_notes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.knowledge_notes ENABLE ROW LEVEL SECURITY;

--
-- Name: knowledge_reviews; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.knowledge_reviews ENABLE ROW LEVEL SECURITY;

--
-- Name: knowledge_reviews knowledge_reviews_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY knowledge_reviews_org_isolation ON public.knowledge_reviews USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: knowledge_source_map; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.knowledge_source_map ENABLE ROW LEVEL SECURITY;

--
-- Name: knowledge_source_map knowledge_source_map_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY knowledge_source_map_org_isolation ON public.knowledge_source_map USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: knowledge_sources; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.knowledge_sources ENABLE ROW LEVEL SECURITY;

--
-- Name: knowledge_sources knowledge_sources_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY knowledge_sources_org_isolation ON public.knowledge_sources USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: lead_historico; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.lead_historico ENABLE ROW LEVEL SECURITY;

--
-- Name: leads; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

--
-- Name: lgpd_consents; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.lgpd_consents ENABLE ROW LEVEL SECURITY;

--
-- Name: lgpd_deletion_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.lgpd_deletion_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: lgpd_deletion_requests lgpd_deletion_requests_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY lgpd_deletion_requests_org_isolation ON public.lgpd_deletion_requests USING (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: lgpd_export_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.lgpd_export_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: lgpd_export_requests lgpd_export_requests_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY lgpd_export_requests_org_isolation ON public.lgpd_export_requests USING (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: marketing_birthday_configs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.marketing_birthday_configs ENABLE ROW LEVEL SECURITY;

--
-- Name: marketing_consents; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.marketing_consents ENABLE ROW LEVEL SECURITY;

--
-- Name: marketing_exports; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.marketing_exports ENABLE ROW LEVEL SECURITY;

--
-- Name: marketing_recall_campaigns; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.marketing_recall_campaigns ENABLE ROW LEVEL SECURITY;

--
-- Name: marketing_review_configs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.marketing_review_configs ENABLE ROW LEVEL SECURITY;

--
-- Name: medical_attachments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.medical_attachments ENABLE ROW LEVEL SECURITY;

--
-- Name: medical_records; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.medical_records ENABLE ROW LEVEL SECURITY;

--
-- Name: medical_report_templates; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.medical_report_templates ENABLE ROW LEVEL SECURITY;

--
-- Name: medical_reports; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.medical_reports ENABLE ROW LEVEL SECURITY;

--
-- Name: medical_request_files; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.medical_request_files ENABLE ROW LEVEL SECURITY;

--
-- Name: medical_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.medical_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: mfa_enrollments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.mfa_enrollments ENABLE ROW LEVEL SECURITY;

--
-- Name: mfa_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.mfa_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: ml_training_data; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ml_training_data ENABLE ROW LEVEL SECURITY;

--
-- Name: nfse; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.nfse ENABLE ROW LEVEL SECURITY;

--
-- Name: nfse_config; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.nfse_config ENABLE ROW LEVEL SECURITY;

--
-- Name: nfse_records; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.nfse_records ENABLE ROW LEVEL SECURITY;

--
-- Name: note_attachments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.note_attachments ENABLE ROW LEVEL SECURITY;

--
-- Name: note_audit_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.note_audit_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: note_comments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.note_comments ENABLE ROW LEVEL SECURITY;

--
-- Name: note_favorites; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.note_favorites ENABLE ROW LEVEL SECURITY;

--
-- Name: note_mentions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.note_mentions ENABLE ROW LEVEL SECURITY;

--
-- Name: note_permissions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.note_permissions ENABLE ROW LEVEL SECURITY;

--
-- Name: note_portal_publications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.note_portal_publications ENABLE ROW LEVEL SECURITY;

--
-- Name: note_relations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.note_relations ENABLE ROW LEVEL SECURITY;

--
-- Name: note_revisions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.note_revisions ENABLE ROW LEVEL SECURITY;

--
-- Name: note_tasks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.note_tasks ENABLE ROW LEVEL SECURITY;

--
-- Name: notes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;

--
-- Name: notification_preferences; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

--
-- Name: notifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

--
-- Name: nps_surveys; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.nps_surveys ENABLE ROW LEVEL SECURITY;

--
-- Name: achievements org_isolation_achievements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_achievements ON public.achievements USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: achievements_log org_isolation_achievements_log; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_achievements_log ON public.achievements_log USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: ai_peer_reviews org_isolation_ai_peer_reviews; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_ai_peer_reviews ON public.ai_peer_reviews USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: announcement_reads org_isolation_announcement_reads; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_announcement_reads ON public.announcement_reads USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: announcements org_isolation_announcements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_announcements ON public.announcements USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: appointment_types org_isolation_appointment_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_appointment_types ON public.appointment_types USING ((organization_id = current_setting('app.org_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.org_id'::text, true)));


--
-- Name: articles org_isolation_articles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_articles ON public.articles USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: biomechanics_assessments org_isolation_biomechanics_assessments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_biomechanics_assessments ON public.biomechanics_assessments USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: biomechanics_metrics org_isolation_biomechanics_metrics; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_biomechanics_metrics ON public.biomechanics_metrics USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: blocked_slots org_isolation_blocked_slots; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_blocked_slots ON public.blocked_slots USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: board_automations org_isolation_board_automations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_board_automations ON public.board_automations USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: board_labels org_isolation_board_labels; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_board_labels ON public.board_labels USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: boards org_isolation_boards; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_boards ON public.boards USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: business_hours org_isolation_business_hours; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_business_hours ON public.business_hours USING ((organization_id = current_setting('app.org_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.org_id'::text, true)));


--
-- Name: cancellation_rules org_isolation_cancellation_rules; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_cancellation_rules ON public.cancellation_rules USING ((organization_id = current_setting('app.org_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.org_id'::text, true)));


--
-- Name: card_patient_mappings org_isolation_card_patient_mappings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_card_patient_mappings ON public.card_patient_mappings USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: centros_custo org_isolation_centros_custo; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_centros_custo ON public.centros_custo USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: clinical_embeddings org_isolation_clinical_embeddings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_clinical_embeddings ON public.clinical_embeddings USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: clinical_reasoning_logs org_isolation_clinical_reasoning_logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_clinical_reasoning_logs ON public.clinical_reasoning_logs USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: clinical_scribe_logs org_isolation_clinical_scribe_logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_clinical_scribe_logs ON public.clinical_scribe_logs USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: clinical_test_templates org_isolation_clinical_test_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_clinical_test_templates ON public.clinical_test_templates USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: conduct_library org_isolation_conduct_library; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_conduct_library ON public.conduct_library USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: contact_activities org_isolation_contact_activities; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_contact_activities ON public.contact_activities USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: contact_scores org_isolation_contact_scores; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_contact_scores ON public.contact_scores USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: contacts org_isolation_contacts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_contacts ON public.contacts USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: contas_financeiras org_isolation_contas_financeiras; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_contas_financeiras ON public.contas_financeiras USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: contratados org_isolation_contratados; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_contratados ON public.contratados USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: convenios org_isolation_convenios; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_convenios ON public.convenios USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: crm_automation_executions org_isolation_crm_automation_executions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_crm_automation_executions ON public.crm_automation_executions USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: crm_automation_rules org_isolation_crm_automation_rules; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_crm_automation_rules ON public.crm_automation_rules USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: digital_twin_snapshots org_isolation_digital_twin_snapshots; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_digital_twin_snapshots ON public.digital_twin_snapshots USING ((current_setting('app.org_id'::text, true) IS NOT NULL)) WITH CHECK ((current_setting('app.org_id'::text, true) IS NOT NULL));


--
-- Name: empresas_parceiras org_isolation_empresas_parceiras; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_empresas_parceiras ON public.empresas_parceiras USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: eventos org_isolation_eventos; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_eventos ON public.eventos USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: evolution_measurements org_isolation_evolution_measurements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_evolution_measurements ON public.evolution_measurements USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: evolution_templates org_isolation_evolution_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_evolution_templates ON public.evolution_templates USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: exercise_categories org_isolation_exercise_categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_exercise_categories ON public.exercise_categories USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: exercise_favorites org_isolation_exercise_favorites; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_exercise_favorites ON public.exercise_favorites USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: exercise_media_attachments org_isolation_exercise_media_attachments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_exercise_media_attachments ON public.exercise_media_attachments USING ((current_setting('app.org_id'::text, true) IS NOT NULL)) WITH CHECK ((current_setting('app.org_id'::text, true) IS NOT NULL));


--
-- Name: exercise_prescriptions org_isolation_exercise_prescriptions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_exercise_prescriptions ON public.exercise_prescriptions USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: exercise_template_categories org_isolation_exercise_template_categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_exercise_template_categories ON public.exercise_template_categories USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: exercise_template_items org_isolation_exercise_template_items; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_exercise_template_items ON public.exercise_template_items USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: exercise_videos org_isolation_exercise_videos; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_exercise_videos ON public.exercise_videos USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: feriados org_isolation_feriados; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_feriados ON public.feriados USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: fisio_link_analytics org_isolation_fisio_link_analytics; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_fisio_link_analytics ON public.fisio_link_analytics USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: fisio_links org_isolation_fisio_links; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_fisio_links ON public.fisio_links USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: formas_pagamento org_isolation_formas_pagamento; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_formas_pagamento ON public.formas_pagamento USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: fornecedores org_isolation_fornecedores; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_fornecedores ON public.fornecedores USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: generated_reports org_isolation_generated_reports; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_generated_reports ON public.generated_reports USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: goal_profiles org_isolation_goal_profiles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_goal_profiles ON public.goal_profiles USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: goals org_isolation_goals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_goals ON public.goals USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: group_checkins org_isolation_group_checkins; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_group_checkins ON public.group_checkins USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: group_class_schedules org_isolation_group_class_schedules; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_group_class_schedules ON public.group_class_schedules USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: group_classes org_isolation_group_classes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_group_classes ON public.group_classes USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: group_enrollments org_isolation_group_enrollments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_group_enrollments ON public.group_enrollments USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: group_sessions org_isolation_group_sessions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_group_sessions ON public.group_sessions USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: group_waitlist org_isolation_group_waitlist; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_group_waitlist ON public.group_waitlist USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: jules_learnings org_isolation_jules_learnings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_jules_learnings ON public.jules_learnings USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: jules_pr_reviews org_isolation_jules_pr_reviews; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_jules_pr_reviews ON public.jules_pr_reviews USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: lead_historico org_isolation_lead_historico; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_lead_historico ON public.lead_historico USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: leads org_isolation_leads; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_leads ON public.leads USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: media_gallery org_isolation_media_gallery; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_media_gallery ON public.media_gallery USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: medical_records org_isolation_medical_records; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_medical_records ON public.medical_records USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: medical_requests org_isolation_medical_requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_medical_requests ON public.medical_requests TO app_runtime USING ((organization_id = (current_setting('app.org_id'::text, true))::uuid));


--
-- Name: messages org_isolation_messages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_messages ON public.messages USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: nfse org_isolation_nfse; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_nfse ON public.nfse USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: nfse_config org_isolation_nfse_config; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_nfse_config ON public.nfse_config USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: nfse_records org_isolation_nfse_records; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_nfse_records ON public.nfse_records USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: notifications org_isolation_notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_notifications ON public.notifications USING ((organization_id = current_setting('app.org_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.org_id'::text, true)));


--
-- Name: nps_surveys org_isolation_nps_surveys; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_nps_surveys ON public.nps_surveys USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: organizations org_isolation_organizations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_organizations ON public.organizations USING ((current_setting('app.org_id'::text, true) IS NOT NULL)) WITH CHECK ((current_setting('app.org_id'::text, true) IS NOT NULL));


--
-- Name: package_usage org_isolation_package_usage; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_package_usage ON public.package_usage USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: pagamentos org_isolation_pagamentos; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_pagamentos ON public.pagamentos USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: pain_map_points org_isolation_pain_map_points; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_pain_map_points ON public.pain_map_points USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: pain_maps org_isolation_pain_maps; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_pain_maps ON public.pain_maps USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: participantes org_isolation_participantes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_participantes ON public.participantes USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: pathologies org_isolation_pathologies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_pathologies ON public.pathologies USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: patient_achievements org_isolation_patient_achievements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_patient_achievements ON public.patient_achievements USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: patient_exercise_logs org_isolation_patient_exercise_logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_patient_exercise_logs ON public.patient_exercise_logs USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: patient_gamification org_isolation_patient_gamification; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_patient_gamification ON public.patient_gamification USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: patient_goals org_isolation_patient_goals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_patient_goals ON public.patient_goals USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: patient_insights org_isolation_patient_insights; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_patient_insights ON public.patient_insights USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: patient_longitudinal_summary org_isolation_patient_longitudinal_summary; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_patient_longitudinal_summary ON public.patient_longitudinal_summary USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: patient_objective_assignments org_isolation_patient_objective_assignments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_patient_objective_assignments ON public.patient_objective_assignments USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: patient_objectives org_isolation_patient_objectives; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_patient_objectives ON public.patient_objectives USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: patient_packages org_isolation_patient_packages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_patient_packages ON public.patient_packages USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: patient_photos org_isolation_patient_photos; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_patient_photos ON public.patient_photos TO app_runtime USING ((organization_id = (current_setting('app.org_id'::text, true))::uuid));


--
-- Name: patient_portal_users org_isolation_patient_portal_users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_patient_portal_users ON public.patient_portal_users USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: patient_session_metrics org_isolation_patient_session_metrics; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_patient_session_metrics ON public.patient_session_metrics USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: patient_videos org_isolation_patient_videos; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_patient_videos ON public.patient_videos TO app_runtime USING ((organization_id = (current_setting('app.org_id'::text, true))::uuid));


--
-- Name: patients org_isolation_patients; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_patients ON public.patients USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: pre_registration_tokens org_isolation_pre_registration_tokens; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_pre_registration_tokens ON public.pre_registration_tokens USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: pre_registrations org_isolation_pre_registrations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_pre_registrations ON public.pre_registrations USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: precadastro_tokens org_isolation_precadastro_tokens; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_precadastro_tokens ON public.precadastro_tokens USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: precadastros org_isolation_precadastros; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_precadastros ON public.precadastros USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: prescribed_exercises org_isolation_prescribed_exercises; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_prescribed_exercises ON public.prescribed_exercises USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: profiles org_isolation_profiles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_profiles ON public.profiles USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: projects org_isolation_projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_projects ON public.projects USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: protocol_exercises org_isolation_protocol_exercises; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_protocol_exercises ON public.protocol_exercises USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: public_booking_requests org_isolation_public_booking_requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_public_booking_requests ON public.public_booking_requests USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: push_subscriptions org_isolation_push_subscriptions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_push_subscriptions ON public.push_subscriptions USING ((organization_id = current_setting('app.org_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.org_id'::text, true)));


--
-- Name: rate_limits org_isolation_rate_limits; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_rate_limits ON public.rate_limits USING ((current_setting('app.org_id'::text, true) IS NOT NULL)) WITH CHECK ((current_setting('app.org_id'::text, true) IS NOT NULL));


--
-- Name: recibos org_isolation_recibos; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_recibos ON public.recibos USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: rooms org_isolation_rooms; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_rooms ON public.rooms USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: salas org_isolation_salas; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_salas ON public.salas USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: schedule_booking_window org_isolation_schedule_booking_window; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_schedule_booking_window ON public.schedule_booking_window USING ((organization_id = current_setting('app.org_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.org_id'::text, true)));


--
-- Name: schedule_capacity org_isolation_schedule_capacity; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_schedule_capacity ON public.schedule_capacity USING ((organization_id = current_setting('app.org_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.org_id'::text, true)));


--
-- Name: schedule_no_show_policy org_isolation_schedule_no_show_policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_schedule_no_show_policy ON public.schedule_no_show_policy USING ((organization_id = current_setting('app.org_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.org_id'::text, true)));


--
-- Name: schedule_slot_config org_isolation_schedule_slot_config; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_schedule_slot_config ON public.schedule_slot_config USING ((organization_id = current_setting('app.org_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.org_id'::text, true)));


--
-- Name: scheduling_notification_settings org_isolation_scheduling_notification_settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_scheduling_notification_settings ON public.scheduling_notification_settings USING ((organization_id = current_setting('app.org_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.org_id'::text, true)));


--
-- Name: security_events org_isolation_security_events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_security_events ON public.security_events USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: servicos org_isolation_servicos; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_servicos ON public.servicos USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: session_attachments org_isolation_session_attachments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_session_attachments ON public.session_attachments USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: session_package_templates org_isolation_session_package_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_session_package_templates ON public.session_package_templates USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: session_packages org_isolation_session_packages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_session_packages ON public.session_packages USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: session_templates org_isolation_session_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_session_templates ON public.session_templates USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: sessions org_isolation_sessions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_sessions ON public.sessions USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: staff_blocks org_isolation_staff_blocks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_staff_blocks ON public.staff_blocks USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: staff_performance_metrics org_isolation_staff_performance_metrics; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_staff_performance_metrics ON public.staff_performance_metrics USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: staff_schedules org_isolation_staff_schedules; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_staff_schedules ON public.staff_schedules USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: standardized_test_results org_isolation_standardized_test_results; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_standardized_test_results ON public.standardized_test_results USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: surgeries org_isolation_surgeries; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_surgeries ON public.surgeries USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: tarefa_comments org_isolation_tarefa_comments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_tarefa_comments ON public.tarefa_comments USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: tarefa_templates org_isolation_tarefa_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_tarefa_templates ON public.tarefa_templates USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: tarefas org_isolation_tarefas; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_tarefas ON public.tarefas USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: task_acknowledgments org_isolation_task_acknowledgments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_task_acknowledgments ON public.task_acknowledgments USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: task_assignments org_isolation_task_assignments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_task_assignments ON public.task_assignments USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: task_audit_logs org_isolation_task_audit_logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_task_audit_logs ON public.task_audit_logs USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: task_boards org_isolation_task_boards; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_task_boards ON public.task_boards USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: task_columns org_isolation_task_columns; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_task_columns ON public.task_columns USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: task_visibility org_isolation_task_visibility; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_task_visibility ON public.task_visibility USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: tasks org_isolation_tasks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_tasks ON public.tasks USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: telemedicine_rooms org_isolation_telemedicine_rooms; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_telemedicine_rooms ON public.telemedicine_rooms USING ((organization_id = current_setting('app.org_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.org_id'::text, true)));


--
-- Name: therapist_commissions org_isolation_therapist_commissions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_therapist_commissions ON public.therapist_commissions USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: time_entries org_isolation_time_entries; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_time_entries ON public.time_entries USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: transacoes org_isolation_transacoes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_transacoes ON public.transacoes USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: treatment_plans org_isolation_treatment_plans; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_treatment_plans ON public.treatment_plans USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: treatment_sessions org_isolation_treatment_sessions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_treatment_sessions ON public.treatment_sessions USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: user_invitations org_isolation_user_invitations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_user_invitations ON public.user_invitations USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: user_vouchers org_isolation_user_vouchers; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_user_vouchers ON public.user_vouchers USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: voucher_checkout_sessions org_isolation_voucher_checkout_sessions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_voucher_checkout_sessions ON public.voucher_checkout_sessions USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: vouchers org_isolation_vouchers; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_vouchers ON public.vouchers USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: wa_assignments org_isolation_wa_assignments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_wa_assignments ON public.wa_assignments USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: wa_automation_rules org_isolation_wa_automation_rules; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_wa_automation_rules ON public.wa_automation_rules USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: wa_conversation_tags org_isolation_wa_conversation_tags; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_wa_conversation_tags ON public.wa_conversation_tags USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: wa_conversations org_isolation_wa_conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_wa_conversations ON public.wa_conversations USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: wa_internal_notes org_isolation_wa_internal_notes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_wa_internal_notes ON public.wa_internal_notes USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: wa_messages org_isolation_wa_messages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_wa_messages ON public.wa_messages USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: wa_opt_in_out org_isolation_wa_opt_in_out; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_wa_opt_in_out ON public.wa_opt_in_out USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: wa_quick_replies org_isolation_wa_quick_replies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_wa_quick_replies ON public.wa_quick_replies USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: wa_raw_events org_isolation_wa_raw_events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_wa_raw_events ON public.wa_raw_events USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: wa_sla_config org_isolation_wa_sla_config; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_wa_sla_config ON public.wa_sla_config USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: wa_sla_tracking org_isolation_wa_sla_tracking; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_wa_sla_tracking ON public.wa_sla_tracking USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: wa_tags org_isolation_wa_tags; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_wa_tags ON public.wa_tags USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: wearable_data org_isolation_wearable_data; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_wearable_data ON public.wearable_data USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: wearable_oauth_tokens org_isolation_wearable_oauth_tokens; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_wearable_oauth_tokens ON public.wearable_oauth_tokens USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: whatsapp_contacts org_isolation_whatsapp_contacts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_whatsapp_contacts ON public.whatsapp_contacts USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: whatsapp_exercise_queue org_isolation_whatsapp_exercise_queue; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_whatsapp_exercise_queue ON public.whatsapp_exercise_queue USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: whatsapp_messages org_isolation_whatsapp_messages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_whatsapp_messages ON public.whatsapp_messages USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: wiki_categories org_isolation_wiki_categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_wiki_categories ON public.wiki_categories USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: wiki_comments org_isolation_wiki_comments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_wiki_comments ON public.wiki_comments USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: wiki_dictionary org_isolation_wiki_dictionary; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_wiki_dictionary ON public.wiki_dictionary USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: wiki_page_versions org_isolation_wiki_page_versions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_wiki_page_versions ON public.wiki_page_versions USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: wiki_pages org_isolation_wiki_pages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_wiki_pages ON public.wiki_pages USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: xp_transactions org_isolation_xp_transactions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_isolation_xp_transactions ON public.xp_transactions USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: board_checklist_templates org_writes_board_checklist_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_writes_board_checklist_templates ON public.board_checklist_templates USING (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true)))) WITH CHECK (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: clinical_test_templates org_writes_clinical_test_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_writes_clinical_test_templates ON public.clinical_test_templates USING (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true)))) WITH CHECK (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: conduct_library org_writes_conduct_library; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_writes_conduct_library ON public.conduct_library USING (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true)))) WITH CHECK (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: evaluation_templates org_writes_evaluation_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_writes_evaluation_templates ON public.evaluation_templates USING (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true)))) WITH CHECK (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: evolution_templates org_writes_evolution_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_writes_evolution_templates ON public.evolution_templates USING (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true)))) WITH CHECK (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: exercise_categories org_writes_exercise_categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_writes_exercise_categories ON public.exercise_categories USING (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true)))) WITH CHECK (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: exercise_protocols org_writes_exercise_protocols; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_writes_exercise_protocols ON public.exercise_protocols USING (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true)))) WITH CHECK (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: exercise_template_categories org_writes_exercise_template_categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_writes_exercise_template_categories ON public.exercise_template_categories USING (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true)))) WITH CHECK (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: exercise_template_items org_writes_exercise_template_items; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_writes_exercise_template_items ON public.exercise_template_items USING (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true)))) WITH CHECK (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: exercise_templates org_writes_exercise_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_writes_exercise_templates ON public.exercise_templates USING (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true)))) WITH CHECK (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: exercises org_writes_exercises; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_writes_exercises ON public.exercises USING (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true)))) WITH CHECK (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: pathologies org_writes_pathologies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_writes_pathologies ON public.pathologies USING (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true)))) WITH CHECK (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: session_package_templates org_writes_session_package_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_writes_session_package_templates ON public.session_package_templates USING (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true)))) WITH CHECK (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: session_templates org_writes_session_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_writes_session_templates ON public.session_templates USING (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true)))) WITH CHECK (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: wiki_dictionary org_writes_wiki_dictionary; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_writes_wiki_dictionary ON public.wiki_dictionary USING (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true)))) WITH CHECK (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: wiki_page_versions org_writes_wiki_page_versions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_writes_wiki_page_versions ON public.wiki_page_versions USING (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true)))) WITH CHECK (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: wiki_pages org_writes_wiki_pages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY org_writes_wiki_pages ON public.wiki_pages USING (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true)))) WITH CHECK (((organization_id IS NULL) OR ((organization_id)::text = current_setting('app.org_id'::text, true))));


--
-- Name: organization_evidence; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.organization_evidence ENABLE ROW LEVEL SECURITY;

--
-- Name: organization_evidence organization_evidence_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY organization_evidence_org_isolation ON public.organization_evidence USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: organization_members; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;

--
-- Name: package_session_log; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.package_session_log ENABLE ROW LEVEL SECURITY;

--
-- Name: package_usage; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.package_usage ENABLE ROW LEVEL SECURITY;

--
-- Name: pagamentos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pagamentos ENABLE ROW LEVEL SECURITY;

--
-- Name: participantes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.participantes ENABLE ROW LEVEL SECURITY;

--
-- Name: partner_companies; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.partner_companies ENABLE ROW LEVEL SECURITY;

--
-- Name: pathology_required_measurements; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pathology_required_measurements ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_achievements; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_achievements ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_adherence_predictions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_adherence_predictions ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_challenges; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_challenges ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_documents; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_documents ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_evaluation_responses; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_evaluation_responses ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_exam_files; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_exam_files ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_exams; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_exams ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_exercise_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_exercise_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_gamification; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_gamification ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_goal_tracking; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_goal_tracking ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_home_exercises; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_home_exercises ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_insights; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_insights ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_lifecycle_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_lifecycle_events ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_longitudinal_summary; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_longitudinal_summary ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_medical_returns; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_medical_returns ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_outcome_measures; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_outcome_measures ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_packages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_packages ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_pathologies; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_pathologies ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_photos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_photos ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_portal_users; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_portal_users ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_predictions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_predictions ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_protocols; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_protocols ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_self_assessments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_self_assessments ENABLE ROW LEVEL SECURITY;

--
-- Name: exercise_prescriptions patient_self_read_exercise_prescriptions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY patient_self_read_exercise_prescriptions ON public.exercise_prescriptions FOR SELECT USING ((patient_id IN ( SELECT patients.id
   FROM public.patients
  WHERE (patients.user_id = current_setting('request.jwt.claim.sub'::text, true)))));


--
-- Name: package_usage patient_self_read_package_usage; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY patient_self_read_package_usage ON public.package_usage FOR SELECT USING ((patient_id IN ( SELECT patients.id
   FROM public.patients
  WHERE (patients.user_id = current_setting('request.jwt.claim.sub'::text, true)))));


--
-- Name: pain_maps patient_self_read_pain_maps; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY patient_self_read_pain_maps ON public.pain_maps FOR SELECT USING ((patient_id IN ( SELECT patients.id
   FROM public.patients
  WHERE (patients.user_id = current_setting('request.jwt.claim.sub'::text, true)))));


--
-- Name: patient_achievements patient_self_read_patient_achievements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY patient_self_read_patient_achievements ON public.patient_achievements FOR SELECT USING ((patient_id IN ( SELECT patients.id
   FROM public.patients
  WHERE (patients.user_id = current_setting('request.jwt.claim.sub'::text, true)))));


--
-- Name: patient_exercise_logs patient_self_read_patient_exercise_logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY patient_self_read_patient_exercise_logs ON public.patient_exercise_logs FOR SELECT USING ((patient_id IN ( SELECT patients.id
   FROM public.patients
  WHERE (patients.user_id = current_setting('request.jwt.claim.sub'::text, true)))));


--
-- Name: patient_gamification patient_self_read_patient_gamification; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY patient_self_read_patient_gamification ON public.patient_gamification FOR SELECT USING ((patient_id IN ( SELECT patients.id
   FROM public.patients
  WHERE (patients.user_id = current_setting('request.jwt.claim.sub'::text, true)))));


--
-- Name: patient_goals patient_self_read_patient_goals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY patient_self_read_patient_goals ON public.patient_goals FOR SELECT USING ((patient_id IN ( SELECT patients.id
   FROM public.patients
  WHERE (patients.user_id = current_setting('request.jwt.claim.sub'::text, true)))));


--
-- Name: patient_longitudinal_summary patient_self_read_patient_longitudinal_summary; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY patient_self_read_patient_longitudinal_summary ON public.patient_longitudinal_summary FOR SELECT USING ((patient_id IN ( SELECT patients.id
   FROM public.patients
  WHERE (patients.user_id = current_setting('request.jwt.claim.sub'::text, true)))));


--
-- Name: patient_objective_assignments patient_self_read_patient_objective_assignments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY patient_self_read_patient_objective_assignments ON public.patient_objective_assignments FOR SELECT USING ((patient_id IN ( SELECT patients.id
   FROM public.patients
  WHERE (patients.user_id = current_setting('request.jwt.claim.sub'::text, true)))));


--
-- Name: patient_packages patient_self_read_patient_packages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY patient_self_read_patient_packages ON public.patient_packages FOR SELECT USING ((patient_id IN ( SELECT patients.id
   FROM public.patients
  WHERE (patients.user_id = current_setting('request.jwt.claim.sub'::text, true)))));


--
-- Name: patient_portal_users patient_self_read_patient_portal_users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY patient_self_read_patient_portal_users ON public.patient_portal_users FOR SELECT USING ((patient_id IN ( SELECT patients.id
   FROM public.patients
  WHERE (patients.user_id = current_setting('request.jwt.claim.sub'::text, true)))));


--
-- Name: patient_session_metrics patient_self_read_patient_session_metrics; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY patient_self_read_patient_session_metrics ON public.patient_session_metrics FOR SELECT USING ((patient_id IN ( SELECT patients.id
   FROM public.patients
  WHERE (patients.user_id = current_setting('request.jwt.claim.sub'::text, true)))));


--
-- Name: patient_streaks patient_self_read_patient_streaks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY patient_self_read_patient_streaks ON public.patient_streaks FOR SELECT USING ((patient_id IN ( SELECT patients.id
   FROM public.patients
  WHERE (patients.user_id = current_setting('request.jwt.claim.sub'::text, true)))));


--
-- Name: patients patient_self_read_patients; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY patient_self_read_patients ON public.patients FOR SELECT USING ((user_id = current_setting('request.jwt.claim.sub'::text, true)));


--
-- Name: prescribed_exercises patient_self_read_prescribed_exercises; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY patient_self_read_prescribed_exercises ON public.prescribed_exercises FOR SELECT USING ((patient_id IN ( SELECT patients.id
   FROM public.patients
  WHERE (patients.user_id = current_setting('request.jwt.claim.sub'::text, true)))));


--
-- Name: sessions patient_self_read_sessions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY patient_self_read_sessions ON public.sessions FOR SELECT USING ((patient_id IN ( SELECT patients.id
   FROM public.patients
  WHERE (patients.user_id = current_setting('request.jwt.claim.sub'::text, true)))));


--
-- Name: patient_streaks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_streaks ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_surgeries; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_surgeries ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_videos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_videos ENABLE ROW LEVEL SECURITY;

--
-- Name: patients; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;

--
-- Name: patients patients_rls; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY patients_rls ON public.patients USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: payment_methods; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;

--
-- Name: payments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

--
-- Name: physical_examinations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.physical_examinations ENABLE ROW LEVEL SECURITY;

--
-- Name: agent_memories policy_agent_memories_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_agent_memories_isolation ON public.agent_memories TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: appointment_status_settings policy_appointment_status_settings_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_appointment_status_settings_isolation ON public.appointment_status_settings TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: appointments policy_appointments_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_appointments_isolation ON public.appointments TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: autocomplete_catalog policy_autocomplete_catalog_hybrid_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_autocomplete_catalog_hybrid_isolation ON public.autocomplete_catalog TO authenticated USING (((organization_id IS NULL) OR (organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid))) WITH CHECK (((organization_id IS NULL) OR (organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)));


--
-- Name: biomechanics_annotations policy_biomechanics_annotations_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_biomechanics_annotations_isolation ON public.biomechanics_annotations TO authenticated USING ((organization_id = (current_setting('app.org_id'::text))::uuid)) WITH CHECK ((organization_id = (current_setting('app.org_id'::text))::uuid));


--
-- Name: biomechanics_events policy_biomechanics_events_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_biomechanics_events_isolation ON public.biomechanics_events TO authenticated USING ((organization_id = (current_setting('app.org_id'::text))::uuid)) WITH CHECK ((organization_id = (current_setting('app.org_id'::text))::uuid));


--
-- Name: biomechanics_frames policy_biomechanics_frames_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_biomechanics_frames_isolation ON public.biomechanics_frames TO authenticated USING ((organization_id = (current_setting('app.org_id'::text))::uuid)) WITH CHECK ((organization_id = (current_setting('app.org_id'::text))::uuid));


--
-- Name: biomechanics_jobs policy_biomechanics_jobs_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_biomechanics_jobs_isolation ON public.biomechanics_jobs TO authenticated USING ((organization_id = (current_setting('app.org_id'::text))::uuid)) WITH CHECK ((organization_id = (current_setting('app.org_id'::text))::uuid));


--
-- Name: biomechanics_media policy_biomechanics_media_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_biomechanics_media_isolation ON public.biomechanics_media TO authenticated USING ((organization_id = (current_setting('app.org_id'::text))::uuid)) WITH CHECK ((organization_id = (current_setting('app.org_id'::text))::uuid));


--
-- Name: biomechanics_protocols policy_biomechanics_protocols_hybrid_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_biomechanics_protocols_hybrid_isolation ON public.biomechanics_protocols TO authenticated USING (((organization_id IS NULL) OR (organization_id = (current_setting('app.org_id'::text))::uuid))) WITH CHECK (((organization_id IS NULL) OR (organization_id = (current_setting('app.org_id'::text))::uuid)));


--
-- Name: biomechanics_review_actions policy_biomechanics_review_actions_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_biomechanics_review_actions_isolation ON public.biomechanics_review_actions TO authenticated USING ((organization_id = (current_setting('app.org_id'::text))::uuid)) WITH CHECK ((organization_id = (current_setting('app.org_id'::text))::uuid));


--
-- Name: blocked_slots policy_blocked_slots_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_blocked_slots_isolation ON public.blocked_slots TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: note_attachments policy_note_attachments_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_note_attachments_isolation ON public.note_attachments TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: note_audit_logs policy_note_audit_logs_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_note_audit_logs_isolation ON public.note_audit_logs TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: note_comments policy_note_comments_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_note_comments_isolation ON public.note_comments TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: note_favorites policy_note_favorites_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_note_favorites_isolation ON public.note_favorites TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: note_mentions policy_note_mentions_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_note_mentions_isolation ON public.note_mentions TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: note_permissions policy_note_permissions_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_note_permissions_isolation ON public.note_permissions TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: note_portal_publications policy_note_portal_publications_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_note_portal_publications_isolation ON public.note_portal_publications TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: note_relations policy_note_relations_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_note_relations_isolation ON public.note_relations TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: note_revisions policy_note_revisions_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_note_revisions_isolation ON public.note_revisions TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: note_tasks policy_note_tasks_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_note_tasks_isolation ON public.note_tasks TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: notes policy_notes_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_notes_isolation ON public.notes TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: patient_pathologies policy_patient_pathologies_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_patient_pathologies_isolation ON public.patient_pathologies TO authenticated USING ((organization_id = (current_setting('app.org_id'::text))::uuid));


--
-- Name: patient_protocols policy_patient_protocols_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_patient_protocols_isolation ON public.patient_protocols TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: patients policy_patients_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_patients_isolation ON public.patients TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: profiles policy_profiles_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_profiles_isolation ON public.profiles TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: rooms policy_rooms_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_rooms_isolation ON public.rooms TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: sessions policy_sessions_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_sessions_isolation ON public.sessions TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: transactions policy_transactions_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_transactions_isolation ON public.transactions TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: whatsapp_pending_replies policy_whatsapp_pending_replies_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY policy_whatsapp_pending_replies_isolation ON public.whatsapp_pending_replies TO authenticated USING ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)) WITH CHECK ((organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid));


--
-- Name: pre_registration_tokens; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pre_registration_tokens ENABLE ROW LEVEL SECURITY;

--
-- Name: pre_registrations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pre_registrations ENABLE ROW LEVEL SECURITY;

--
-- Name: precadastro_tokens; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.precadastro_tokens ENABLE ROW LEVEL SECURITY;

--
-- Name: precadastros; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.precadastros ENABLE ROW LEVEL SECURITY;

--
-- Name: prestadores; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.prestadores ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles profiles_org_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profiles_org_all ON public.profiles USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: profiles profiles_self_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profiles_self_read ON public.profiles FOR SELECT USING (((id)::text = current_setting('request.jwt.claim.sub'::text, true)));


--
-- Name: projects; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

--
-- Name: exercise_protocols protocols_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY protocols_org_isolation ON public.exercise_protocols USING (((organization_id IS NULL) OR (organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)));


--
-- Name: public_booking_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.public_booking_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: board_checklist_templates public_catalog_read_board_checklist_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY public_catalog_read_board_checklist_templates ON public.board_checklist_templates FOR SELECT USING (true);


--
-- Name: clinical_test_templates public_catalog_read_clinical_test_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY public_catalog_read_clinical_test_templates ON public.clinical_test_templates FOR SELECT USING (true);


--
-- Name: conduct_library public_catalog_read_conduct_library; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY public_catalog_read_conduct_library ON public.conduct_library FOR SELECT USING (true);


--
-- Name: evaluation_templates public_catalog_read_evaluation_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY public_catalog_read_evaluation_templates ON public.evaluation_templates FOR SELECT USING (true);


--
-- Name: evolution_templates public_catalog_read_evolution_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY public_catalog_read_evolution_templates ON public.evolution_templates FOR SELECT USING (true);


--
-- Name: exercise_categories public_catalog_read_exercise_categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY public_catalog_read_exercise_categories ON public.exercise_categories FOR SELECT USING (true);


--
-- Name: exercise_protocols public_catalog_read_exercise_protocols; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY public_catalog_read_exercise_protocols ON public.exercise_protocols FOR SELECT USING (true);


--
-- Name: exercise_template_categories public_catalog_read_exercise_template_categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY public_catalog_read_exercise_template_categories ON public.exercise_template_categories FOR SELECT USING (true);


--
-- Name: exercise_template_items public_catalog_read_exercise_template_items; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY public_catalog_read_exercise_template_items ON public.exercise_template_items FOR SELECT USING (true);


--
-- Name: exercise_templates public_catalog_read_exercise_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY public_catalog_read_exercise_templates ON public.exercise_templates FOR SELECT USING (true);


--
-- Name: exercises public_catalog_read_exercises; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY public_catalog_read_exercises ON public.exercises FOR SELECT USING (true);


--
-- Name: pathologies public_catalog_read_pathologies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY public_catalog_read_pathologies ON public.pathologies FOR SELECT USING (true);


--
-- Name: session_package_templates public_catalog_read_session_package_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY public_catalog_read_session_package_templates ON public.session_package_templates FOR SELECT USING (true);


--
-- Name: session_templates public_catalog_read_session_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY public_catalog_read_session_templates ON public.session_templates FOR SELECT USING (true);


--
-- Name: wiki_dictionary public_catalog_read_wiki_dictionary; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY public_catalog_read_wiki_dictionary ON public.wiki_dictionary FOR SELECT USING (true);


--
-- Name: wiki_page_versions public_catalog_read_wiki_page_versions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY public_catalog_read_wiki_page_versions ON public.wiki_page_versions FOR SELECT USING (true);


--
-- Name: wiki_pages public_catalog_read_wiki_pages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY public_catalog_read_wiki_pages ON public.wiki_pages FOR SELECT USING (true);


--
-- Name: push_subscriptions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

--
-- Name: push_tokens; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;

--
-- Name: quest_definitions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.quest_definitions ENABLE ROW LEVEL SECURITY;

--
-- Name: rate_limits; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

--
-- Name: recibos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.recibos ENABLE ROW LEVEL SECURITY;

--
-- Name: recurring_series; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.recurring_series ENABLE ROW LEVEL SECURITY;

--
-- Name: referral_codes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;

--
-- Name: referral_redemptions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.referral_redemptions ENABLE ROW LEVEL SECURITY;

--
-- Name: revenue_forecasts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.revenue_forecasts ENABLE ROW LEVEL SECURITY;

--
-- Name: rooms; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;

--
-- Name: salas; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.salas ENABLE ROW LEVEL SECURITY;

--
-- Name: satisfaction_surveys; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.satisfaction_surveys ENABLE ROW LEVEL SECURITY;

--
-- Name: schedule_booking_window; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.schedule_booking_window ENABLE ROW LEVEL SECURITY;

--
-- Name: schedule_capacity; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.schedule_capacity ENABLE ROW LEVEL SECURITY;

--
-- Name: schedule_no_show_policy; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.schedule_no_show_policy ENABLE ROW LEVEL SECURITY;

--
-- Name: schedule_slot_config; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.schedule_slot_config ENABLE ROW LEVEL SECURITY;

--
-- Name: scheduling_notification_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.scheduling_notification_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: security_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;

--
-- Name: servicos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.servicos ENABLE ROW LEVEL SECURITY;

--
-- Name: session_attachments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.session_attachments ENABLE ROW LEVEL SECURITY;

--
-- Name: session_package_templates; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.session_package_templates ENABLE ROW LEVEL SECURITY;

--
-- Name: session_packages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.session_packages ENABLE ROW LEVEL SECURITY;

--
-- Name: session_templates; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.session_templates ENABLE ROW LEVEL SECURITY;

--
-- Name: sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: sessions sessions_rls; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY sessions_rls ON public.sessions USING (((organization_id)::text = current_setting('app.org_id'::text, true))) WITH CHECK (((organization_id)::text = current_setting('app.org_id'::text, true)));


--
-- Name: shop_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.shop_items ENABLE ROW LEVEL SECURITY;

--
-- Name: staff_blocks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.staff_blocks ENABLE ROW LEVEL SECURITY;

--
-- Name: staff_performance_metrics; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.staff_performance_metrics ENABLE ROW LEVEL SECURITY;

--
-- Name: staff_schedules; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.staff_schedules ENABLE ROW LEVEL SECURITY;

--
-- Name: suppliers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;

--
-- Name: tarefa_comments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.tarefa_comments ENABLE ROW LEVEL SECURITY;

--
-- Name: tarefa_templates; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.tarefa_templates ENABLE ROW LEVEL SECURITY;

--
-- Name: tarefas; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.tarefas ENABLE ROW LEVEL SECURITY;

--
-- Name: task_acknowledgments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.task_acknowledgments ENABLE ROW LEVEL SECURITY;

--
-- Name: task_assignments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.task_assignments ENABLE ROW LEVEL SECURITY;

--
-- Name: task_audit_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.task_audit_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: task_boards; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.task_boards ENABLE ROW LEVEL SECURITY;

--
-- Name: task_columns; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.task_columns ENABLE ROW LEVEL SECURITY;

--
-- Name: task_visibility; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.task_visibility ENABLE ROW LEVEL SECURITY;

--
-- Name: tasks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

--
-- Name: telemedicine_rooms; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.telemedicine_rooms ENABLE ROW LEVEL SECURITY;

--
-- Name: exercise_templates templates_org_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY templates_org_isolation ON public.exercise_templates USING (((organization_id IS NULL) OR (organization_id = (NULLIF(current_setting('app.org_id'::text, true), ''::text))::uuid)));


--
-- Name: therapist_commissions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.therapist_commissions ENABLE ROW LEVEL SECURITY;

--
-- Name: time_entries; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.time_entries ENABLE ROW LEVEL SECURITY;

--
-- Name: timer_drafts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.timer_drafts ENABLE ROW LEVEL SECURITY;

--
-- Name: transacoes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.transacoes ENABLE ROW LEVEL SECURITY;

--
-- Name: transactions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

--
-- Name: treatment_cycles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.treatment_cycles ENABLE ROW LEVEL SECURITY;

--
-- Name: treatment_plans; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.treatment_plans ENABLE ROW LEVEL SECURITY;

--
-- Name: treatment_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.treatment_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: user_inventory; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_inventory ENABLE ROW LEVEL SECURITY;

--
-- Name: user_invitations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_invitations ENABLE ROW LEVEL SECURITY;

--
-- Name: exercise_favorites user_self_exercise_favorites; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY user_self_exercise_favorites ON public.exercise_favorites USING (((user_id = current_setting('request.jwt.claim.sub'::text, true)) OR (current_setting('app.org_id'::text, true) IS NOT NULL))) WITH CHECK (((user_id = current_setting('request.jwt.claim.sub'::text, true)) OR (current_setting('app.org_id'::text, true) IS NOT NULL)));


--
-- Name: user_vouchers user_self_user_vouchers; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY user_self_user_vouchers ON public.user_vouchers USING (((user_id = current_setting('request.jwt.claim.sub'::text, true)) OR (current_setting('app.org_id'::text, true) IS NOT NULL))) WITH CHECK (((user_id = current_setting('request.jwt.claim.sub'::text, true)) OR (current_setting('app.org_id'::text, true) IS NOT NULL)));


--
-- Name: user_vouchers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_vouchers ENABLE ROW LEVEL SECURITY;

--
-- Name: voucher_checkout_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.voucher_checkout_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: vouchers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.vouchers ENABLE ROW LEVEL SECURITY;

--
-- Name: wa_assignments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wa_assignments ENABLE ROW LEVEL SECURITY;

--
-- Name: wa_automation_rules; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wa_automation_rules ENABLE ROW LEVEL SECURITY;

--
-- Name: wa_conversation_tags; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wa_conversation_tags ENABLE ROW LEVEL SECURITY;

--
-- Name: wa_conversations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wa_conversations ENABLE ROW LEVEL SECURITY;

--
-- Name: wa_internal_notes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wa_internal_notes ENABLE ROW LEVEL SECURITY;

--
-- Name: wa_messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wa_messages ENABLE ROW LEVEL SECURITY;

--
-- Name: wa_opt_in_out; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wa_opt_in_out ENABLE ROW LEVEL SECURITY;

--
-- Name: wa_quick_replies; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wa_quick_replies ENABLE ROW LEVEL SECURITY;

--
-- Name: wa_raw_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wa_raw_events ENABLE ROW LEVEL SECURITY;

--
-- Name: wa_sla_config; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wa_sla_config ENABLE ROW LEVEL SECURITY;

--
-- Name: wa_sla_tracking; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wa_sla_tracking ENABLE ROW LEVEL SECURITY;

--
-- Name: wa_tags; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wa_tags ENABLE ROW LEVEL SECURITY;

--
-- Name: wearable_data; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wearable_data ENABLE ROW LEVEL SECURITY;

--
-- Name: wearable_oauth_tokens; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wearable_oauth_tokens ENABLE ROW LEVEL SECURITY;

--
-- Name: weekly_challenges; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.weekly_challenges ENABLE ROW LEVEL SECURITY;

--
-- Name: whatsapp_contacts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.whatsapp_contacts ENABLE ROW LEVEL SECURITY;

--
-- Name: whatsapp_exercise_queue; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.whatsapp_exercise_queue ENABLE ROW LEVEL SECURITY;

--
-- Name: whatsapp_messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.whatsapp_messages ENABLE ROW LEVEL SECURITY;

--
-- Name: whatsapp_pending_replies; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.whatsapp_pending_replies ENABLE ROW LEVEL SECURITY;

--
-- Name: wiki_categories; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wiki_categories ENABLE ROW LEVEL SECURITY;

--
-- Name: wiki_comments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wiki_comments ENABLE ROW LEVEL SECURITY;

--
-- Name: wiki_dictionary; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wiki_dictionary ENABLE ROW LEVEL SECURITY;

--
-- Name: wiki_page_versions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wiki_page_versions ENABLE ROW LEVEL SECURITY;

--
-- Name: wiki_pages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wiki_pages ENABLE ROW LEVEL SECURITY;

--
-- Name: xp_transactions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.xp_transactions ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--

\unrestrict 4WKttrdPZwya33PtNqGlnUMmkgIqcDczyb9NsrGuQRu2bXX0EBSjfJBi0dwUt6U

