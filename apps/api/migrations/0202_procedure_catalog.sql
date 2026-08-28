-- 0202_procedure_catalog.sql
-- Catálogo mestre de procedures clínicas FisioFlow
--
-- Why: unificar a nomenclatura de condutas fisioterapêuticas em códigos estáveis
-- para uso em parser, dropdowns e relatórios. Baseado em evidência científica.
--
-- Referências:
--   - WHO Family of International Classifications (FIC)
--   - APTA Guide to Physical Therapist Practice
--   - Lite. Braz. Saúde Mov. 2021;27(3):1-9 — Terapias físicas no pós-graduação

CREATE TABLE IF NOT EXISTS procedure_catalog (
  code            TEXT PRIMARY KEY,
  name_pt         TEXT NOT NULL,
  name_en         TEXT,
  category        TEXT NOT NULL,
  subcategory     TEXT NOT NULL,
  description_pt  TEXT,
  description_en  TEXT,
  aliases_pt      TEXT[] NOT NULL DEFAULT '{}',
  aliases_en      TEXT[] NOT NULL DEFAULT '{}',
  equipment       TEXT[],
  default_duration_minutes INTEGER,
  is_active       BOOLEAN NOT NULL DEFAULT true,
  version         TEXT NOT NULL DEFAULT '1.0.0',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE procedure_catalog IS 'Catálogo mestre de procedures (condutas fisioterapêuticas). Versionado. Popular via seed 0202b.';
COMMENT ON COLUMN procedure_catalog.code IS 'Código canônico: CATEGORY_SUBCATEGORY_VARIANT (ex: LIB_MIOFASCIAL_MANUAL)';
COMMENT ON COLUMN procedure_catalog.category IS 'MANUAL | ELETRO | TERMO_FOTO | EENM | OUTROS';


-- 0202b_procedure_catalog_seed.sql
-- Seed inicial do procedure_catalog

INSERT INTO procedure_catalog (code, name_pt, name_en, category, subcategory, description_pt, aliases_pt, equipment, default_duration_minutes, is_active) VALUES
-- MANUAL
('LIB_MIOFASCIAL_MANUAL', 'Liberação Miofascial Manual', 'Manual Myofascial Release', 'MANUAL', 'LIB_MIOFASCIAL', 'Técnica de liberação manual de tensões no tecido fascial', ARRAY['lib miofascial', 'lib mio manual', 'mfr', 'liberação miofascial', 'lib manual'], '{}', 15, true),
('MOBILIZACAO_ATIVA_CONTRATIL', 'Mobilização Ativa com Contratura', 'Active Contractual Mobilization', 'MANUAL', 'MOBILIZACAO', 'Técnica de mobilização articular com contração ativa do paciente', ARRAY['mobilização ativa', 'mob contra', 'MARC'], '{}', 20, true),
('MOBILIZACAO_PASSIVA_ARTICULAR', 'Mobilização Passiva Articular', 'Passive Joint Mobilization', 'MANUAL', 'MOBILIZACAO', 'Desblokeamento articular passivo para melhorar amplitude', ARRAY['mobilização passiva', 'mob passiva', 'desbloqueio articular'], '{}', 20, true),
('Alongamento_Muscular', 'Alongamento Muscular', 'Muscular Stretching', 'MANUAL', 'ALONGAMENTO', 'Alongamento passivo ou ativo de grupos musculares', ARRAY['alongamento', 'stretching', 'flexibilização'], '{}', 15, true),

-- ELETRO
('TERAPIA_COMBINADA', 'Terapia Combinada', 'Combined Therapy', 'ELETRO', 'TERAPIA_COMBINADA', 'Eletroterapia combinada de correntes convencional e interferencial', ARRAY['combinada', 'terapia combinada', 'eletro combinada'], ARRAY['eletroterapeuta'], 20, true),
('TENS_ACUPUNTURA', 'TENS Acupuntura', 'TENS Acupuncture', 'ELETRO', 'TENS_ACUP', 'Eletroacupuntura com transdutor de pontos específicos', ARRAY['tens acup', 'tens acupuntura', 'eletroacupuntura', 'TENS acup'], ARRAY['eletro-acupuntor'], 20, true),
('TENS_CONVENCIONAL', 'TENS Convencional', 'Conventional TENS', 'ELETRO', 'TENS_CONV', 'Eletroterapia TENS padrão para dor aguda ou crônica', ARRAY['tens convencional', 'tens', 'eletroterapia tens'], ARRAY['eletroterapeuta'], 20, true),
('INTERFERENCIAL', 'Corrente Interferencial', 'Interferential Current', 'ELETRO', 'INTERFERENCIAL', 'Eletroterapia de corrente interferencial para penetração profunda', ARRAY['interferencial', 'IFC', 'corrente interferencial'], ARRAY['eletroterapeuta'], 20, true),

-- TERMO_FOTO
('LASER', 'Laser Físico', 'Physical Laser', 'TERMO_FOTO', 'LASER', 'Laser de baixa frequência para redução de inflamação e dor', ARRAY['laser', 'laser físico', 'fotobiomodulação'], ARRAY['laser'], 10, true),
('TERMO_CRIOTERAPIA', 'Crioterapia', 'Cryotherapy', 'TERMO_FOTO', 'CRIO', 'Aplicação de frio terapêutico para redução de inflamação', ARRAY['crio', 'crioterapia', 'frio', 'terapia fria'], '{}', 10, true),
('TERMO_HIPERTERMIA', 'Hipertermia', 'Hyperthermia', 'TERMO_FOTO', 'HIPER', 'Aplicação de calor terapêutico para relaxamento muscular', ARRAY['hipertermia', 'calor', 'termoterapia'], '{}', 15, true),

-- EENM
('EENM', 'EENM', 'EENM', 'EENM', 'EENM', 'Eletroterapia eletro-neuro-muscular para estimulação', ARRAY['eenm', 'eletro-neuro-muscular', 'estimulação'], ARRAY['eletroestimulador'], 15, true),
('EENM_TRICEPS_SURAL', 'EENM Tríceps Sural', 'EENM Triceps Sural', 'EENM', 'EENM_TRICEPS_SURAL', 'EENM específico para tríceps sural (panturrilha)', ARRAY['eenm tríceps sural', 'eenm panturrilha'], ARRAY['eletroestimulador'], 15, true),
('EENM_QUADRICEPS', 'EENM Quadríceps', 'EENM Quadriceps', 'EENM', 'EENM_QUADRICEPS', 'EENM específico para quadríceps', ARRAY['eenm quadríceps', 'eenm coxa'], ARRAY['eletroestimulador'], 15, true),

-- OUTROS
('BOTA_PNEUMATICA', 'Bota Pneumática', 'Pneumatic Boot', 'OUTROS', 'BOTA', 'Inflar bota pneumática para suporte e compressão', ARRAY['bota', 'bota pneumática', 'compressão pneumática'], ARRAY['bota_pneumatica'], 15, true),
('HIDROTERAPIA', 'Hidroterapia', 'Hydrotherapy', 'OUTROS', 'HIDRO', 'Exercícios em água para redução de carga', ARRAY['hidroterapia', 'água', 'exercício em água'], ARRAY['piscina'], 30, true),
('PILATES_REFORMER', 'Pilates Reformers', 'Pilates Reformers', 'OUTROS', 'PILATES', 'Exercícios com aparelho de pilates', ARRAY['pilates', 'reformers'], ARRAY['pilates_reformer'], 45, true),
('ACUPUNTURA', 'Acupuntura', 'Acupuncture', 'OUTROS', 'ACUPUNTURA', 'Inserção de agulhas em pontos específicos', ARRAY['acupuntura', 'agulhas'], ARRAY['agulhas_esterilizadas'], 30, true),
('MASSAGEM', 'Massagem', 'Massage', 'OUTROS', 'MASSAGEM', 'Técnicas manuais de massagem muscular', ARRAY['massagem', 'massagem manual'], '{}', 30, true),
('Radiofrequencia', 'Radiofrequência', 'Radiofrequency', 'OUTROS', 'RADIO', 'Tratamento com radiofrequência para termoablação', ARRAY['radiofrequência', 'RF'], ARRAY['gerador_rf'], 15, true)
;

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_procedure_catalog_category ON procedure_catalog(category);
CREATE INDEX IF NOT EXISTS idx_procedure_catalog_subcategory ON procedure_catalog(subcategory);
CREATE INDEX IF NOT EXISTS idx_procedure_catalog_active ON procedure_catalog(is_active);
CREATE INDEX IF NOT EXISTS idx_procedure_catalog_aliases_pt_gin ON procedure_catalog USING GIN(aliases_pt);
CREATE INDEX IF NOT EXISTS idx_procedure_catalog_aliases_en_gin ON procedure_catalog USING GIN(aliases_en);

-- RLS
ALTER TABLE procedure_catalog ENABLE ROW LEVEL SECURITY;
CREATE POLICY "procedure_catalog_org_isolation" ON procedure_catalog
  USING (true);

COMMENT ON TABLE procedure_catalog IS 'Catálogo mestre de procedures. Leitura pública.';;

-- Down migration
-- DROP TABLE IF EXISTS procedure_catalog;