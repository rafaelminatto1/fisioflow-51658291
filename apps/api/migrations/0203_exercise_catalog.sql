-- 0203_exercise_catalog.sql
-- Catálogo mestre de exercícios FisioFlow
--
-- Why: unificar a nomenclatura de exercícios em códigos estáveis
-- para uso em parser, dropdowns e relatórios de evolução.
--
-- Referências:
--   - ACSM's Guidelines for Exercise Testing and Prescription
--   - APTA Exercise Catalog
--   - NSCA's Essentials of Personal Training

CREATE TABLE IF NOT EXISTS exercise_catalog (
  code            TEXT PRIMARY KEY,
  name_pt         TEXT NOT NULL,
  name_en         TEXT,
  group_name      TEXT NOT NULL,
  muscles_primary TEXT[] NOT NULL,
  muscles_secondary TEXT[] DEFAULT '{}',
  description_pt  TEXT,
  description_en  TEXT,
  aliases_pt      TEXT[] NOT NULL DEFAULT '{}',
  aliases_en      TEXT[] NOT NULL DEFAULT '{}',
  equipment       TEXT[] DEFAULT '{}',
  default_prescription TEXT,
  progression_level INTEGER CHECK (progression_level BETWEEN 1 AND 5) DEFAULT 3,
  is_active       BOOLEAN NOT NULL DEFAULT true,
  version         TEXT NOT NULL DEFAULT '1.0.0',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON COLUMN exercise_catalog.group_name IS 'QUADRIL | JOELHO | TORNOZELO | CORE | MMSS | PUNHO_COTOVELO';
COMMENT ON COLUMN exercise_catalog.progression_level IS '1=Iniciante, 2=Básico, 3=Intermediário, 4=Avançado, 5=Especialista';


-- 0203b_exercise_catalog_seed.sql
-- Seed inicial do exercise_catalog

INSERT INTO exercise_catalog (code, name_pt, name_en, group_name, muscles_primary, muscles_secondary, description_pt, aliases_pt, equipment, default_prescription, progression_level) VALUES
-- QUADRIL
('AGACHAMENTO_VIVO', 'Agachamento Vivo', 'Deep Squat', 'QUADRIL', ARRAY['quadril','gluteos','quadriceps'], ARRAY['isquiotibiais','gastrocnemius'], 'Agachamento profundo com carga ou bodyweight', ARRAY['agachamento','agachamento livre','agachamento vivão','deep squat','air squat','bodyweight squat','squat'], ARRAY['peso corporal','halteres','barra'], '3x12rep', 2),
('AGACHAMENTO_ESPANHOL', 'Agachamento Espanhol', 'Spanish Squat', 'QUADRIL', ARRAY['quadril','quadriceps'], ARRAY['gluteos'], 'Agachamento com tensão na frente dos quadris', ARRAY['agachamento espanhol','spanish squat'], ARRAY['elastico','halteres'], '3x10rep', 3),
('PONTES_GLUTEOS', 'Ponte de Glúteos', 'Glute Bridge', 'QUADRIL', ARRAY['gluteos','quadril'], ARRAY['isquiotibiais'], 'Elevação pélvica contraíção glúteos', ARRAY['ponte de glúteos','elevação pélvica','glute bridge','hip bridge'], '{}', '3x15rep', 1),
('CLAMSHELL', 'Clamshell', 'Clamshell', 'QUADRIL', ARRAY['abducutores','gluteos_media'], ARRAY['gluteos_minima'], 'Abdução de quadril com contração em rotação', ARRAY['clamshell','concha','abdução com contra','clam'], ARRAY['elastico'], '3x15rep', 2),
('MINIME_PEQ', 'Minime com Pé na Parede', 'Minime with Wall Support', 'QUADRIL', ARRAY['gluteos_minima'], ARRAY['gluteos_media'], 'Contrair glúteo mínimo com apoio na parede', ARRAY['minime parede','minime'], ARRAY['{}'], '3x10rep', 1),

-- JOELHO
('DEADLIFT', 'Levantamento Terrestre', 'Deadlift', 'JOELHO', ARRAY['isquiotibiais','gluteos','quadril'], ARRAY['quadriceps','core'], 'Levantamento de peso do chão com alinhamento de coluna', ARRAY['levantamento terrestre','deadlift','rdl','romanian deadlift'], ARRAY['barra','halteres','kettlebell'], '3x8rep', 4),
('LEG_CURL', 'Leg Curl', 'Leg Curl', 'JOELHO', ARRAY['isquiotibiais'], ARRAY['{}'], 'Flexão de joelho com aparelho', ARRAY['leg curl','flexão de joelho','hamstring curl'], ARRAY['aparelho_musculacao'], '3x12rep', 3),
('LEG_EXTENSION', 'Leg Extension', 'Leg Extension', 'JOELHO', ARRAY['quadriceps'], ARRAY['{}'], 'Extensão de joelho com aparelho', ARRAY['leg extension','extensão de joelho','quadruped knee extension'], ARRAY['aparelho_musculacao'], '3x12rep', 2),

-- TORNOZELO
('PANTURRILHA_UNI_STEP', 'Panturrilha Unilateral no Step', 'Unilateral Calf Raise on Step', 'TORNOZELO', ARRAY['triceps_sural'], ARRAY['soleo'], 'Elevação de panturrilha unilateral com suporte no step', ARRAY['panturrilha unilateral','panturrilha no step','calf raise unilateral','soleo unilateral'], ARRAY['step'], '3x12rep', 2),
('PANTURRILHA_BI', 'Panturrilha Bilateral', 'Bilateral Calf Raise', 'TORNOZELO', ARRAY['triceps_sural','soleo'], ARRAY['{}'], 'Elevação de panturrilha bilateral', ARRAY['panturrilha bilateral','calf raise bilateral'], ARRAY['step','peso corporal'], '3x15rep', 2),
('TIBIAL_ANTERIOR_BATENDO_PE', 'Tibial Anterior Batendo o Pé', 'Tibialis Anterior Tapping Foot', 'TORNOZELO', ARRAY['tibial_anterior'], ARRAY['fibulares'], 'Flexão dorsal do tornozelo batendo o pé alternadamente', ARRAY['tibial anterior batendo pé','tibial anterior','batendo o pé','dorsiflexão alternada'], '{}', '3x30s', 1),
('FIBULARES_SIRI', 'Fibulares Siri', 'Peroneals Siri', 'TORNOZELO', ARRAY['fibulares'], ARRAY['{}'], 'Exercício de eversão com banda elástica em posição de pé', ARRAY['fibulares siri','peroneals siri','eversão com banda','fibulares','invertors'], ARRAY['thera_band'], '3x30s', 2),
('MOBILIZACAO_TORNOZELO_PAREDE', 'Mobilização de Tornozelo na Parede', 'Ankle Mobility at Wall', 'TORNOZELO', ARRAY['tornozelo'], ARRAY['{}'], 'Mobilização passiva de tornozelo apoiado na parede', ARRAY['mobilidade tornozelo','mobilização tornozelo parede','ankle mobilization'], '{}', '2x10rep', 1),

-- CORE
('EDUCATIVO_CORRIDA_PAREDE', 'Educativo de Corrida na Parede', 'Wall Running Education', 'CORE', ARRAY['core'], ARRAY['{}'], 'Educadores visuais de corrida com apoio na parede para ativação core', ARRAY['educativo corrida','corrida na parede','wall run','core activation parede'], '{}', '3x10rep', 1),
('ABDOMINAL_CRUNCH', 'Abdominal Crunch', 'Abdominal Crunch', 'CORE', ARRAY['abdominais_superficiais'], ARRAY['obliquos'], 'Contração abdominal em flexão de coluna', ARRAY['abdominal crupeado','crunch','abdominal'], '{}', '3x15rep', 2),
('PLANK', 'Prancha', 'Plank', 'CORE', ARRAY['core_antiextensao','core'], ARRAY['gluteos','isquiotibiais'], 'Manutenção da posição de prancha estática', ARRAY['prancha','plank','core hold'], '{}', '3x30s', 3),
('BIRD_DOG', 'Bird-Dog', 'Bird Dog', 'CORE', ARRAY['core','lombar'], ARRAY['contralaterais'], 'Extensão contralateral de membro em apoio quadrupede', ARRAY['bird-dog','cachorro passarinho','perdigueiro'], '{}', '3x10rep', 2),

-- MMSS (Membros Superiores)
('REMADA_UNILATERAL', 'Remada Unilateral com Halter', 'One-arm Dumbbell Row', 'MMSS', ARRAY['dorsais'], ARRAY['biceps','core','postura'], 'Remada com halter em posição inclinada unilateral', ARRAY['remada unilateral','serrote','dumbbell row','remada curvada'], ARRAY['halter'], '3x10rep', 3),
('DESPERSAO_Ombro', 'Despersão de Ombro', 'Shoulder Dispriction', 'MMSS', ARRAY['deltoide','ombro'], ARRAY['peitoral'], 'Movimento de mobilização de ombro com mãos', ARRAY['despersão','porta arco'], '{}', '2x10rep', 1),
('ELEVACAO_LAT', 'Elevação Lateral', 'Lateral Raise', 'MMSS', ARRAY['deltoide_media'], ARRAY['core'], 'Elevação lateral de braços em posição ereta', ARRAY['elevação lateral','lateral raise','abdução dombro'], ARRAY['halteres'], '3x12rep', 3),

-- PUNHO_COTOVELO
('SUPINACAO', 'Supinação', 'Supination', 'PUNHO_COTOVELO', ARRAY['supinadores'], ARRAY['{}'], 'Rotação de antebraço para supinação da mão', ARRAY['supinação','supin','supination'], '{}', '3x15rep', 2),
('PRONACAO', 'Pronação', 'Pronation', 'PUNHO_COTOVELO', ARRAY['pronadores'], ARRAY['{}'], 'Rotação de antebraço para pronator da mão', ARRAY['pronação','pron','pronation'], '{}', '3x15rep', 2),
('EXTENSOR_UNI', 'Extensor Unilateral de Punho', 'Wrist Extension', 'PUNHO_COTOVELO', ARRAY['extsores_punho'], ARRAY['{}'], 'Extensão de punho em posição unilateral com banda', ARRAY['extensor punho','wrist extension','extensão punho'], ARRAY['thera_band'], '3x15rep', 2)
;

CREATE INDEX IF NOT EXISTS idx_exercise_catalog_group ON exercise_catalog(group_name);
CREATE INDEX IF NOT EXISTS idx_exercise_catalog_active ON exercise_catalog(is_active);
CREATE INDEX IF NOT EXISTS idx_exercise_catalog_aliases_pt_gin ON exercise_catalog USING GIN(aliases_pt);
CREATE INDEX IF NOT EXISTS idx_exercise_catalog_aliases_en_gin ON exercise_catalog USING GIN(aliases_en);
CREATE INDEX IF NOT EXISTS idx_exercise_catalog_muscles_gin ON exercise_catalog USING GIN(muscles_primary);

ALTER TABLE exercise_catalog ENABLE ROW LEVEL SECURITY;
CREATE POLICY "exercise_catalog_org_isolation" ON exercise_catalog
  USING (true);

-- Down migration
-- DROP TABLE IF EXISTS exercise_catalog;
