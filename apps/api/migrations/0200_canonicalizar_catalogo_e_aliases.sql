-- Mantém uma entrada clínica canônica; aliases só representam o mesmo item.
CREATE TABLE IF NOT EXISTS catalog_merge_audit (
  entity_type text NOT NULL CHECK (entity_type IN ('exercise', 'clinical_test')),
  source_id uuid NOT NULL,
  canonical_id uuid NOT NULL,
  source_snapshot jsonb NOT NULL,
  merged_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (entity_type, source_id)
);
CREATE INDEX IF NOT EXISTS idx_catalog_merge_audit_canonical
  ON catalog_merge_audit (entity_type, canonical_id);

CREATE TEMP TABLE canonical_exercise_map (
  source_id uuid PRIMARY KEY, canonical_id uuid NOT NULL, canonical_name text NOT NULL,
  name_en text, aliases_pt text[] NOT NULL, aliases_en text[] NOT NULL
) ON COMMIT DROP;
INSERT INTO canonical_exercise_map VALUES
  ('9c173ab4-8a11-462d-a076-57b2056a60d2','0c2f993e-0331-400f-8c6b-3ca1c765c5fe','Abdominal Crunch','Abdominal Crunch',ARRAY['Abdominal crupeado','Abdominal parcial'],ARRAY['Crunch','Curl-up']),
  ('d113ef2d-f53d-4b4d-95e6-2e70ee578402','7a349c3c-6a9b-43fb-bf86-525e5264210a','Afundo','Lunge',ARRAY['Passada'],ARRAY['Lunge']),
  ('534f75d9-e816-4c42-8198-5aa7198979d3','74ad1c8a-c300-419d-b6a0-4f331a98b611','Bird-dog (perdigueiro)','Bird Dog',ARRAY['Cachorro-passarinho','Perdigueiro'],ARRAY['Bird Dog']),
  ('6e3082dd-12fe-4f59-90c4-99cc16c9baf2','74ad1c8a-c300-419d-b6a0-4f331a98b611','Bird-dog (perdigueiro)','Bird Dog',ARRAY['Cachorro-passarinho','Perdigueiro'],ARRAY['Bird Dog']),
  ('e05cb78b-bcaa-41d0-a9e6-6fe6db307b51','74ad1c8a-c300-419d-b6a0-4f331a98b611','Bird-dog (perdigueiro)','Bird Dog',ARRAY['Cachorro-passarinho','Perdigueiro'],ARRAY['Bird Dog']),
  ('4bf684f6-57af-438e-8e8e-f4b1fce855ff','c6feba6e-0b50-4a08-b8e8-fece0019d07d','Gato-vaca','Cat-Cow',ARRAY['Gato Vaca'],ARRAY['Cat-Cow','Cat Cow']),
  ('30db256e-c096-4b8f-9e13-bf406fba961a','08bfc9d5-830b-4046-9fab-217db50eacd5','Mobilização de tornozelo na parede','Ankle Mobilization at Wall',ARRAY['Mobilidade de tornozelo na parede'],ARRAY['Ankle Mobilization at Wall']),
  ('50456d98-c416-4bd1-a2ee-87952ae4287a','f3d6370e-8a90-49cb-840c-287997c35978','Ponte de glúteos','Glute Bridge',ARRAY['Elevação pélvica','Elevação pélvica (ponte)'],ARRAY['Glute Bridge','Hip Bridge']),
  ('642f305a-fd51-402a-82d6-fbfdbc532bbc','90f1271a-b3ac-4505-a77d-3e802b453656','Ativação do serrátil anterior (Serratus Punch)','Serratus Punch',ARRAY['Serratus Punch'],ARRAY['Serratus Punch']),
  ('f605af15-ed51-49e0-a2c1-5f9562ece9a5','74123e1f-5ab0-4338-b40c-32abc180309d','Remada unilateral com halter (serrote)','One-arm Dumbbell Row',ARRAY['Serrote','Serrote com halter'],ARRAY['Dumbbell Row','One-arm Dumbbell Row']),
  ('9a4a142a-4718-413a-b405-a0010a8e900a','7cad6665-244c-4cd3-99c1-0b4025614503','Agachamento espanhol (Spanish Squat)','Spanish Squat',ARRAY['Agachamento Espanhol'],ARRAY['Spanish Squat']),
  ('1ab10112-a3b9-4b51-b4b7-651144d8f9c7','7c602d5c-bbbb-4ddb-97d0-6ebcc3ddfa20','Alongamento do levantador da escápula','Levator Scapulae Stretch',ARRAY['Alongamento de levantador da escápula'],ARRAY['Levator Scapulae Stretch']),
  ('30c2ad4f-4dd8-4da3-a806-0f6d359e9366','24c00b51-2456-4701-b2c8-3f799d045d3d','Alongamento da fáscia plantar','Plantar Fascia Stretch',ARRAY['Alongamento de fáscia plantar'],ARRAY['Plantar Fascia Stretch']),
  ('018e4acd-7a86-4b81-9870-d6363cb1508a','262e1954-f6d4-4930-a20c-ee6fef22060f','Mobilidade de tornozelo com faixa elástica','Banded Ankle Mobility',ARRAY['Mobilidade de tornozelo com band elástico','Mobilidade com elástico'],ARRAY['Banded Ankle Mobility']),
  ('58aa2fad-33df-40d5-a322-76aadb4629b1','30d75609-e612-4cb8-a9f8-018e6156a2db','Caminhada em tandem','Tandem Walk',ARRAY['Caminhada Tandem'],ARRAY['Tandem Walk']),
  ('a5068f85-cf46-41c9-b1b0-e553f9fbe83e','8371d239-46d5-45e4-98d4-5c350d76ba9b','Clamshell (concha)','Clamshell',ARRAY['Concha'],ARRAY['Clamshell']);

INSERT INTO catalog_merge_audit (entity_type,source_id,canonical_id,source_snapshot)
SELECT 'exercise',e.id,m.canonical_id,to_jsonb(e) FROM exercises e JOIN canonical_exercise_map m ON m.source_id=e.id
ON CONFLICT (entity_type,source_id) DO UPDATE SET canonical_id=EXCLUDED.canonical_id,source_snapshot=EXCLUDED.source_snapshot,merged_at=now();
-- Remove aliases genéricos ou clinicamente incorretos antes de atribuí-los
-- exclusivamente ao item correto abaixo.
UPDATE exercises e
SET aliases_pt = ARRAY(SELECT a FROM unnest(COALESCE(e.aliases_pt, '{}'::text[])) a WHERE lower(unaccent(a)) NOT IN ('abdominal parcial','crunch','curl-up','sit-up','abertura de quadril','agachamento bilateral','agachamento livre','air squat','bodyweight squat','squat','avanco','avanco lateral','avanco reverso','passada','back extension','bent over row','cable row','dumbbell row','row','remada com halter','remada curvada','mobilidade de adutores','mobilidade de tornozelo')),
    aliases_en = ARRAY(SELECT a FROM unnest(COALESCE(e.aliases_en, '{}'::text[])) a WHERE lower(unaccent(a)) NOT IN ('abdominal parcial','crunch','curl-up','sit-up','abertura de quadril','agachamento bilateral','agachamento livre','air squat','bodyweight squat','squat','forward lunge','backward lunge','lateral lunge','reverse lunge','side lunge','lunge','back extension','bent over row','cable row','dumbbell row','row','mobilidade de adutores','mobilidade de tornozelo')),
    aliases = ARRAY(SELECT a FROM unnest(COALESCE(e.aliases, '{}'::text[])) a WHERE lower(unaccent(a)) NOT IN ('abdominal parcial','crunch','curl-up','sit-up','abertura de quadril','agachamento bilateral','agachamento livre','air squat','bodyweight squat','squat','avanco','avanco lateral','avanco reverso','passada','forward lunge','backward lunge','lateral lunge','reverse lunge','side lunge','lunge','back extension','bent over row','cable row','dumbbell row','row','remada com halter','remada curvada','mobilidade de adutores','mobilidade de tornozelo'));
UPDATE exercises e SET name=m.canonical_name,name_en=m.name_en,aliases_pt=m.aliases_pt,aliases_en=m.aliases_en,aliases=m.aliases_pt || m.aliases_en,updated_at=now() FROM canonical_exercise_map m WHERE e.id=m.canonical_id;
UPDATE exercises SET aliases_pt=ARRAY['Agachamento bilateral'],aliases_en=ARRAY['Air Squat','Bodyweight Squat','Squat'],aliases=ARRAY['Agachamento bilateral','Air Squat','Bodyweight Squat','Squat'] WHERE id='3f5ce2d6-5a7e-4bc2-b048-cd2144afee7b';
UPDATE exercises SET aliases_pt=ARRAY['Avanço frontal'],aliases_en=ARRAY['Forward Lunge'],aliases=ARRAY['Avanço frontal','Forward Lunge'] WHERE id='296c9330-4818-4cc4-9c77-ccd1030952ce';
UPDATE exercises SET aliases_pt=ARRAY['Avanço lateral'],aliases_en=ARRAY['Lateral Lunge','Side Lunge'],aliases=ARRAY['Avanço lateral','Lateral Lunge','Side Lunge'] WHERE id='56b512a2-f095-4c5f-94db-c7a31ecb9e18';
UPDATE exercises SET aliases_pt=ARRAY['Avanço reverso'],aliases_en=ARRAY['Reverse Lunge','Backward Lunge'],aliases=ARRAY['Avanço reverso','Reverse Lunge','Backward Lunge'] WHERE id='f3d3f0f4-0366-42a4-9d6d-ce72d13f0fdb';
UPDATE exercises SET aliases_pt=ARRAY['Remada curvada'],aliases_en=ARRAY['Bent-over Row','Barbell Row'],aliases=ARRAY['Remada curvada','Bent-over Row','Barbell Row'] WHERE id='54a5abf8-892a-4ee7-a1ba-860b956e7eb7';
UPDATE exercises SET aliases_pt=ARRAY['Remada com faixa'],aliases_en=ARRAY['Band Row','Seated Band Row'],aliases=ARRAY['Remada com faixa','Band Row','Seated Band Row'] WHERE id='0c71c989-d905-4617-a92f-cc32de6cce87';
UPDATE exercise_media_attachments a SET exercise_id=m.canonical_id FROM canonical_exercise_map m WHERE a.exercise_id=m.source_id;
UPDATE exercise_favorites f SET exercise_id=m.canonical_id FROM canonical_exercise_map m WHERE f.exercise_id=m.source_id;
UPDATE exercise_evidence ev SET exercise_id=m.canonical_id FROM canonical_exercise_map m WHERE ev.exercise_id=m.source_id AND NOT EXISTS (SELECT 1 FROM exercise_evidence canonical_ev WHERE canonical_ev.exercise_id=m.canonical_id AND canonical_ev.doi IS NOT DISTINCT FROM ev.doi);
UPDATE exercise_plan_items x SET exercise_id=m.canonical_id FROM canonical_exercise_map m WHERE x.exercise_id=m.source_id;
UPDATE exercise_sessions x SET exercise_id=m.canonical_id FROM canonical_exercise_map m WHERE x.exercise_id=m.source_id;
UPDATE prescribed_exercises x SET exercise_id=m.canonical_id FROM canonical_exercise_map m WHERE x.exercise_id=m.source_id;
UPDATE protocol_exercises x SET exercise_id=m.canonical_id FROM canonical_exercise_map m WHERE x.exercise_id=m.source_id;
UPDATE exercise_template_items x SET exercise_id=m.canonical_id::text FROM canonical_exercise_map m WHERE x.exercise_id=m.source_id::text;
UPDATE exercise_videos x SET exercise_id=m.canonical_id::text FROM canonical_exercise_map m WHERE x.exercise_id=m.source_id::text;
UPDATE patient_exercise_logs x SET exercise_id=m.canonical_id FROM canonical_exercise_map m WHERE x.exercise_id=m.source_id;
UPDATE patient_home_exercises x SET exercise_id=m.canonical_id FROM canonical_exercise_map m WHERE x.exercise_id=m.source_id;
UPDATE exercises e SET is_active=false,updated_at=now() FROM canonical_exercise_map m WHERE e.id=m.source_id;

CREATE TEMP TABLE canonical_test_map (
  source_id uuid PRIMARY KEY,canonical_id uuid NOT NULL,source_name text NOT NULL,canonical_name text NOT NULL,
  name_en text,target_joint text,category text,aliases_pt text[] NOT NULL,aliases_en text[] NOT NULL
) ON COMMIT DROP;
INSERT INTO canonical_test_map VALUES
  ('f1e0c33d-c92b-48bb-8f79-6c1a0926fc4b','2bf85f0c-603e-4896-a862-a268d0899997','Compressão de Apley','Teste de Compressão de Apley','Apley''s Compression Test','Joelho','Ortopedia',ARRAY['Compressão de Apley','Teste de Compressão de Appley','Compressão de Appley'],ARRAY['Apley Compression Test']),
  ('7a1adb06-7491-4a60-b400-2d9c85ac5247','eb77843d-e556-4a8b-b753-e0851beeec1b','Gaveta Anterior (Joelho)','Teste de Gaveta Anterior (Joelho)','Anterior Drawer Test','Joelho','Ortopedia',ARRAY['Gaveta Anterior (Joelho)','Teste de Gaveta Anterior'],ARRAY['Anterior Drawer Test','Anterior Drawer']),
  ('bd9ad541-9821-46ee-9528-138ace7336ad','eb77843d-e556-4a8b-b753-e0851beeec1b','Gaveta Anterior (Joelho)','Teste de Gaveta Anterior (Joelho)','Anterior Drawer Test','Joelho','Ortopedia',ARRAY['Gaveta Anterior (Joelho)','Teste de Gaveta Anterior'],ARRAY['Anterior Drawer Test','Anterior Drawer']),
  ('0cde5288-9885-4381-8905-c72b1b7d18af','529f7f3a-9f52-426d-bb44-8a74e1fd42b0','Gaveta Anterior (Tornozelo)','Teste de Gaveta Anterior (Tornozelo)','Anterior Drawer Test (Ankle)','Tornozelo','Ortopedia',ARRAY['Gaveta Anterior (Tornozelo)'],ARRAY['Anterior Drawer Test (Ankle)','Anterior Drawer Ankle']),
  ('ba07fd9e-3bfa-4abc-a4fa-1f5f5e6366cb','fd2ef3ec-4002-4942-97c4-fc9ecbc7929d','Lasègue (SLR)','Teste de Lasègue (SLR)','Straight Leg Raise Test','Coluna','Ortopedia',ARRAY['Lasègue (SLR)','Sinal de Lasègue'],ARRAY['Straight Leg Raise Test','SLR']),
  ('68bfff4c-6291-4873-a844-52a5a23e52b1','61951856-15e4-484a-b4e2-820d7b996be2','Pivot Shift Test','Teste de Pivot Shift','Pivot Shift Test','Joelho','Ortopedia',ARRAY['Pivot Shift Test','Pivot Shift'],ARRAY['Pivot Shift Test']),
  ('0f79a7f2-df03-47fe-825a-ff9956f4173a','4a30b7a8-d308-4927-ac20-bf1e83075e98','Sinal de Neer','Teste de Neer','Neer Impingement Test','Ombro','Ortopedia',ARRAY['Sinal de Neer','Neer'],ARRAY['Neer Impingement Test','Neer Sign']),
  ('35199941-ad96-4a75-8670-6500aa66aa75','8f57baa2-d50e-4f5e-971b-8de4ed6913b8','Teste de Patrick (FABER)','Teste de Patrick (FABER)','FABER Test','Quadril','Ortopedia',ARRAY['FABER','Teste de Patrick'],ARRAY['FABER Test','Patrick Test']),
  ('70d82817-7b4c-40ca-8fc6-d3808836e37b','67308861-3e1a-43e6-a1f2-9f1bca02ab78','Y-Balance Test','Teste Y-Balance','Y Balance Test','Membro Inferior','Esportiva',ARRAY['Y-Balance Test'],ARRAY['Y Balance Test']),
  ('9e5fcaef-cbfb-458b-8800-8e1df862cc23','0a6c41d4-f7be-45d3-9e97-cf6a972066a6','Adductor Squeeze (Doha)','Teste Adductor Squeeze (Doha)','Adductor Squeeze Test','Quadril','Esportiva',ARRAY['Adductor Squeeze (Doha)','Adductor Squeeze Test (Doha)'],ARRAY['Adductor Squeeze Test']),
  ('78807436-53b5-46ad-97bb-1198192c79d9','e2be668b-c404-4bf4-a743-0faaddd195e2','Sinal de Trendelenburg','Teste de Trendelenburg','Trendelenburg Sign','Quadril','Ortopedia',ARRAY['Sinal de Trendelenburg'],ARRAY['Trendelenburg Sign']),
  ('dabc78ee-d0c0-4b65-af82-5f4d65b1cd7c','5fe0ea11-5fd7-4b7e-9a74-f0632fad3389','Discinesia de Kibler','Teste de Kibler (Discinesia Escapular)','Scapular Dyskinesis Test','Ombro','Ortopedia',ARRAY['Discinesia de Kibler'],ARRAY['Scapular Dyskinesis Test']),
  ('011c9987-fe84-417f-839f-abee005e251d','ebf7c9ad-a473-45e2-a30f-bae12c45260b','Escala Oxford (Força)','Escala de Oxford (Força)','Medical Research Council (MRC) Scale','Geral','Pós-Operatório',ARRAY['Escala Oxford (Força)','Escala MRC'],ARRAY['MRC Scale','Medical Research Council Scale']),
  ('8f8ec7be-846b-427b-946f-b9b1337f62d8','f5ea957d-9b7f-4c60-9c72-784350f61153','Teste de Jobe (Empty Can)','Teste de Jobe (Empty Can)','Jobe Test (Empty Can Test)','Ombro','Ortopedia',ARRAY['Teste de Jobe','Empty Can'],ARRAY['Jobe Test','Empty Can Test']),
  ('703495f4-e3f0-49e5-b429-265f649ffc83','636541fe-53cf-4d5e-a42b-8e120709e579','Hamstring BAMIC','Teste de Isquiotibiais (BAMIC)','Hamstring Clinical Assessment (BAMIC)','Coxa','Esportiva',ARRAY['Hamstring BAMIC'],ARRAY['Hamstring Clinical Assessment (BAMIC)']);

INSERT INTO catalog_merge_audit (entity_type,source_id,canonical_id,source_snapshot)
SELECT 'clinical_test',t.id,m.canonical_id,to_jsonb(t) FROM clinical_test_templates t JOIN canonical_test_map m ON m.source_id=t.id
ON CONFLICT (entity_type,source_id) DO UPDATE SET canonical_id=EXCLUDED.canonical_id,source_snapshot=EXCLUDED.source_snapshot,merged_at=now();
UPDATE clinical_test_templates t SET name=m.canonical_name,name_en=m.name_en,target_joint=m.target_joint,category=m.category,aliases_pt=m.aliases_pt,aliases_en=m.aliases_en,updated_at=now() FROM canonical_test_map m WHERE t.id=m.canonical_id;
UPDATE standardized_test_results r SET test_name=(SELECT m.canonical_name FROM canonical_test_map m WHERE lower(unaccent(m.source_name))=lower(unaccent(r.test_name)) LIMIT 1) WHERE EXISTS (SELECT 1 FROM canonical_test_map m WHERE lower(unaccent(m.source_name))=lower(unaccent(r.test_name)));
UPDATE exercise_protocols p SET clinical_tests=ARRAY(SELECT COALESCE((SELECT m.canonical_name FROM canonical_test_map m WHERE lower(unaccent(m.source_name))=lower(unaccent(test_name)) LIMIT 1),test_name) FROM unnest(p.clinical_tests) AS test_name) WHERE EXISTS (SELECT 1 FROM unnest(p.clinical_tests) AS test_name JOIN canonical_test_map m ON lower(unaccent(m.source_name))=lower(unaccent(test_name)));
UPDATE clinical_consensus_guidelines g SET linked_test_names=ARRAY(SELECT COALESCE((SELECT m.canonical_name FROM canonical_test_map m WHERE lower(unaccent(m.source_name))=lower(unaccent(test_name)) LIMIT 1),test_name) FROM unnest(g.linked_test_names) AS test_name) WHERE EXISTS (SELECT 1 FROM unnest(g.linked_test_names) AS test_name JOIN canonical_test_map m ON lower(unaccent(m.source_name))=lower(unaccent(test_name)));
UPDATE clinical_test_templates t SET deleted_at=now(),updated_at=now() FROM canonical_test_map m WHERE t.id=m.source_id AND t.deleted_at IS NULL;
