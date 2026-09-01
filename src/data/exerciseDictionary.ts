/**
 * Exercise Dictionary - Extended bilingual catalog for physiotherapy exercises.
 * Organized by body region and movement pattern, with detailed descriptions.
 * This is a FREE, LOCAL dictionary — no external APIs needed.
 */

// TODO(divida-de-tipos): `ExerciseEntry extends PhysioDictionaryEntry` sem o
// import correspondente — o extends nao resolve e a interface perde id, pt, en
// e category, o que faz consumidores como KnowledgeActionBridge falharem.
// Adicionar `import type { PhysioDictionaryEntry } from "./physioDictionary"`
// destrava a checagem das ~4.400 linhas de dados e revela +75 erros nelas:
// corrigir junto, num passo proprio.

export interface ScientificReference {
  title: string;
  authors?: string;
  journal?: string;
  year?: number;
  doi?: string;
  url?: string;
  wiki_artifact_id?: string;
  evidence_level?: "CPG" | "SystematicReview" | "RCT" | "Consensus" | "ExpertOpinion";
  summary_pt?: string;
}

export interface ExerciseEntry extends PhysioDictionaryEntry {
  category: "exercise";
  target_outcome?: Array<
    "Analgesia" | "Mobilidade" | "Estabilidade" | "Força" | "Potência" | "Cardio"
  >;
  intensity_level?: 1 | 2 | 3 | 4 | 5; // 1: Inicial/Pós-Op, 5: Elite
  required_equipment?: string[];
  progression_suggestion?: string; // ID do próximo exercício na cadeia
  suggested_sets?: number;
  suggested_reps?: number;
  suggested_rpe?: string; // e.g., "7-8"
  suggested_duration_seconds?: number;
  instruction_pt?: string; // Humanized instruction for patient
  image_url?: string; // Path to illustration

  // Clinical Intelligence
  indicated_pathologies?: string[];
  contraindicated_pathologies?: string[];
  precaution_level?: "safe" | "supervised" | "restricted";
  precaution_notes?: string;
  scientific_references?: ScientificReference[];
}

function ex(
  id: string,
  pt: string,
  en: string,
  aliases_pt: string[] = [],
  aliases_en: string[] = [],
  subcategory = "",
  description_pt = "",
  description_en = "",
  metadata: Partial<Omit<ExerciseEntry, keyof PhysioDictionaryEntry>> = {
    indicated_pathologies: ["Descondicionamento", "Condicionamento Geral"],
    contraindicated_pathologies: ["Fadiga Extrema", "Instabilidade Cardiovascular"],
    precaution_level: "supervised",
    scientific_references: [
      {
        title: "Diretrizes Clínicas e Prática Baseada em Evidências para Global",
        year: 2024,
        evidence_level: "CPG",
        wiki_artifact_id: "general-exercise-guidelines",
      },
    ],
  },
): ExerciseEntry {
  return {
    id,
    pt,
    en,
    aliases_pt,
    aliases_en,
    category: "exercise",
    subcategory,
    description_pt,
    description_en,
    ...metadata,
  };
}

// ─── MEMBROS INFERIORES ─────────────────────────────────────
const lowerBody: PhysioDictionaryEntry[] = [
  ex(
    "exd-agachamento",
    "Agachamento",
    "Squat",
    ["agachamento livre", "agachamento bilateral"],
    ["bodyweight squat", "air squat"],
    "Joelho / Quadril",
    "Exercício multiarticular para quadríceps, glúteos e core.",
    "Multi-joint exercise targeting quads, glutes, and core.",
    {
      intensity_level: 2,
      target_outcome: ["Força", "Mobilidade"],
      required_equipment: ["Banco/Cadeira"],
      progression_suggestion: "exd-agachamento-pistol",
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      instruction_pt:
        "Mantenha os pés afastados na largura dos ombros, desça como se fosse sentar em uma cadeira invisível, mantendo o peito aberto e o peso nos calcanhares.",
      image_url: "/exercises/illustrations/agachamento-livre.avif",
      indicated_pathologies: ["Artrose", "Lombalgia", "Osteoporose", "Idoso Frágil"],
      contraindicated_pathologies: ["Fratura Recente", "Pós-Operatório LCA", "Artrose"],
      precaution_level: "safe",
      precaution_notes: "Garantir alinhamento de joelho com 2º dedo do pé.",
      scientific_references: [
        {
          title: "Guidelines for the management of knee and hip osteoarthritis",
          journal: "Osteoarthritis and Cartilage",
          year: 2019,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-oa-2019",
          summary_pt:
            "Exercícios de fortalecimento como agachamento são recomendados para manejo de dor e função em OA.",
        },
      ],
    },
  ),
  ex(
    "exd-agachamento-bulgaro",
    "Agachamento Búlgaro",
    "Bulgarian Split Squat",
    ["split squat com elevação"],
    ["rear foot elevated split squat", "rfess"],
    "Joelho / Quadril",
    "Exercício unipodal avançado para força de quadríceps e glúteos com componente de estabilidade.",
    "Advanced single-leg exercise for quad and glute strength with stability component.",
    {
      intensity_level: 4,
      target_outcome: ["Força", "Estabilidade"],
      required_equipment: ["Banco", "Halter"],
      suggested_sets: 3,
      suggested_reps: 10,
      suggested_rpe: "8-9",
      progression_suggestion: "Aumentar a carga dos halteres ou realizar sem apoio das mãos.",
      instruction_pt:
        "Coloque um pé atrás em um banco e o outro à frente. Desça o quadril verticalmente mantendo o tronco levemente inclinado, focando o esforço na perna da frente.",
      image_url: "/exercises/illustrations/agachamento-bulgaro.avif",
      indicated_pathologies: ["Lesão de LCA", "Tendinopatia Patelar", "Síndrome Femoropatelar"],
      contraindicated_pathologies: [
        "Fratura Recente",
        "Lesão de Menisco",
        "Instabilidade de Ombro",
      ],
      precaution_level: "supervised",
      precaution_notes: "Monitorar estresse excessivo na patela.",

      scientific_references: [
        {
          title: "Clinical Guidelines for Knee & Lower Limb Exercises",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-agachamento-sumô",
    "Agachamento Sumô",
    "Sumo Squat",
    ["agachamento amplo"],
    ["wide stance squat"],
    "Joelho / Quadril",
    "Variação de agachamento com base ampla para maior ativação de adutores.",
    "Wide-base squat variation for increased adductor activation.",
    {
      intensity_level: 2,
      target_outcome: ["Força", "Mobilidade"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Aumentar a carga ou progredir para Agachamento Goblet.",
      instruction_pt:
        "Afaste os pés além da largura dos ombros com as pontas viradas para fora. Desça o quadril mantendo os joelhos alinhados com os pés e o tronco ereto.",
      image_url: "/exercises/illustrations/agachamento-sumo.avif",
      indicated_pathologies: ["Artrose", "Gestante", "Síndrome Femoropatelar"],
      contraindicated_pathologies: ["Entorse de Tornozelo"],
      precaution_level: "safe",

      scientific_references: [
        {
          title: "Clinical Guidelines for Knee & Lower Limb Exercises",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-agachamento-goblet",
    "Agachamento Goblet",
    "Goblet Squat",
    [],
    [],
    "Joelho / Quadril",
    "Agachamento com carga frontal que auxilia na manutenção da postura ereta.",
    "Front-loaded squat that helps maintain upright posture.",
    {
      intensity_level: 3,
      target_outcome: ["Força", "Estabilidade"],
      required_equipment: ["Kettlebell", "Halter"],
      suggested_sets: 3,
      suggested_reps: 10,
      suggested_rpe: "7-8",
      progression_suggestion: "Aumentar a carga ou progredir para Agachamento com Barra Frontal.",
      instruction_pt:
        "Segure um peso junto ao peito, mantenha os cotovelos para baixo e realize o agachamento garantindo que o tronco permaneça vertical.",
      image_url: "/exercises/illustrations/agachamento-goblet.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-agachamento-pistol",
    "Agachamento Pistol",
    "Pistol Squat",
    ["agachamento unipodal"],
    ["single leg squat"],
    "Joelho / Quadril",
    "Exercício de altíssimo nível para força unipodal, equilíbrio e mobilidade de tornozelo.",
    "High-level exercise for single-leg strength, balance, and ankle mobility.",
    {
      intensity_level: 5,
      target_outcome: ["Força", "Estabilidade", "Potência"],
      suggested_sets: 3,
      suggested_reps: 6,
      suggested_rpe: "9-10",
      progression_suggestion: "Adicionar carga leve ou aumentar a velocidade da subida (explosão).",
      instruction_pt:
        "Equilibre-se em uma perna, estenda a outra à frente e desça o máximo possível com controle, mantendo o calcanhar de apoio no chão.",
      image_url: "/exercises/illustrations/agachamento-pistol.avif",
      indicated_pathologies: ["Lesão de LCA", "Atleta de Performance"],
      contraindicated_pathologies: [
        "Artrose",
        "Lesão de Menisco",
        "Fratura Recente",
        "Tendinopatia Patelar",
      ],
      precaution_level: "restricted",
      precaution_notes: "Requer excelente controle motor e mobilidade de tornozelo.",

      scientific_references: [
        {
          title: "Clinical Guidelines for Knee & Lower Limb Exercises",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-agachamento-parede",
    "Agachamento na Parede",
    "Wall Sit",
    ["cadeirinha", "isométrico de parede"],
    ["wall squat"],
    "Joelho",
    "Isométrico para fortalecimento de quadríceps.",
    "Isometric hold for quad strengthening.",
    {
      intensity_level: 1,
      target_outcome: ["Analgesia", "Estabilidade"],
      required_equipment: ["Parede"],
      suggested_sets: 3,
      suggested_reps: 45,
      suggested_duration_seconds: 45,
      suggested_rpe: "6-7",
      progression_suggestion: "Aumentar o tempo de sustentação ou realizar de forma unipodal.",
      instruction_pt:
        "Encoste as costas na parede e desça até que seus joelhos formem um ângulo de 90 graus. Mantenha a posição, sentindo o esforço nas coxas, sem deixar os joelhos ultrapassarem a ponta dos pés.",
      image_url: "/exercises/illustrations/agachamento-parede.avif",
      indicated_pathologies: [
        "Tendinopatia Patelar",
        "Síndrome Femoropatelar",
        "Pós-Operatório LCA",
      ],
      contraindicated_pathologies: ["Fratura Recente"],
      precaution_level: "safe",
      precaution_notes: "Pode ser usado para analgesia em tendinopatias.",

      scientific_references: [
        {
          title: "Clinical Guidelines for Knee & Lower Limb Exercises",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-afundo",
    "Afundo",
    "Lunge",
    ["avanço", "passada"],
    ["forward lunge"],
    "Joelho / Quadril",
    "Exercício funcional para membros inferiores com foco em quadríceps e estabilidade.",
    "Functional lower limb exercise focusing on quads and stability.",
    {
      intensity_level: 2,
      target_outcome: ["Força", "Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Segurar halteres ou progredir para Afundo Caminhando.",
      instruction_pt:
        "Dê um passo à frente e desça o quadril até que ambos os joelhos estejam em cerca de 90 graus. Mantenha o tronco ereto e o joelho da frente alinhado com o pé.",
      image_url: "/exercises/illustrations/afundo.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-afundo-lateral",
    "Afundo Lateral",
    "Lateral Lunge",
    ["avanço lateral"],
    ["side lunge"],
    "Joelho / Quadril",
    "Foco em adutores e estabilidade no plano frontal.",
    "Focus on adductors and frontal plane stability.",
    {
      intensity_level: 2,
      target_outcome: ["Força", "Mobilidade"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Segurar um halter à frente (posição Goblet) ou aumentar a amplitude.",
      instruction_pt:
        "Dê um passo largo para o lado, dobrando o joelho da perna que moveu enquanto mantém a outra esticada. Mantenha os pés apontados para frente.",
      image_url: "/exercises/illustrations/afundo-lateral.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-afundo-reverso",
    "Afundo Reverso",
    "Reverse Lunge",
    ["avanço reverso"],
    ["backward lunge"],
    "Joelho / Quadril",
    "Variação que costuma ser mais confortável para o joelho do que o afundo frontal.",
    "Lunge variation often more knee-friendly than forward lunge.",
    {
      intensity_level: 2,
      target_outcome: ["Força", "Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Segurar halteres ou realizar em uma superfície levemente instável.",
      instruction_pt:
        "Dê um passo para trás e desça o joelho de trás em direção ao chão, mantendo o peso na perna da frente e o tronco ereto.",
      image_url: "/exercises/illustrations/afundo-reverso.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-afundo-caminando",
    "Afundo Caminhando",
    "Walking Lunge",
    ["passada caminhando"],
    ["walking lunge"],
    "Joelho / Quadril",
    "Variação dinâmica do afundo para progressão funcional.",
    "Dynamic lunge variation for functional progression.",
    {
      intensity_level: 3,
      target_outcome: ["Força", "Cardio"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Segurar halteres ou aumentar a distância percorrida.",
      instruction_pt:
        "Realize afundos sucessivos alternando as pernas enquanto se desloca para frente, mantendo o controle do equilíbrio em cada passo.",
      image_url: "/exercises/illustrations/afundo-caminhando.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-leg-press",
    "Leg Press",
    "Leg Press",
    ["prensa de perna"],
    [],
    "Joelho / Quadril",
    "Fortalecimento global de MMII em cadeia fechada com carga controlada.",
    "Global lower limb strengthening in closed chain with controlled load.",
    {
      intensity_level: 2,
      target_outcome: ["Força"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Aumentar a carga gradualmente ou realizar de forma unipodal.",
      instruction_pt:
        "Posicione os pés na plataforma, empurre-a estendendo as pernas sem travar os joelhos e retorne de forma lenta e controlada.",
      image_url: "/exercises/illustrations/leg-press.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-cadeira-extensora",
    "Cadeira Extensora",
    "Leg Extension",
    ["extensora", "extensão de joelho"],
    ["knee extension", "quad extension"],
    "Joelho",
    "Isolamento de quadríceps em cadeia cinética aberta.",
    "Quadriceps isolation in open kinetic chain.",
    {
      intensity_level: 2,
      target_outcome: ["Força"],
      required_equipment: ["Banco/Cadeira"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Realizar de forma unipodal para isolar ainda mais cada membro ou utilizar isometria no topo.",
      instruction_pt:
        "Sente-se no aparelho e estenda os joelhos completamente contra a resistência, controlando a descida lenta.",
      image_url: "/exercises/illustrations/extensao-joelho-cadeira.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-cadeira-flexora",
    "Cadeira Flexora",
    "Leg Curl",
    ["flexora", "mesa flexora"],
    ["hamstring curl", "prone leg curl"],
    "Joelho",
    "Isolamento de isquiotibiais.",
    "Hamstring isolation.",
    {
      intensity_level: 2,
      target_outcome: ["Força"],
      required_equipment: ["Foam Roller", "Banco/Cadeira"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Realizar de forma unipodal para maior desafio ou focar na fase excêntrica.",
      instruction_pt:
        "Sente-se ou deite-se no aparelho e flexione os joelhos puxando o rolo em direção às coxas, controlando o retorno lento.",
      image_url: "/exercises/illustrations/flexao-joelho-cadeira.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-stiff",
    "Stiff",
    "Romanian Deadlift",
    ["levantamento terra romeno", "rdl"],
    ["rdl", "stiff leg deadlift"],
    "Posterior / Quadril",
    "Fortalecimento de cadeia posterior com foco em isquiotibiais e glúteos.",
    "Posterior chain strengthening focusing on hamstrings and glutes.",
    {
      intensity_level: 3,
      target_outcome: ["Força", "Mobilidade"],
      suggested_sets: 3,
      suggested_reps: 10,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Aumentar a carga gradualmente ou realizar com uma perna (Stiff Unilateral) para equilíbrio.",
      instruction_pt:
        "Com os joelhos levemente flexionados, desça o tronco mantendo as costas retas e empurrando o quadril para trás até sentir o alongamento atrás das coxas.",
      image_url: "/exercises/illustrations/deadlift_dumbbells.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-step-up",
    "Step-Up",
    "Step-Up",
    ["subida no step", "subida em degrau"],
    [],
    "Joelho / Quadril",
    "Exercício funcional de subida com foco em controle motor e força unipodal.",
    "Functional climbing exercise focusing on single leg strength.",
    {
      intensity_level: 3,
      target_outcome: ["Força", "Estabilidade"],
      required_equipment: ["Banco/Cadeira", "Step/Degrau"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Segurar halteres ou aumentar a altura do banco/degrau.",
      instruction_pt:
        "Coloque um pé sobre o banco ou degrau e suba, estendendo o joelho completamente. Desça de forma controlada, mantendo o alinhamento do joelho de apoio.",
      image_url: "/exercises/illustrations/step-up-frontal.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-step-down",
    "Step-Down",
    "Step-Down",
    ["descida do step", "step down excêntrico"],
    ["eccentric step-down"],
    "Joelho",
    "Exercício excêntrico para controle de valgo dinâmico.",
    "Eccentric exercise for dynamic valgus control.",
    {
      intensity_level: 3,
      target_outcome: ["Estabilidade", "Força"],
      required_equipment: ["Step/Degrau"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Aumentar a altura do degrau ou realizar sem apoio das mãos.",
      instruction_pt:
        "Em cima de um degrau, desça lentamente uma perna até tocar o calcanhar no chão, mantendo o joelho de apoio alinhado e sem deixar 'cair'.",
      image_url: "/exercises/illustrations/descida-controlada-de-degrau.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-nordico",
    "Nordic Hamstring",
    "Nordic Hamstring Curl",
    ["nórdico", "exercício nórdico"],
    ["nordic curl", "nhc"],
    "Posterior da Coxa",
    "Prevenção de lesões em isquiotibiais.",
    "Hamstring injury prevention exercise.",
    {
      intensity_level: 5,
      target_outcome: ["Força", "Potência"],
      suggested_sets: 3,
      suggested_reps: 6,
      suggested_rpe: "9-10",
      progression_suggestion:
        "Aumentar o tempo de descida (fase excêntrica) ou reduzir a assistência das mãos.",
      instruction_pt:
        "Ajoelhado com os calcanhares presos, desça o tronco o mais devagar possível, resistindo à queda com a parte de trás das coxas.",
      image_url: "/exercises/illustrations/nordic-hamstring-beginner.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-ponte-gluteo",
    "Ponte de Glúteo",
    "Glute Bridge",
    ["ponte", "elevação pélvica"],
    ["hip bridge", "bridge"],
    "Quadril / Glúteo",
    "Ativação de glúteo máximo e estabilidade lombo-pélvica.",
    "Glute max activation and lumbopelvic stability.",
    {
      intensity_level: 2,
      target_outcome: ["Força", "Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "7",
      progression_suggestion: "Progredir para Ponte Unilateral ou adicionar carga (Hip Thrust).",
      instruction_pt:
        "Deitado de costas with os joelhos dobrados, suba o quadril em direção ao teto apertando bem os glúteos. Mantenha os ombros relaxados no chão.",
      image_url: "/exercises/illustrations/ponte-gluteo.avif",

      indicated_pathologies: ["Artrose", "Síndrome do Piriforme", "Tendinopatia Glútea"],
      contraindicated_pathologies: ["Pós-Artroplastia Recente", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Quadril",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-hip-thrust",
    "Hip Thrust",
    "Hip Thrust",
    ["elevação de quadril com barra"],
    ["barbell hip thrust"],
    "Quadril / Glúteo",
    "O padrão-ouro para isolamento e fortalecimento de glúteo máximo.",
    "The gold standard for gluteus maximus isolation and strengthening.",
    {
      intensity_level: 4,
      target_outcome: ["Força", "Potência"],
      required_equipment: ["Banco/Cadeira"],
      suggested_sets: 3,
      suggested_reps: 10,
      suggested_rpe: "8-9",
      progression_suggestion: "Aumentar a carga gradualmente ou realizar de forma unipodal.",
      instruction_pt:
        "Apoie as escápulas em um banco, mantenha os pés no chão e empurre o quadril para cima até alinhar com o tronco, contraindo os glúteos no topo.",
      image_url: "/exercises/illustrations/elevacao-pelvica.avif",

      indicated_pathologies: ["Artrose", "Síndrome do Piriforme", "Tendinopatia Glútea"],
      contraindicated_pathologies: ["Pós-Artroplastia Recente", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Quadril",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-single-leg-bridge",
    "Ponte Unilateral",
    "Single Leg Bridge",
    ["ponte unipodal"],
    ["single leg glute bridge"],
    "Quadril / Glúteo",
    "Fortalecimento de cadeia posterior com foco em estabilidade pélvica unipodal.",
    "Posterior chain strengthening focusing on single-leg pelvic stability.",
    {
      intensity_level: 3,
      target_outcome: ["Força", "Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Aumentar o tempo de sustentação no topo ou realizar com o pé em superfície instável.",
      instruction_pt:
        "Deitado de costas, levante uma perna e empurre o quadril para cima usando apenas o calcanhar da perna que está no chão.",
      image_url: "/exercises/illustrations/ponte-unipodal.avif",

      indicated_pathologies: ["Artrose", "Síndrome do Piriforme", "Tendinopatia Glútea"],
      contraindicated_pathologies: ["Pós-Artroplastia Recente", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Quadril",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-leg-raise-lateral",
    "Abdução de Quadril Deitado",
    "Side-Lying Hip Abduction",
    ["elevação lateral deitado"],
    ["side lying leg raise", "clamshell leg raise"],
    "Quadril",
    "Fortalecimento do glúteo médio em cadeia cinética aberta.",
    "Gluteus medius strengthening in open kinetic chain.",
    {
      intensity_level: 2,
      target_outcome: ["Força", "Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Adicionar uma caneleira ou faixa elástica (miniband) nos tornozelos.",
      instruction_pt:
        "Deitado de lado com as pernas esticadas, levante a perna de cima lateralmente sem girar o quadril para trás.",
      image_url: "/exercises/illustrations/abducao-quadril-deitado.avif",

      indicated_pathologies: ["Artrose", "Síndrome do Piriforme", "Tendinopatia Glútea"],
      contraindicated_pathologies: ["Pós-Artroplastia Recente", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Quadril",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-clamshell",
    "Clamshell",
    "Clamshell",
    ["concha", "abertura de quadril"],
    [],
    "Quadril",
    "Fortalecimento de rotadores externos do quadril.",
    "Hip external rotator strengthening.",
    {
      intensity_level: 2,
      target_outcome: ["Força", "Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "7-8",
      progression_suggestion: "Adicionar uma faixa elástica (miniband) logo acima dos joelhos.",
      instruction_pt:
        "Deitado de lado com joelhos dobrados, mantenha os calcanhares juntos e abra o joelho de cima como uma concha.",
      image_url: "/exercises/illustrations/clamshell.avif",

      indicated_pathologies: ["Artrose", "Síndrome do Piriforme", "Tendinopatia Glútea"],
      contraindicated_pathologies: ["Pós-Artroplastia Recente", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Quadril",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-monster-walk",
    "Monster Walk",
    "Monster Walk",
    ["caminhada com faixa", "banda lateral", "caminhada do siri"],
    ["banded walk", "lateral band walk", "crab walk"],
    "Quadril",
    "Exercício dinâmico para ativação de abdutores de quadril em cadeia fechada.",
    "Dynamic exercise for hip abductor activation in closed chain.",
    {
      intensity_level: 3,
      target_outcome: ["Força", "Estabilidade"],
      required_equipment: ["Faixa Elástica"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Aumentar a resistência da faixa elástica ou descer para a posição de tornozelo.",
      instruction_pt:
        "Com uma faixa elástica nos tornozelos ou acima dos joelhos, dê passos para o lado mantendo uma posição de semi-agachamento e os joelhos afastados.",
      image_url: "/exercises/illustrations/caminhada-siri-miniband.png",

      indicated_pathologies: ["Artrose", "Síndrome do Piriforme", "Tendinopatia Glútea"],
      contraindicated_pathologies: ["Pós-Artroplastia Recente", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Quadril",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-kickback",
    "Extensão de Quadril",
    "Hip Extension Kickback",
    ["coice", "glute kickback"],
    ["donkey kick"],
    "Quadril / Glúteo",
    "Fortalecimento isolado do glúteo máximo.",
    "Isolated gluteus maximus strengthening.",
    {
      intensity_level: 2,
      target_outcome: ["Força"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Adicionar caneleira ou faixa elástica para aumentar a resistência.",
      instruction_pt:
        "Em quatro apoios, empurre o calcanhar em direção ao teto mantendo o joelho dobrado ou esticado, sem arquear a coluna lombar.",
      image_url: "/exercises/illustrations/extensao-quadril-quatro-apoios.avif",

      indicated_pathologies: ["Artrose", "Síndrome do Piriforme", "Tendinopatia Glútea"],
      contraindicated_pathologies: ["Pós-Artroplastia Recente", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Quadril",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-pant-em-pe",
    "Panturrilha em Pé",
    "Standing Calf Raise",
    ["elevação de panturrilha", "plantiflexão em carga"],
    ["heel raise", "calf raise"],
    "Tornozelo / Perna",
    "Fortalecimento do complexo gastrocnêmio-sóleo.",
    "Gastrocnemius-soleus complex strengthening.",
    {
      intensity_level: 2,
      target_outcome: ["Força"],
      required_equipment: ["Step/Degrau"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "7-8",
      progression_suggestion: "Realizar de forma unipodal ou adicionar carga (halteres).",
      instruction_pt:
        "Fique na ponta dos pés, subindo o máximo que puder, e desça lentamente. Pode ser feito no chão ou na borda de um degrau para maior amplitude.",
      image_url: "/exercises/illustrations/elevacao-de-panturrilha-em-pe.avif",

      indicated_pathologies: ["Entorse de Tornozelo", "Fascite Plantar", "Tendinopatia do Aquiles"],
      contraindicated_pathologies: ["Fratura Recente", "Ruptura Total do Aquiles"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Tornozelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-ankle-sprain",
        },
      ],
    },
  ),
  ex(
    "exd-pant-sentado",
    "Panturrilha Sentado",
    "Seated Calf Raise",
    ["sóleo sentado"],
    ["seated heel raise"],
    "Tornozelo / Perna",
    "Foco no fortalecimento isolado do músculo sóleo.",
    "Focused isolation strengthening of the soleus muscle.",
    {
      intensity_level: 2,
      target_outcome: ["Força"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "7-8",
      progression_suggestion: "Aumentar a carga sobre as coxas ou realizar de forma unipodal.",
      instruction_pt:
        "Sentado com os joelhos dobrados e carga sobre as coxas, fique na ponta dos pés e desça de forma controlada.",
      image_url: "/exercises/illustrations/elevacao-de-panturrilha-sentado.avif",

      indicated_pathologies: ["Entorse de Tornozelo", "Fascite Plantar", "Tendinopatia do Aquiles"],
      contraindicated_pathologies: ["Fratura Recente", "Ruptura Total do Aquiles"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Tornozelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-ankle-sprain",
        },
      ],
    },
  ),
  ex(
    "exd-tibial-ant",
    "Dorsiflexão Resistida",
    "Tibialis Anterior Raise",
    ["fortalecimento de tibial anterior", "tib raise"],
    ["tib bar raise", "dorsiflexion exercise"],
    "Tornozelo / Perna",
    "Fortalecimento do tibial anterior para estabilidade de tornozelo e prevenção de canelite.",
    "Tibialis anterior strengthening for ankle stability and shin splint prevention.",
    {
      intensity_level: 2,
      target_outcome: ["Força", "Estabilidade"],
      required_equipment: ["Parede"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Afastar mais os calcanhares da parede ou realizar de forma unipodal.",
      instruction_pt:
        "Encostado em uma parede com os calcanhares à frente, levante as pontas dos pés em direção às canelas e retorne devagar.",
      image_url: "/exercises/illustrations/tibial-anterior-fortalecimento.avif",

      indicated_pathologies: ["Entorse de Tornozelo", "Fascite Plantar", "Tendinopatia do Aquiles"],
      contraindicated_pathologies: ["Fratura Recente", "Ruptura Total do Aquiles"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Tornozelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-ankle-sprain",
        },
      ],
    },
  ),
  ex(
    "exd-inversao-tornozelo",
    "Inversão Resistida",
    "Resisted Inversion",
    ["inversão com faixa"],
    ["banded inversion"],
    "Tornozelo",
    "Fortalecimento do tibial posterior em inversão.",
    "Tibialis posterior strengthening in inversion.",
    {
      intensity_level: 2,
      target_outcome: ["Força", "Estabilidade"],
      required_equipment: ["Faixa Elástica"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "7-8",
      progression_suggestion: "Aumentar a resistência da faixa elástica.",
      instruction_pt:
        "Com uma faixa elástica presa no pé, puxe a planta do pé para dentro contra a resistência e retorne devagar.",
      image_url: "/exercises/illustrations/inversao-tornozelo-elastico.avif",

      indicated_pathologies: ["Entorse de Tornozelo", "Fascite Plantar", "Tendinopatia do Aquiles"],
      contraindicated_pathologies: ["Fratura Recente", "Ruptura Total do Aquiles"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Tornozelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-ankle-sprain",
        },
      ],
    },
  ),
  ex(
    "exd-eversao-tornozelo",
    "Eversão Resistida",
    "Resisted Eversion",
    ["eversão com faixa"],
    ["banded eversion"],
    "Tornozelo",
    "Fortalecimento dos fibulares (peroneais) para estabilidade lateral.",
    "Fibularis (peroneals) strengthening for lateral stability.",
    {
      intensity_level: 2,
      target_outcome: ["Força", "Estabilidade"],
      required_equipment: ["Faixa Elástica"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "7-8",
      progression_suggestion: "Aumentar a resistência da faixa elástica.",
      instruction_pt:
        "Com uma faixa elástica presa no pé, puxe a borda lateral do pé para fora contra a resistência.",
      image_url: "/exercises/illustrations/eversao-tornozelo-elastico.avif",

      indicated_pathologies: ["Entorse de Tornozelo", "Fascite Plantar", "Tendinopatia do Aquiles"],
      contraindicated_pathologies: ["Fratura Recente", "Ruptura Total do Aquiles"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Tornozelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-ankle-sprain",
        },
      ],
    },
  ),
  ex(
    "exd-apoio-unipodal",
    "Apoio Unipodal",
    "Single Leg Stance",
    ["equilíbrio unipodal", "apoio em um pé"],
    ["single leg balance", "one leg stand"],
    "Propriocepção",
    "Treino de equilíbrio estático e propriocepção.",
    "Static balance and proprioception training.",
    {
      intensity_level: 1,
      target_outcome: ["Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 30,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Fechar os olhos ou realizar sobre uma superfície instável (espuma/disco).",
      instruction_pt:
        "Fique em um pé só, mantendo a postura ereta e o quadril alinhado. Tente manter por 30 segundos ou conforme orientado.",
      image_url: "/exercises/illustrations/apoio-unipodal.avif",

      indicated_pathologies: ["Entorse de Tornozelo", "Fascite Plantar"],
      contraindicated_pathologies: ["Fratura Aguda", "Ruptura de Tendão"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Tornozelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-ankle-sprain",
        },
      ],
    },
  ),
  ex(
    "exd-bosu-balance",
    "Equilíbrio no BOSU",
    "BOSU Balance",
    ["bosu", "meia esfera"],
    [],
    "Propriocepção",
    "Treino de equilíbrio em superfície instável.",
    "Balance training on unstable surface.",
    {
      intensity_level: 3,
      target_outcome: ["Estabilidade"],
      required_equipment: ["BOSU"],
      suggested_sets: 3,
      suggested_reps: 30,
      suggested_rpe: "7-8",
      progression_suggestion: "Realizar de forma unipodal ou adicionar movimentos de braço.",
      instruction_pt:
        "Suba no BOSU (lado macio para cima) e tente manter o equilíbrio, mantendo os joelhos levemente flexionados.",
      image_url: "/exercises/illustrations/equilibrio-bosu.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-disco-proprioceptivo",
    "Disco Proprioceptivo",
    "Wobble Board",
    ["disco de equilíbrio", "disco instável"],
    ["balance disc", "wobble cushion"],
    "Propriocepção",
    "Treino de reações de equilíbrio e estabilidade de tornozelo.",
    "Balance reaction and ankle stability training.",
    {
      intensity_level: 2,
      target_outcome: ["Estabilidade"],
      required_equipment: ["Disco Proprioceptivo"],
      suggested_sets: 3,
      suggested_reps: 30,
      suggested_rpe: "7-8",
      progression_suggestion: "Realizar de forma unipodal ou fechar os olhos.",
      instruction_pt:
        "Fique em pé sobre o disco de equilíbrio e tente manter o centro, evitando que as bordas toquem o chão.",
      image_url: "/exercises/illustrations/disco-proprioceptivo.avif",

      indicated_pathologies: ["Entorse de Tornozelo", "Fascite Plantar"],
      contraindicated_pathologies: ["Fratura Aguda", "Ruptura de Tendão"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Tornozelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-ankle-sprain",
        },
      ],
    },
  ),
  ex(
    "exd-salto-unipodal",
    "Salto Unipodal",
    "Single Leg Hop",
    ["hop unilateral", "pulo em uma perna"],
    ["single leg hop", "hop for distance"],
    "Pliometria / RTS",
    "Treino de potência e controle de aterrissagem unipodal.",
    "Power training and single-leg landing control.",
    {
      intensity_level: 4,
      target_outcome: ["Potência", "Estabilidade"],
      suggested_sets: 4,
      suggested_reps: 12,
      suggested_rpe: "8-9",
      progression_suggestion:
        "Realizar saltos sobre obstáculos ou aumentar a distância e a complexidade do salto.",
      instruction_pt:
        "Salte para frente ou para cima com uma perna e amorteça a queda com o mesmo pé, mantendo o joelho alinhado e estável.",
      image_url: "/exercises/illustrations/salto-unipodal-aterrissagem.avif",
      indicated_pathologies: ["Lesão de LCA", "Entorse de Tornozelo"],
      contraindicated_pathologies: ["Fratura Recente", "Pós-Operatório LCA", "Artrose"],
      precaution_level: "restricted",
      precaution_notes: "Apenas em fases avançadas de reabilitação (RTS).",

      scientific_references: [
        {
          title: "Clinical Guidelines for Knee & Lower Limb Exercises",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-ativação-vmo",
    "Ativação de VMO",
    "VMO Activation",
    ["vasto medial oblíquo", "isometria de joelho"],
    ["vmo firing", "quad sets"],
    "Joelho",
    "Recrutamento do vasto medial oblíquo para estabilidade patelar.",
    "VMO recruitment for patellar stability.",
    {
      intensity_level: 1,
      target_outcome: ["Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Utilizar uma mini-band para resistir à adução e rotação interna durante a ativação.",
      instruction_pt:
        "Sente-se com as pernas esticadas. Tente 'empurrar' a parte de trás do joelho contra o chão, apertando bem o músculo da parte interna da coxa.",
      image_url: "/exercises/illustrations/ativacao-vmo-quad-set.avif",
      indicated_pathologies: ["Pós-Operatório LCA", "Síndrome Femoropatelar", "Artrose"],
      contraindicated_pathologies: [],
      precaution_level: "safe",
      precaution_notes: "Excelente para ganho de extensão de joelho inicial.",

      scientific_references: [
        {
          title: "Clinical Guidelines for Knee & Lower Limb Exercises",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-ponte-unilateral-isom",
    "Ponte Unilateral Isométrica",
    "Single Leg Isometric Bridge",
    ["ponte unipodal estática"],
    ["static sl bridge"],
    "Quadril",
    "Isometria de glúteo e isquiotibiais para estabilidade de quadril.",
    "Glute and hamstring isometry for hip stability.",
    {
      intensity_level: 3,
      target_outcome: ["Estabilidade", "Força"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Realizar com o calcanhar sobre uma superfície instável (BOSU ou espuma).",
      instruction_pt:
        "Mantenha a posição de ponte com apenas um pé no chão, mantendo o quadril nivelado e o core contraído.",
      image_url: "/exercises/illustrations/ponte-unilateral.avif",

      indicated_pathologies: ["Artrose", "Síndrome do Piriforme", "Tendinopatia Glútea"],
      contraindicated_pathologies: ["Pós-Artroplastia Recente", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Quadril",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
];

// ─── MEMBROS SUPERIORES ─────────────────────────────────────
const upperBody: PhysioDictionaryEntry[] = [
  ex(
    "exd-elevacao-lateral",
    "Elevação Lateral",
    "Lateral Raise",
    ["abdução de ombro com halter"],
    ["dumbbell lateral raise", "shoulder abduction"],
    "Ombro",
    "Fortalecimento de deltoide médio.",
    "Middle deltoid strengthening.",
    {
      intensity_level: 2,
      target_outcome: ["Força"],
      required_equipment: ["Halter"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Aumentar a carga ou realizar no plano da escápula (scaption).",
      instruction_pt:
        "Com halteres nas mãos, levante os braços lateralmente até a altura dos ombros, mantendo uma leve flexão nos cotovelos.",
      image_url: "/exercises/illustrations/elevacao-lateral-de-ombro-0-90.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Síndrome do Impacto"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-elevacao-frontal",
    "Elevação Frontal",
    "Front Raise",
    ["flexão de ombro"],
    ["shoulder flexion"],
    "Ombro",
    "Fortalecimento de deltoide anterior.",
    "Anterior deltoid strengthening.",
    {
      intensity_level: 2,
      target_outcome: ["Força"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Aumentar a carga ou alternar os braços.",
      instruction_pt:
        "Levante os braços à frente do corpo até a altura dos ombros, mantendo o tronco estável.",
      image_url: "/exercises/illustrations/elevacao-frontal-de-ombro.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Síndrome do Impacto"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-rot-ext-ombro",
    "Rotação Externa de Ombro",
    "Shoulder External Rotation",
    ["rotação externa com faixa", "re de ombro"],
    ["banded er", "sidelying er", "cable er"],
    "Ombro",
    "Fortalecimento do manguito rotador (infraespinhal e redondo menor).",
    "Rotator cuff strengthening (infraspinatus and teres minor).",
    {
      intensity_level: 2,
      target_outcome: ["Estabilidade", "Força"],
      required_equipment: ["Theraband", "Halter"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Aumentar a resistência da faixa ou realizar em posições mais desafiadoras (ex: 90/90).",
      instruction_pt:
        "Com o cotovelo junto ao corpo, puxe a faixa elástica para fora, rodando o ombro, e retorne devagar.",
      image_url: "/exercises/illustrations/rotacao-externa-ombro.avif",
      indicated_pathologies: [
        "Lesão de Manguito Rotador",
        "Instabilidade de Ombro",
        "Síndrome do Impacto",
      ],
      contraindicated_pathologies: ["Fratura Recente", "Capsulite Adesiva"],
      precaution_level: "safe",
      scientific_references: [
        {
          title:
            "Rotator cuff tendinopathy: a model for the development of effective rehabilitation",
          journal: "British Journal of Sports Medicine",
          year: 2017,
          evidence_level: "SystematicReview",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
          summary_pt:
            "Exercícios de rotação externa são fundamentais para o balanço muscular no manguito rotador.",
        },
      ],
    },
  ),
  ex(
    "exd-rot-int-ombro",
    "Rotação Interna de Ombro",
    "Shoulder Internal Rotation",
    ["rotação interna com faixa", "ri de ombro"],
    ["banded ir", "cable ir"],
    "Ombro",
    "Fortalecimento do subescapular.",
    "Subscapularis strengthening.",
    {
      intensity_level: 2,
      target_outcome: ["Força", "Estabilidade"],
      required_equipment: ["Faixa Elástica"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Aumentar a resistência da faixa ou variar a velocidade do movimento.",
      instruction_pt:
        "Com o cotovelo junto ao corpo, puxe a faixa elástica em direção ao abdômen, rodando o ombro para dentro.",
      image_url: "/exercises/illustrations/rotacao-interna-ombro.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Síndrome do Impacto"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-full-can",
    "Full Can",
    "Full Can Exercise",
    ["elevação no plano da escápula"],
    ["scaption", "scapular plane elevation"],
    "Ombro",
    "Exercício seguro para fortalecimento de supraespinhal.",
    "Safe exercise for supraspinatus strengthening.",
    {
      intensity_level: 2,
      target_outcome: ["Força", "Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Aumentar a carga ou o tempo sob tensão.",
      instruction_pt:
        "Com os polegares virados para cima, levante os braços em um ângulo de 30 graus à frente do corpo (plano da escápula) até a altura dos ombros.",
      image_url: "/exercises/illustrations/full-can.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Síndrome do Impacto"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-crucifixo-reverso",
    "Crucifixo Reverso",
    "Reverse Fly",
    ["voador reverso", "posterior de ombro"],
    ["rear delt fly", "bent over reverse fly"],
    "Ombro",
    "Fortalecimento de deltoide posterior e romboides.",
    "Rear deltoid and rhomboid strengthening.",
    {
      intensity_level: 2,
      target_outcome: ["Força", "Estabilidade"],
      required_equipment: ["Faixa Elástica"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Aumentar a resistência da faixa ou realizar em um banco inclinado com halteres.",
      instruction_pt:
        "Com o tronco inclinado ou em pé com faixa elástica, abra os braços para trás aproximando as escápulas.",
      image_url: "/exercises/illustrations/crucifixo-reverso.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Síndrome do Impacto"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-pendular-codman",
    "Exercício Pendular de Codman",
    "Codman Pendulum Exercise",
    ["pendular", "exercício de codman"],
    ["pendulum exercise"],
    "Ombro",
    "Mobilização passiva de ombro para fase inicial de reabilitação.",
    "Passive shoulder mobilization for early rehabilitation.",
    {
      intensity_level: 1,
      target_outcome: ["Mobilidade", "Analgesia"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Adicionar um peso leve (halter de 1kg) para aumentar a tração na articulação.",
      instruction_pt:
        "Incline o corpo para frente apoiando em uma mesa e deixe o braço afetado pendurado. Faça círculos suaves e movimentos de balanço.",
      image_url: "/exercises/illustrations/codman-pendular.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Síndrome do Impacto"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-wall-slides",
    "Deslizamento na Parede",
    "Wall Slides",
    ["wall angel", "slide na parede"],
    ["wall angel", "wall slide"],
    "Ombro / Escápula",
    "Treino de controle escapular e mobilidade torácica.",
    "Scapular control and thoracic mobility training.",
    {
      intensity_level: 2,
      target_outcome: ["Mobilidade", "Estabilidade"],
      required_equipment: ["Parede"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Realizar com uma faixa elástica em torno dos punhos para maior ativação dos rotadores.",
      instruction_pt:
        "Encoste as costas e os braços na parede em posição de 'U' e deslize-os para cima e para baixo sem perder o contato com a parede.",
      image_url: "/exercises/illustrations/wall-angels.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Síndrome do Impacto"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-serratus-punch",
    "Serrátil Punch",
    "Serratus Punch",
    ["protração de escápula", "push plus"],
    ["push up plus", "scapular protraction"],
    "Escápula",
    "Ativação do serrátil anterior para estabilidade escapular.",
    "Serratus anterior activation for scapular stability.",
    {
      intensity_level: 2,
      target_outcome: ["Estabilidade"],
      required_equipment: ["Parede"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Realizar no chão (posição de flexão) progredindo para o 'Push-up Plus'.",
      instruction_pt:
        "Deitado de costas ou contra a parede, empurre as mãos para frente como se quisesse afastar as escápulas da coluna, sem dobrar os cotovelos.",
      image_url: "/exercises/illustrations/serratus-punch.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Discinesia Escapular"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-retracão-escapular",
    "Retração Escapular",
    "Scapular Retraction",
    ["adução de escápulas", "squeeze"],
    ["scapular squeeze", "band pull apart"],
    "Escápula",
    "Exercício para fortalecimento dos retratores da escápula (romboides e trapézio médio).",
    "Scapular retractor strengthening (rhomboids and middle trapezius).",
    {
      intensity_level: 2,
      target_outcome: ["Estabilidade", "Força"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Segurar a contração por 5-10 segundos ou utilizar uma faixa elástica para resistência.",
      instruction_pt:
        "Puxe os ombros para trás, tentando 'esmagar' uma uva imaginária entre as escápulas, mantendo os ombros baixos.",
      image_url: "/exercises/illustrations/retracao-escapular.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Discinesia Escapular"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-rosca-biceps",
    "Rosca Bíceps",
    "Bicep Curl",
    ["rosca direta", "curl de bíceps"],
    ["biceps curl", "dumbbell curl", "barbell curl"],
    "Cotovelo / Braço",
    "Fortalecimento isolado do bíceps braquial.",
    "Isolated biceps brachii strengthening.",
    {
      intensity_level: 2,
      target_outcome: ["Força"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Aumentar a carga ou utilizar uma barra para maior estabilidade.",
      instruction_pt:
        "Com os braços estendidos ao lado do corpo, dobre os cotovelos trazendo o peso em direção aos ombros e retorne devagar.",
      image_url: "/exercises/illustrations/bicep-curl-alternado.avif",

      indicated_pathologies: ["Epicondilite Lateral", "Epicondilite Medial"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Cotovelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-extensao-triceps",
    "Extensão de Tríceps",
    "Triceps Extension",
    ["tríceps testa", "extensão overhead"],
    ["skull crusher", "overhead tricep extension"],
    "Cotovelo / Braço",
    "Fortalecimento isolado do tríceps braquial.",
    "Isolated triceps brachii strengthening.",
    {
      intensity_level: 2,
      target_outcome: ["Força"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Aumentar a carga ou realizar em pé com polia (tríceps corda).",
      instruction_pt:
        "Estenda o braço sobre a cabeça e dobre o cotovelo levando a mão atrás da nuca, depois estenda-o completamente para cima.",
      image_url: "/exercises/illustrations/extensao-de-cotovelo-com-garrafa.avif",

      indicated_pathologies: ["Epicondilite Lateral", "Epicondilite Medial"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Cotovelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-flexao-punho",
    "Flexão de Punho",
    "Wrist Curl",
    ["rosca de punho", "flexor de punho"],
    ["wrist flexion"],
    "Antebraço",
    "Fortalecimento dos flexores do punho.",
    "Wrist flexor strengthening.",
    {
      intensity_level: 2,
      target_outcome: ["Força"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Aumentar a carga ou o número de repetições.",
      instruction_pt:
        "Com o antebraço apoiado e a palma da mão para cima, dobre o punho trazendo o peso para cima e retorne devagar.",
      image_url: "/exercises/illustrations/flexao-punho.avif",

      indicated_pathologies: ["Epicondilite Lateral", "Epicondilite Medial"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Cotovelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-extensao-punho",
    "Extensão de Punho",
    "Reverse Wrist Curl",
    ["extensor de punho"],
    ["wrist extension"],
    "Antebraço",
    "Fortalecimento dos extensores do punho.",
    "Wrist extensor strengthening.",
    {
      intensity_level: 2,
      target_outcome: ["Força"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Aumentar a carga ou o número de repetições.",
      instruction_pt:
        "Com o antebraço apoiado e a palma da mão para baixo, levante as costas da mão em direção ao teto e retorne devagar.",
      image_url: "/exercises/illustrations/extensao-punho.avif",

      indicated_pathologies: ["Epicondilite Lateral", "Epicondilite Medial"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Cotovelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-supinacao-pronacao",
    "Supinação e Pronação",
    "Supination and Pronation",
    ["giro de antebraço"],
    ["forearm rotation"],
    "Antebraço",
    "Exercício para mobilidade e força rotacional do antebraço.",
    "Forearm rotational mobility and strength exercise.",
    {
      intensity_level: 2,
      target_outcome: ["Mobilidade", "Força"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Segurar o peso por uma das extremidades para aumentar o braço de alavanca.",
      instruction_pt:
        "Segurando um peso (ou martelo), rode o antebraço para fora (palma para cima) e para dentro (palma para baixo) com controle.",
      image_url: "/exercises/illustrations/supinacao-pronacao-antibraco.avif",

      indicated_pathologies: ["Epicondilite Lateral", "Epicondilite Medial"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Cotovelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-flexbar-tyler",
    "Tyler Twist",
    "Tyler Twist",
    ["flexbar", "excêntrico de punho"],
    ["flexbar exercise", "reverse tyler twist"],
    "Cotovelo",
    "Exercício excêntrico para epicondilite lateral.",
    "Eccentric exercise for lateral epicondylitis.",
    {
      intensity_level: 3,
      target_outcome: ["Força"],
      required_equipment: ["Barra"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Utilizar uma FlexBar de maior resistência (cores mais escuras).",
      instruction_pt:
        "Segurando uma barra flexível (FlexBar), realize a torção com a mão não afetada e controle o desenrolar com a mão afetada.",
      image_url: "/exercises/illustrations/tyler-twist.avif",

      indicated_pathologies: ["Epicondilite Lateral", "Epicondilite Medial"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Cotovelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-grip-strengthening",
    "Fortalecimento de Preensão",
    "Grip Strengthening",
    ["fortalecimento de mão", "aperto de mão"],
    ["hand grip", "grip training"],
    "Mão",
    "Fortalecimento da força de preensão manual.",
    "Hand grip strength strengthening.",
    {
      intensity_level: 2,
      target_outcome: ["Força"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Utilizar hand-grips com molas de maior tensão ou realizar a preensão sustentada por mais tempo.",
      instruction_pt:
        "Aperte uma bolinha de borracha ou um hand-grip com força máxima e solte lentamente.",
      image_url: "/exercises/illustrations/fortalecimento-preensao-bolinha.avif",

      indicated_pathologies: ["Síndrome do Túnel do Carpo", "Tendinopatia de Punho"],
      contraindicated_pathologies: ["Fratura Recente", "Luxação Aguda"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Punho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-cts",
        },
      ],
    },
  ),
  ex(
    "exd-finger-extension",
    "Extensão de Dedos",
    "Finger Extension",
    ["extensão com elástico"],
    ["rubber band finger extension"],
    "Mão",
    "Fortalecimento dos extensores de dedos e intrínsecos da mão.",
    "Finger extensor and hand intrinsics strengthening.",
    {
      intensity_level: 1,
      target_outcome: ["Força"],
      required_equipment: ["Faixa Elástica"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Utilizar elásticos mais grossos ou aumentar o tempo de sustentação na abertura.",
      instruction_pt:
        "Coloque um elástico ao redor dos dedos e tente abri-los contra a resistência do elástico.",
      image_url: "/exercises/illustrations/extensao-dedos-elastico.avif",

      indicated_pathologies: ["Síndrome do Túnel do Carpo", "Tendinopatia de Punho"],
      contraindicated_pathologies: ["Fratura Recente", "Luxação Aguda"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Punho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-cts",
        },
      ],
    },
  ),
  ex(
    "exd-spanish-squat",
    "Agachamento Espanhol",
    "Spanish Squat",
    ["agachamento com elastico atrás do joelho"],
    ["isometric squat with band"],
    "Joelho",
    "Agachamento isométrico para tendinopatia patelar.",
    "Isometric squat for patellar tendinopathy.",
    {
      intensity_level: 3,
      target_outcome: ["Analgesia", "Força"],
      required_equipment: ["Faixa Elástica"],
      suggested_sets: 3,
      suggested_reps: 45,
      suggested_rpe: "7-8",
      progression_suggestion: "Aumentar o tempo sob tensão.",
      instruction_pt:
        "Com um elástico forte atrás dos joelhos, realize um agachamento mantendo o tronco ereto.",
      image_url: "/exercises/illustrations/spanish-squat.avif",
    },
  ),
  ex(
    "exd-copenhagen-lvl1",
    "Copenhagen Adduction (Nível 1)",
    "Copenhagen Adduction (Level 1)",
    ["aducao copenhagen"],
    ["adductor bridge"],
    "Quadril",
    "Fortalecimento de adutores para prevenção de pubalgia.",
    "Adductor strengthening for pubalgia prevention.",
    {
      intensity_level: 4,
      target_outcome: ["Força", "Prevenção"],
      required_equipment: ["Banco/Cadeira"],
      suggested_sets: 3,
      suggested_reps: 8,
      suggested_rpe: "8-9",
      progression_suggestion: "Progredir para apoio no tornozelo (Nível 2).",
      instruction_pt:
        "Apoie o joelho de cima em um banco e eleve o corpo, aproximando a perna de baixo.",
      image_url: "/exercises/illustrations/copenhagen-adduction.avif",
    },
  ),
];

// ─── CORE E COLUNA ─────────────────────────────────────
const coreSpine: PhysioDictionaryEntry[] = [
  ex(
    "exd-prancha-ventral",
    "Prancha Ventral",
    "Front Plank",
    ["prancha abdominal", "prancha isométrica"],
    ["plank", "forearm plank"],
    "Core",
    "Estabilização isométrica do core.",
    "Isometric core stabilization.",
    {
      intensity_level: 3,
      target_outcome: ["Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 30,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Aumentar o tempo de sustentação ou realizar movimentos de pernas (marcha em prancha).",
      instruction_pt:
        "Apoie os antebraços e as pontas dos pés no chão, mantenha o corpo alinhado como uma tábua, contraindo abdômen e glúteos.",
      image_url: "/exercises/illustrations/prancha-frontal.avif",

      indicated_pathologies: ["Entorse de Tornozelo", "Fascite Plantar"],
      contraindicated_pathologies: ["Fratura Aguda", "Ruptura de Tendão"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Tornozelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-ankle-sprain",
        },
      ],
    },
  ),
  ex(
    "exd-prancha-lateral",
    "Prancha Lateral",
    "Side Plank",
    [],
    [],
    "Core",
    "Estabilização do core com foco nos oblíquos e glúteo médio.",
    "Core stabilization focusing on obliques and gluteus medius.",
    {
      intensity_level: 3,
      target_outcome: ["Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 30,
      suggested_rpe: "7-8",
      progression_suggestion: "Aumentar o tempo ou realizar com uma perna elevada.",
      instruction_pt:
        "Deitado de lado, apoie o antebraço e levante o quadril do chão, mantendo uma linha reta dos pés à cabeça.",
      image_url: "/exercises/illustrations/prancha-lateral.avif",

      indicated_pathologies: ["Entorse de Tornozelo", "Fascite Plantar"],
      contraindicated_pathologies: ["Fratura Aguda", "Ruptura de Tendão"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Tornozelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-ankle-sprain",
        },
      ],
    },
  ),
  ex(
    "exd-prancha-toque-ombro",
    "Prancha com Toque no Ombro",
    "Shoulder Tap Plank",
    ["prancha com toque", "toque no ombro"],
    ["shoulder taps", "high plank taps"],
    "Core",
    "Estabilização dinâmica do core com componente anti-rotacional.",
    "Dynamic core stabilization with anti-rotational component.",
    {
      intensity_level: 3,
      target_outcome: ["Estabilidade", "Força"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Aumentar a velocidade ou reduzir a base dos pés.",
      instruction_pt:
        "Em posição de prancha alta, toque o ombro oposto com uma das mãos, mantendo o quadril o mais imóvel possível.",
      image_url: "/exercises/illustrations/prancha-toque-ombro.png",
      indicated_pathologies: ["Estabilidade de Core", "Reabilitação de Ombro"],
      contraindicated_pathologies: ["Instabilidade Aguda de Ombro"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Core Stability Guidelines",
          year: 2024,
          evidence_level: "Consensus",
        },
      ],
    },
  ),
  ex(
    "exd-dead-bug",
    "Dead Bug",
    "Dead Bug",
    [],
    [],
    "Core",
    "Dissociação de membros com estabilização lombar.",
    "Limb dissociation with lumbar stabilization.",
    {
      intensity_level: 2,
      target_outcome: ["Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Aumentar a velocidade do movimento ou realizar com os olhos fechados.",
      instruction_pt:
        "Deitado de costas, levante braços e pernas. Desça o braço e a perna opostos lentamente sem deixar a coluna lombar sair do chão.",
      image_url: "/exercises/illustrations/dead-bug.avif",

      indicated_pathologies: ["Lombalgia", "Hérnia de Disco", "Cervicalgia"],
      contraindicated_pathologies: ["Estenose Severa", "Fratura Vertebral"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Coluna",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-lbp-2021",
        },
      ],
    },
  ),
  ex(
    "exd-bird-dog",
    "Bird Dog",
    "Bird Dog",
    ["cachorro-pássaro", "quadrúpede"],
    ["quadruped arm-leg raise"],
    "Core",
    "Estabilização do core em quatro apoios com foco em paravertebrais e glúteos.",
    "Core stabilization in quadruped position focusing on paraspinals and glutes.",
    {
      intensity_level: 2,
      target_outcome: ["Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Desenhar pequenos círculos com o braço/perna estendidos ou realizar sobre superfície instável.",
      instruction_pt:
        "Em quatro apoios, estenda o braço e a perna opostos simultaneamente, mantendo a coluna neutra e o quadril nivelado.",
      image_url: "/exercises/illustrations/bird-dog.avif",

      indicated_pathologies: ["Lombalgia", "Hérnia de Disco", "Cervicalgia"],
      contraindicated_pathologies: ["Estenose Severa", "Fratura Vertebral"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Coluna",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-lbp-2021",
        },
      ],
    },
  ),
  ex(
    "exd-pallof-press",
    "Pallof Press",
    "Pallof Press",
    ["anti-rotação"],
    ["anti-rotation press"],
    "Core",
    "Exercício de anti-rotação para estabilidade lombo-pélvica profunda.",
    "Anti-rotation exercise for deep lumbopelvic stability.",
    {
      intensity_level: 3,
      target_outcome: ["Estabilidade"],
      required_equipment: ["Faixa Elástica"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Aumentar a resistência da faixa ou realizar em apoio unipodal.",
      instruction_pt:
        "Em pé de lado para a polia ou faixa, segure o puxador com as duas mãos e estenda os braços à frente, resistindo à força que tenta girar seu tronco.",
      image_url: "/exercises/illustrations/pallof-press.avif",

      indicated_pathologies: ["Entorse de Tornozelo", "Fascite Plantar"],
      contraindicated_pathologies: ["Fratura Aguda", "Ruptura de Tendão"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Tornozelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-ankle-sprain",
        },
      ],
    },
  ),
  ex(
    "exd-stir-the-pot",
    "Stir the Pot",
    "Stir the Pot",
    ["mexer a panela na bola"],
    [],
    "Core",
    "Estabilização dinâmica avançada do core em base instável.",
    "Advanced dynamic core stabilization on unstable base.",
    {
      intensity_level: 5,
      target_outcome: ["Estabilidade"],
      required_equipment: ["Bola Suíça"],
      suggested_sets: 4,
      suggested_reps: 8,
      suggested_rpe: "9",
      progression_suggestion:
        "Aumentar o diâmetro dos círculos ou realizar com as pernas mais próximas uma da outra.",
      instruction_pt:
        "Em posição de prancha com os antebraços sobre uma bola suíça, realize pequenos círculos com os braços mantendo o tronco imóvel.",
      image_url: "/exercises/illustrations/stir-the-pot.avif",

      indicated_pathologies: ["Lombalgia", "Hérnia de Disco", "Cervicalgia"],
      contraindicated_pathologies: ["Estenose Severa", "Fratura Vertebral"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Coluna",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-lbp-2021",
        },
      ],
    },
  ),
  ex(
    "exd-abdominal-crunch",
    "Abdominal",
    "Crunch",
    ["abdominal parcial", "crunch"],
    ["sit-up", "curl-up"],
    "Core",
    "Fortalecimento do reto abdominal com foco em flexão torácica.",
    "Rectus abdominis strengthening focusing on thoracic flexion.",
    {
      intensity_level: 2,
      target_outcome: ["Força"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Segurar um peso no peito ou realizar com as pernas elevadas.",
      instruction_pt:
        "Deitado de costas, levante levemente os ombros do chão contraindo o abdômen, mantendo a lombar apoiada.",
      image_url: "/exercises/illustrations/abdominal-crupeado.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Discinesia Escapular"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-abdominal-reverso",
    "Abdominal Reverso",
    "Reverse Crunch",
    [],
    [],
    "Core",
    "Foco na porção infra-abdominal e controle pélvico.",
    "Focus on lower abs and pelvic control.",
    {
      intensity_level: 2,
      target_outcome: ["Força", "Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Realizar com as pernas estendidas (Leg Raise) ou adicionar caneleiras.",
      instruction_pt:
        "Deitado de costas, traga os joelhos em direção ao peito, levantando levemente o quadril do chão, e retorne de forma controlada.",
      image_url: "/exercises/illustrations/abdominal-reverso.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Discinesia Escapular"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-bicycle-crunch",
    "Abdominal Bicicleta",
    "Bicycle Crunch",
    ["bicicleta", "abdominal cruzado"],
    ["bicycle"],
    "Core",
    "Fortalecimento de oblíquos e reto abdominal em padrão dinâmico.",
    "Oblique and rectus abdominis strengthening in dynamic pattern.",
    {
      intensity_level: 3,
      target_outcome: ["Força"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Aumentar a velocidade do movimento ou estender completamente as pernas.",
      instruction_pt:
        "Deitado de costas, realize movimentos de pedalada com as pernas enquanto aproxima o cotovelo oposto do joelho que sobe.",
      image_url: "/exercises/illustrations/abdominal-bicicleta.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-russian-twist",
    "Giro Russo",
    "Russian Twist",
    ["rotação de tronco sentado"],
    ["seated trunk rotation"],
    "Core",
    "Fortalecimento de oblíquos e controle rotacional.",
    "Oblique strengthening and rotational control.",
    {
      intensity_level: 3,
      target_outcome: ["Força", "Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Segurar uma medicine ball ou aumentar a inclinação do tronco para trás.",
      instruction_pt:
        "Sentado com os joelhos dobrados e pés levemente fora do chão, gire o tronco de um lado para o outro tocando as mãos no solo.",
      image_url: "/exercises/illustrations/rotacao-tronco-sentado.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-leg-raise",
    "Elevação de Pernas",
    "Leg Raise",
    ["elevação de membros inferiores"],
    ["hanging leg raise", "lying leg raise"],
    "Core",
    "Fortalecimento da porção inferior do reto abdominal e flexores de quadril.",
    "Lower rectus abdominis and hip flexor strengthening.",
    {
      intensity_level: 3,
      target_outcome: ["Força"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Realizar pendurado em uma barra (Hanging Leg Raise) ou adicionar caneleiras.",
      instruction_pt:
        "Deitado de costas, levante as pernas estendidas até 90 graus e desça-as devagar sem encostar no chão.",
      image_url: "/exercises/illustrations/elevacao-pernas.avif",

      indicated_pathologies: ["Lombalgia", "Hérnia de Disco", "Cervicalgia"],
      contraindicated_pathologies: ["Estenose Severa", "Fratura Vertebral"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Coluna",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-lbp-2021",
        },
      ],
    },
  ),
  ex(
    "exd-cat-cow",
    "Gato e Vaca",
    "Cat-Cow",
    ["gato-camelo", "flexão-extensão da coluna"],
    ["cat camel", "spinal flexion-extension"],
    "Coluna",
    "Mobilidade da coluna em posição quadrúpede.",
    "Spinal mobility in quadruped position.",
    {
      intensity_level: 1,
      target_outcome: ["Mobilidade"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Sincronizar o movimento com a respiração profunda para maior relaxamento.",
      instruction_pt:
        "Em quatro apoios, alterne entre arredondar as costas para cima (gato) e arqueá-las para baixo (camelo) de forma suave.",
      image_url: "/exercises/illustrations/cat-cow-gato-camelo.avif",

      indicated_pathologies: ["Lombalgia", "Hérnia de Disco", "Cervicalgia"],
      contraindicated_pathologies: ["Estenose Severa", "Fratura Vertebral"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Coluna",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-lbp-2021",
        },
      ],
    },
  ),
  ex(
    "exd-superman",
    "Superman",
    "Superman",
    ["extensão de tronco", "hiperextensão no solo"],
    ["back extension", "prone superman"],
    "Coluna",
    "Fortalecimento de eretores da espinha e glúteos.",
    "Strengthening of spinal erectors and glutes.",
    {
      intensity_level: 2,
      target_outcome: ["Força", "Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Segurar a posição elevada por 3-5 segundos ou realizar alternadamente (perdigueiro no solo).",
      instruction_pt:
        "Deitado de bruços, levante braços e pernas simultaneamente do chão, mantendo o olhar para baixo.",
      image_url: "/exercises/illustrations/cobra-prona.avif",

      indicated_pathologies: ["Lombalgia", "Hérnia de Disco", "Cervicalgia"],
      contraindicated_pathologies: ["Estenose Severa", "Fratura Vertebral"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Coluna",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-lbp-2021",
        },
      ],
    },
  ),
  ex(
    "exd-extensao-lombar",
    "Extensão Lombar",
    "Back Extension",
    ["hiperextensão", "extensão no romano"],
    ["hyperextension", "roman chair"],
    "Coluna",
    "Fortalecimento da musculatura paravertebral lombar.",
    "Strengthening of the lumbar paraspinal musculature.",
    {
      intensity_level: 3,
      target_outcome: ["Força"],
      required_equipment: ["Bola Suíça", "Banco/Cadeira"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Segurar uma carga no peito ou aumentar o tempo sob tensão na descida.",
      instruction_pt:
        "Sentado ou deitado sobre uma bola/banco, realize a extensão do tronco para trás de forma controlada.",
      image_url: "/exercises/illustrations/extensao-lombar-bola.avif",

      indicated_pathologies: ["Lombalgia", "Hérnia de Disco", "Cervicalgia"],
      contraindicated_pathologies: ["Estenose Severa", "Fratura Vertebral"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Coluna",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-lbp-2021",
        },
      ],
    },
  ),
  ex(
    "exd-child-pose",
    "Postura da Criança",
    "Child's Pose",
    ["posição de oração", "repouso"],
    ["prayer stretch"],
    "Coluna",
    "Alongamento de eretores e relaxamento da coluna.",
    "Erector spinae stretch and spinal relaxation.",
    {
      intensity_level: 1,
      target_outcome: ["Mobilidade", "Relaxamento"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Caminhar com as mãos para os lados para alongar a musculatura lateral do tronco.",
      instruction_pt:
        "Ajoelhado, sente sobre os calcanhares e incline o corpo para frente, esticando os braços no chão à frente.",
      image_url: "/exercises/illustrations/postura-crianca.avif",

      indicated_pathologies: ["Lombalgia", "Hérnia de Disco", "Cervicalgia"],
      contraindicated_pathologies: ["Estenose Severa", "Fratura Vertebral"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Coluna",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-lbp-2021",
        },
      ],
    },
  ),
  ex(
    "exd-mckenzie",
    "Extensão de McKenzie",
    "McKenzie Extension",
    ["mckenzie", "press up", "extensao de tronco", "cobra"],
    ["prone press-up", "mckenzie exercise"],
    "Coluna",
    "Protocolo de centralização para hérnia de disco.",
    "Centralization protocol for disc herniation.",
    {
      intensity_level: 1,
      target_outcome: ["Mobilidade", "Analgesia"],
      required_equipment: ["Disco Proprioceptivo"],
      suggested_sets: 2,
      suggested_reps: 10,
      suggested_rpe: "Confortável",
      progression_suggestion:
        "Realizar a extensão total com os braços esticados (Cobra Pose) se não houver dor periférica.",
      instruction_pt:
        "Deitado de barriga para baixo, use as mãos para empurrar o tronco para cima, mantendo o quadril relaxado no chão. Sinta o alívio na coluna e retorne devagar.",
      image_url: "/exercises/illustrations/extensao-tronco-cobra.png",

      indicated_pathologies: ["Lombalgia", "Hérnia de Disco", "Cervicalgia"],
      contraindicated_pathologies: ["Estenose Severa", "Fratura Vertebral"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Coluna",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-lbp-2021",
        },
      ],
    },
  ),
  ex(
    "exd-flexao-williams",
    "Flexão de Williams",
    "Williams Flexion Exercise",
    ["williams", "exercícios de williams"],
    ["williams exercise"],
    "Coluna",
    "Protocolo de exercícios para redução de hiperlordose e dor lombar.",
    "Exercise protocol for reducing hyperlordosis and low back pain.",
    {
      intensity_level: 1,
      target_outcome: ["Mobilidade", "Analgesia"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Realizar a báscula pélvica associada para maior controle da lordose.",
      instruction_pt:
        "Deitado de costas, abrace os dois joelhos contra o peito e mantenha a posição para alongar a região lombar.",
      image_url: "/exercises/illustrations/flexao-williams.avif",

      indicated_pathologies: ["Lombalgia", "Hérnia de Disco", "Cervicalgia"],
      contraindicated_pathologies: ["Estenose Severa", "Fratura Vertebral"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Coluna",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-lbp-2021",
        },
      ],
    },
  ),
  ex(
    "exd-rotacao-tronco",
    "Rotação de Tronco",
    "Trunk Rotation",
    ["rotação torácica", "open book"],
    ["thoracic rotation", "open book stretch"],
    "Coluna Torácica",
    "Melhora da mobilidade rotacional da coluna torácica.",
    "Improving rotational mobility of the thoracic spine.",
    {
      intensity_level: 1,
      target_outcome: ["Mobilidade"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Acompanhar o movimento da mão com o olhar para aumentar a amplitude cervical.",
      instruction_pt:
        "Deitado de lado with os joelhos dobrados, abra o braço de cima para o lado oposto, tentando encostar o ombro no chão.",
      image_url: "/exercises/illustrations/mobilidade-toracica-open-book.png",

      indicated_pathologies: ["Lombalgia", "Hérnia de Disco", "Cervicalgia"],
      contraindicated_pathologies: ["Estenose Severa", "Fratura Vertebral"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretriz Clínica para Coluna",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-lbp-2021",
        },
      ],
    },
  ),
  ex(
    "exd-chin-tuck",
    "Retração Cervical",
    "Chin Tuck",
    ["retração do queixo", "chin tuck"],
    ["cervical retraction", "deep neck flexor"],
    "Cervical",
    "Ativação de flexores cervicais profundos.",
    "Deep cervical flexor activation.",
    {
      intensity_level: 1,
      target_outcome: ["Estabilidade", "Força"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "4-5",
      progression_suggestion: "Manter a retração e realizar inclinação ou rotação lateral.",
      instruction_pt:
        "Leve o queixo para trás, como se quisesse fazer uma 'papada', sem inclinar a cabeça para baixo ou para cima.",
      image_url: "/exercises/illustrations/retracao-cervical.avif",

      indicated_pathologies: ["Cervicalgia", "Tensão Muscular"],
      contraindicated_pathologies: ["Estenose Cervical Severa", "Hérnia Discal Cervical Aguda"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Pescoço",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-neck-pain",
        },
      ],
    },
  ),
  ex(
    "exd-retração-cervical-isometrica",
    "Isométrico Cervical",
    "Cervical Isometric",
    ["isométrico de pescoço"],
    ["neck isometric"],
    "Cervical",
    "Fortalecimento isométrico da musculatura cervical.",
    "Isometric strengthening of the cervical musculature.",
    {
      intensity_level: 2,
      target_outcome: ["Força", "Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Utilizar uma bola macia contra a parede para maior desafio de estabilidade.",
      instruction_pt:
        "Coloque a mão na lateral da cabeça e empurre contra a mão, resistindo ao movimento com o pescoço.",
      image_url: "/exercises/illustrations/isometrico-cervical.avif",

      indicated_pathologies: ["Síndrome do Túnel do Carpo", "Tendinopatia de Punho"],
      contraindicated_pathologies: ["Fratura Recente", "Luxação Aguda"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Punho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-cts",
        },
      ],
    },
  ),
  ex(
    "exd-crunch",
    "Abdominal Crunch",
    "Abdominal Crunch",
    ["abdominal clássico", "flexão de tronco"],
    ["abs crunch"],
    "Core",
    "Fortalecimento da musculatura anterior do abdômen.",
    "Strengthening of the anterior abdominal muscles.",
    {
      intensity_level: 2,
      target_outcome: ["Resistência", "Força"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "6-7",
      progression_suggestion: "Adicionar carga ou realizar em superfície instável.",
      instruction_pt: "Deitado de costas, eleve as escápulas do chão contraindo o abdômen.",
      image_url: "/exercises/illustrations/abdominal-crunch.avif",
    },
  ),
];

// ─── FUNCIONAIS E COMPOSTOS ─────────────────────────────────────
const functional: PhysioDictionaryEntry[] = [
  ex(
    "exd-flexao-bracos",
    "Flexão de Braços",
    "Push-Up",
    ["apoio", "flexão no solo"],
    ["push up", "press up"],
    "Funcional",
    "Fortalecimento global de membros superiores e estabilidade de core.",
    "Global upper limb strengthening and core stability.",
    {
      intensity_level: 3,
      target_outcome: ["Força"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Realizar com os pés elevados ou adicionar carga (colete de peso).",
      instruction_pt:
        "Em posição de prancha, desça o corpo dobrando os cotovelos e empurre o chão para subir, mantendo o tronco alinhado.",
      image_url: "/exercises/illustrations/flexao-braco.avif",

      indicated_pathologies: ["Entorse de Tornozelo", "Fascite Plantar"],
      contraindicated_pathologies: ["Fratura Aguda", "Ruptura de Tendão"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Tornozelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-ankle-sprain",
        },
      ],
    },
  ),
  ex(
    "exd-flexao-joelho",
    "Flexão de Braços no Joelho",
    "Knee Push-Up",
    ["apoio modificado"],
    ["modified push-up"],
    "Funcional",
    "Versão adaptada da flexão de braços com menor carga.",
    "Adapted version of the push-up with lower load.",
    {
      intensity_level: 2,
      target_outcome: ["Força"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Retirar os joelhos do chão para progredir para a flexão padrão.",
      instruction_pt:
        "Realize a flexão de braços mantendo os joelhos apoiados no chão para reduzir a dificuldade.",
      image_url: "/exercises/illustrations/flexao-braco-joelho.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-flexao-inclinada",
    "Flexão Inclinada",
    "Incline Push-Up",
    ["apoio na parede", "push-up na parede"],
    ["wall push-up"],
    "Funcional",
    "Versão facilitada da flexão de braços.",
    "Easier version of the push-up.",
    {
      intensity_level: 2,
      target_outcome: ["Força"],
      required_equipment: ["Banco/Cadeira", "Parede"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Reduzir a inclinação utilizando superfícies cada vez mais baixas.",
      instruction_pt:
        "Realize a flexão de braços apoiando as mãos em uma superfície elevada (parede, mesa ou banco).",
      image_url: "/exercises/illustrations/flexao_inclinada.avif",

      indicated_pathologies: ["Epicondilite Lateral", "Epicondilite Medial"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Cotovelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-remada",
    "Remada",
    "Row",
    ["remada curvada", "remada com halter"],
    ["bent over row", "cable row", "dumbbell row"],
    "Funcional",
    "Fortalecimento de membros superiores com foco em retratores escapulares.",
    "Upper limb strengthening focusing on scapular retractors.",
    {
      intensity_level: 3,
      target_outcome: ["Força"],
      required_equipment: ["Halter"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Realizar de forma unilateral ou aumentar a carga.",
      instruction_pt:
        "Incline o tronco para frente e puxe os halteres em direção ao quadril, mantendo as costas retas e apertando as escápulas.",
      image_url: "/exercises/illustrations/serrote-halter.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Discinesia Escapular"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-terra",
    "Levantamento Terra",
    "Deadlift",
    ["terra", "levantamento do chão"],
    ["conventional deadlift"],
    "Funcional",
    "Exercício composto para fortalecimento de cadeia posterior.",
    "Compound exercise for posterior chain strengthening.",
    {
      intensity_level: 4,
      target_outcome: ["Força", "Potência"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "8-9",
      progression_suggestion: "Aumentar a carga ou realizar de forma unipodal (Stiff Unipodal).",
      instruction_pt:
        "Com os pés afastados, agache e segure o peso no chão. Levante-se estendendo quadril e joelhos simultaneamente, mantendo a coluna neutra.",
      image_url: "/exercises/illustrations/deadlift_dumbbells.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-farmer-walk",
    "Farmer Walk",
    "Farmer Walk",
    ["caminhada do fazendeiro", "loaded carry"],
    ["farmer carry"],
    "Funcional",
    "Treino de estabilidade dinâmica de core e força de preensão.",
    "Dynamic core stability and grip strength training.",
    {
      intensity_level: 3,
      target_outcome: ["Estabilidade", "Força"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Aumentar a carga ou caminhar sobre uma linha reta (tandem carry).",
      instruction_pt:
        "Segure um peso em cada mão e caminhe mantendo a postura ereta e os ombros estáveis.",
      image_url: "/exercises/illustrations/farmer_walk.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Discinesia Escapular"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-turkish-getup",
    "Turkish Get-Up",
    "Turkish Get-Up",
    ["levantamento turco", "tgu"],
    ["tgu"],
    "Funcional",
    "Exercício complexo de estabilidade e controle motor global.",
    "Complex exercise for global stability and motor control.",
    {
      intensity_level: 5,
      target_outcome: ["Estabilidade", "Força"],
      required_equipment: ["Kettlebell"],
      suggested_sets: 4,
      suggested_reps: 8,
      suggested_rpe: "9",
      progression_suggestion:
        "Aumentar o peso do kettlebell ou realizar o movimento com uma pausa em cada etapa.",
      instruction_pt:
        "Deitado, levante um kettlebell acima da cabeça e realize a sequência para ficar em pé sem baixar o braço.",
      image_url: "/exercises/illustrations/turkish-getup.avif",

      indicated_pathologies: ["Entorse de Tornozelo", "Fascite Plantar"],
      contraindicated_pathologies: ["Fratura Aguda", "Ruptura de Tendão"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Tornozelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-ankle-sprain",
        },
      ],
    },
  ),
  ex(
    "exd-carry-unilateral",
    "Carregamento Unilateral",
    "Suitcase Carry",
    ["mala", "loaded carry unilateral"],
    ["single arm carry"],
    "Funcional",
    "Treino de anti-inclinação lateral do tronco.",
    "Core anti-lateral flexion training.",
    {
      intensity_level: 3,
      target_outcome: ["Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Caminhar sobre o calcanhar ou pontas dos pés enquanto carrega o peso.",
      instruction_pt:
        "Segure um peso em apenas uma mão e caminhe tentando não deixar o tronco inclinar para o lado do peso.",
      image_url: "/exercises/illustrations/suitcase-carry.avif",

      indicated_pathologies: ["Entorse de Tornozelo", "Fascite Plantar"],
      contraindicated_pathologies: ["Fratura Aguda", "Ruptura de Tendão"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Tornozelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-ankle-sprain",
        },
      ],
    },
  ),
  ex(
    "exd-box-jump",
    "Box Jump",
    "Box Jump",
    ["salto na caixa"],
    [],
    "Pliometria",
    "Treino de potência explosiva e controle de aterrissagem.",
    "Explosive power training and landing control.",
    {
      intensity_level: 5,
      target_outcome: ["Potência"],
      suggested_sets: 4,
      suggested_reps: 8,
      suggested_rpe: "9",
      progression_suggestion:
        "Aumentar a altura da caixa ou realizar o salto partindo de uma posição sentada.",
      instruction_pt:
        "Salte sobre uma caixa ou plataforma firme e aterrisse suavemente com os dois pés, mantendo os joelhos alinhados.",
      image_url: "/exercises/illustrations/box-jump.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-jump-squat",
    "Agachamento com Salto",
    "Jump Squat",
    ["salto vertical"],
    ["squat jump"],
    "Pliometria",
    "Treino de potência de membros inferiores.",
    "Lower limb power training.",
    {
      intensity_level: 4,
      target_outcome: ["Potência"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "8-9",
      progression_suggestion:
        "Adicionar carga (colete ou halteres) ou realizar de forma unilateral.",
      instruction_pt:
        "Realize um agachamento e salte o mais alto possível, aterrissando suavemente e retornando à posição inicial.",
      image_url: "/exercises/illustrations/jump-squat.avif",

      indicated_pathologies: ["Descondicionamento", "Condicionamento Geral"],
      contraindicated_pathologies: ["Fadiga Extrema", "Instabilidade Cardiovascular"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Global",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "general-exercise-guidelines",
        },
      ],
    },
  ),
  ex(
    "exd-drop-jump",
    "Drop Jump",
    "Drop Jump",
    ["salto em profundidade", "depth jump"],
    ["depth jump"],
    "Pliometria",
    "Treino de ciclo alongamento-encurtamento reativo.",
    "Reactive stretch-shortening cycle training.",
    {
      intensity_level: 5,
      target_outcome: ["Potência"],
      suggested_sets: 4,
      suggested_reps: 8,
      suggested_rpe: "9",
      progression_suggestion:
        "Aumentar a altura da caixa de queda ou realizar um salto para uma segunda caixa.",
      instruction_pt:
        "Deixe-se cair de uma caixa baixa e, ao tocar o solo, salte imediatamente para cima com o mínimo de tempo de contato.",
      image_url: "/exercises/illustrations/drop-jump.avif",

      indicated_pathologies: ["Encurtamento Muscular", "Rigidez Articular"],
      contraindicated_pathologies: ["Instabilidade Articular", "Lesão Muscular Aguda"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Alongamento",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "physio-stretching",
        },
      ],
    },
  ),
  ex(
    "exd-skipping",
    "Skipping",
    "Skipping",
    ["marcha alta", "joelho alto"],
    ["high knees", "a-skip"],
    "Pliometria / Corrida",
    "Treino de coordenação e técnica de corrida.",
    "Coordination and running technique training.",
    {
      intensity_level: 3,
      target_outcome: ["Potência", "Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion: "Aumentar a velocidade ou realizar com deslocamento frontal.",
      instruction_pt:
        "Corra sem sair do lugar, elevando os joelhos até a altura do quadril e coordenando com o movimento dos braços.",
      image_url: "/exercises/illustrations/skipping-high-knees.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-lateral-hop",
    "Salto Lateral",
    "Lateral Hop",
    ["hop lateral"],
    [],
    "Pliometria",
    "Treino de estabilidade lateral e potência.",
    "Lateral stability and power training.",
    {
      intensity_level: 4,
      target_outcome: ["Potência", "Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "8-9",
      progression_suggestion:
        "Aumentar a distância lateral ou realizar o salto sobre um obstáculo.",
      instruction_pt:
        "Salte lateralmente de uma perna para a outra, mantendo o controle do equilíbrio em cada aterrissagem.",
      image_url: "/exercises/illustrations/salto-lateral.avif",

      indicated_pathologies: ["Prevenção de Quedas", "Reabilitação Pós-Entorse"],
      contraindicated_pathologies: ["Vertigem Aguda Severa", "Incapacidade de Sustentação de Peso"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Equilíbrio",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "neuro-balance",
        },
      ],
    },
  ),
];

// ─── ALONGAMENTOS ─────────────────────────────────────
const stretching: PhysioDictionaryEntry[] = [
  ex(
    "exd-along-isquiotibiais",
    "Alongamento de Isquiotibiais",
    "Hamstring Stretch",
    ["alongamento posterior da coxa"],
    ["hamstring stretch"],
    "Alongamento",
    "Alongamento da musculatura posterior da coxa.",
    "Hamstring muscle stretch.",
    {
      intensity_level: 1,
      target_outcome: ["Mobilidade"],
      suggested_sets: 3,
      suggested_reps: 30,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Realizar o alongamento com o calcanhar apoiado em uma superfície elevada.",
      instruction_pt:
        "Sentado ou em pé, leve as mãos em direção aos pés mantendo os joelhos estendidos até sentir o alongamento atrás da coxa.",
      image_url: "/exercises/illustrations/alongamento-de-isquiotibiais.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-along-quadriceps",
    "Alongamento de Quadríceps",
    "Quadriceps Stretch",
    ["alongamento de coxa anterior"],
    ["quad stretch"],
    "Alongamento",
    "Alongamento da musculatura anterior da coxa.",
    "Anterior thigh muscle stretch.",
    {
      intensity_level: 1,
      target_outcome: ["Mobilidade"],
      suggested_sets: 3,
      suggested_reps: 30,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Inclinar o corpo levemente para frente para aumentar a tensão no quadríceps.",
      instruction_pt:
        "Em pé, dobre o joelho e segure o pé atrás do corpo, puxando o calcanhar em direção ao glúteo.",
      image_url: "/exercises/illustrations/alongamento-quadriceps.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-along-iliopsoas",
    "Alongamento de Iliopsoas",
    "Hip Flexor Stretch",
    ["alongamento do psoas", "lunge stretch"],
    ["kneeling hip flexor stretch", "thomas stretch"],
    "Alongamento",
    "Alongamento dos flexores de quadril.",
    "Hip flexor stretch.",
    {
      intensity_level: 1,
      target_outcome: ["Mobilidade"],
      suggested_sets: 3,
      suggested_reps: 30,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Elevar o braço do mesmo lado para cima e para o lado oposto (inclinação lateral).",
      instruction_pt:
        "Em posição de ajoelhado (um joelho no chão), projete o quadril para frente mantendo o tronco ereto.",
      image_url: "/exercises/illustrations/alongamento-de-psoas-lunge-stretch.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-along-piriforme",
    "Alongamento de Piriforme",
    "Piriformis Stretch",
    ["piriforme", "posterior do quadril"],
    ["figure 4 stretch"],
    "Alongamento",
    "Alongamento do músculo piriforme e rotadores externos do quadril.",
    "Piriformis and hip external rotator stretch.",
    {
      intensity_level: 1,
      target_outcome: ["Mobilidade"],
      suggested_sets: 3,
      suggested_reps: 30,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Trazer o joelho em direção ao ombro oposto para enfatizar o piriforme.",
      instruction_pt:
        "Deitado de costas, cruze uma perna sobre a outra (formando um 4) e puxe a coxa de baixo em direção ao peito.",
      image_url: "/exercises/illustrations/alongamento-de-piriforme-4-supino.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Discinesia Escapular"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-along-adutores",
    "Alongamento de Adutores",
    "Adductor Stretch",
    ["alongamento de virilha"],
    ["groin stretch", "butterfly stretch"],
    "Alongamento",
    "Alongamento da musculatura interna da coxa.",
    "Inner thigh muscle stretch.",
    {
      intensity_level: 1,
      target_outcome: ["Mobilidade"],
      suggested_sets: 3,
      suggested_reps: 30,
      suggested_rpe: "4-5",
      progression_suggestion: "Inclinar o tronco para frente mantendo as costas retas.",
      instruction_pt:
        "Sentado com as plantas dos pés unidas (posição de borboleta), pressione levemente os joelhos para baixo.",
      image_url: "/exercises/illustrations/alongamento-de-adutores.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-along-panturrilha",
    "Alongamento de Panturrilha",
    "Calf Stretch",
    ["alongamento de gastrocnêmio"],
    ["gastroc stretch", "wall calf stretch"],
    "Alongamento",
    "Alongamento do músculo gastrocnêmio.",
    "Gastrocnemius muscle stretch.",
    {
      intensity_level: 1,
      target_outcome: ["Mobilidade"],
      required_equipment: ["Parede"],
      suggested_sets: 3,
      suggested_reps: 30,
      suggested_rpe: "4-5",
      progression_suggestion: "Aumentar a distância do pé em relação à parede.",
      instruction_pt:
        "Com as mãos na parede, dê um passo para trás mantendo o calcanhar no chão e o joelho estendido.",
      image_url: "/exercises/illustrations/alongamento-de-panturrilha-na-parede.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-along-soleo",
    "Alongamento de Sóleo",
    "Soleus Stretch",
    ["alongamento sóleo joelho flexionado"],
    ["knee bent calf stretch"],
    "Alongamento",
    "Alongamento do músculo sóleo.",
    "Soleus muscle stretch.",
    {
      intensity_level: 1,
      target_outcome: ["Mobilidade"],
      suggested_sets: 3,
      suggested_reps: 30,
      suggested_rpe: "4-5",
      progression_suggestion: "Aumentar a flexão do joelho de trás sem tirar o calcanhar do solo.",
      instruction_pt:
        "Semelhante ao de panturrilha, mas mantenha o joelho de trás levemente flexionado para focar no músculo sóleo.",
      image_url: "/exercises/illustrations/alongamento-de-soleo-na-parede.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-along-peitoral",
    "Alongamento de Peitoral",
    "Pec Stretch",
    ["alongamento de peito", "doorway stretch"],
    ["chest stretch", "doorway pec stretch"],
    "Alongamento",
    "Alongamento da musculatura peitoral.",
    "Chest muscle stretch.",
    {
      intensity_level: 1,
      target_outcome: ["Mobilidade"],
      suggested_sets: 3,
      suggested_reps: 30,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Variar a altura do braço no batente para focar em diferentes fibras do peitoral.",
      instruction_pt:
        "Apoie o antebraço em um batente de porta e gire o corpo para o lado oposto até sentir o alongamento no peito.",
      image_url: "/exercises/illustrations/alongamento-peitoral-porta.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Discinesia Escapular"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-along-trapezio",
    "Alongamento de Trapézio",
    "Upper Trapezius Stretch",
    ["alongamento cervical lateral"],
    ["neck side stretch"],
    "Alongamento",
    "Alongamento da musculatura de trapézio superior e cervical lateral.",
    "Upper trapezius and lateral cervical muscle stretch.",
    {
      intensity_level: 1,
      target_outcome: ["Mobilidade", "Relaxamento"],
      suggested_sets: 3,
      suggested_reps: 30,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Colocar a mão do lado alongado atrás das costas para aumentar a tensão.",
      instruction_pt:
        "Leve a orelha em direção ao ombro oposto, usando a mão para aplicar uma leve pressão lateral.",
      image_url: "/exercises/illustrations/alongamento-trapezio-superior.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Discinesia Escapular"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-along-dorsal",
    "Alongamento de Grande Dorsal",
    "Lat Stretch",
    ["alongamento de latíssimo"],
    ["lat stretch", "overhead lat stretch"],
    "Alongamento",
    "Alongamento da musculatura lateral do tronco.",
    "Lateral trunk muscle stretch.",
    {
      intensity_level: 1,
      target_outcome: ["Mobilidade"],
      required_equipment: ["Barra"],
      suggested_sets: 3,
      suggested_reps: 30,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Cruzar a perna do mesmo lado por trás da outra perna para aumentar o alongamento lateral.",
      instruction_pt:
        "Segure em uma barra ou batente acima da cabeça e incline o quadril para o lado oposto para alongar a lateral do tronco.",
      image_url: "/exercises/illustrations/alongamento-dorsal.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Discinesia Escapular"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-along-rotadores",
    "Alongamento de Rotadores de Ombro",
    "Shoulder Rotator Stretch",
    ["sleeper stretch", "cross body stretch"],
    ["sleeper stretch", "cross body posterior capsule stretch"],
    "Alongamento",
    "Alongamento da cápsula posterior e rotadores externos de ombro.",
    "Shoulder posterior capsule and external rotator stretch.",
    {
      intensity_level: 1,
      target_outcome: ["Mobilidade"],
      suggested_sets: 3,
      suggested_reps: 30,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Realizar o 'Cross-body Stretch' puxando o braço esticado em direção ao ombro oposto.",
      instruction_pt:
        "Deitado de lado sobre o ombro a ser alongado, use a outra mão para empurrar o antebraço em direção ao chão (sleeper stretch).",
      image_url: "/exercises/illustrations/alongamento-rotadores-ombro.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Discinesia Escapular"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-along-tfl-it",
    "Alongamento de TFL e Banda IT",
    "IT Band Stretch",
    ["alongamento do trato iliotibial"],
    ["it band foam roll"],
    "Alongamento",
    "Alongamento do tensor da fáscia lata e trato iliotibial.",
    "Stretch of the tensor fasciae latae and iliotibial band.",
    {
      intensity_level: 1,
      target_outcome: ["Mobilidade"],
      suggested_sets: 3,
      suggested_reps: 30,
      suggested_rpe: "4-5",
      progression_suggestion: "Utilizar um foam roller para liberação miofascial lateral da coxa.",
      instruction_pt:
        "Em pé, cruze a perna a ser alongada por trás da outra e incline o tronco para o lado oposto.",
      image_url: "/exercises/illustrations/alongamento-tfl.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-foam-rolling",
    "Liberação Miofascial com Rolo",
    "Foam Rolling",
    ["rolo de liberação", "auto-liberação miofascial"],
    ["self-myofascial release", "smr"],
    "Liberação",
    "Auto-liberação miofascial para reduzir tensão muscular.",
    "Self-myofascial release to reduce muscle tension.",
    {
      intensity_level: 1,
      target_outcome: ["Mobilidade", "Analgesia"],
      required_equipment: ["Foam Roller"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Cruzar a perna oposta sobre a que está sendo liberada para aumentar a pressão.",
      instruction_pt:
        "Posicione o rolo sob o músculo e deslize o corpo sobre ele lentamente, focando nas áreas de maior tensão.",
      image_url: "/exercises/illustrations/liberacao-foam-roller.avif",

      indicated_pathologies: ["Rigidez Articular", "Prevenção de Lesões"],
      contraindicated_pathologies: ["Luxação Aguda", "Artrite Infecciosa"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Mobilidade",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "physio-stretching",
        },
      ],
    },
  ),
  ex(
    "exd-lacrosse-ball",
    "Liberação com Bola de Lacrosse",
    "Lacrosse Ball Release",
    ["bola de liberação", "trigger point release"],
    ["ball release", "trigger point therapy"],
    "Liberação",
    "Liberação de pontos de gatilho com pressão focal.",
    "Trigger point release with focal pressure.",
    {
      intensity_level: 2,
      target_outcome: ["Analgesia", "Mobilidade"],
      required_equipment: ["Bola Suíça"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Adicionar movimentos articulares da extremidade (ex: mover o braço) enquanto mantém a pressão na bola.",
      instruction_pt:
        "Posicione a bola sobre o ponto de tensão (ex: glúteo ou escápula) e aplique pressão sustentada ou pequenos movimentos circulares.",
      image_url: "/exercises/illustrations/liberacao-bola-lacrosse.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Discinesia Escapular"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
];

// ─── MOBILIDADE ─────────────────────────────────────
const mobility: PhysioDictionaryEntry[] = [
  ex(
    "exd-mob-tornozelo",
    "Mobilização de Tornozelo",
    "Ankle Mobilization",
    ["mobilidade de tornozelo", "dorsiflexao em carga", "mobilidade de tornozelo na parede"],
    ["ankle dorsiflexion mobilization", "knee-to-wall"],
    "Mobilidade",
    "Mobilização para ganho de amplitude de dorsiflexão.",
    "Mobilization for dorsiflexion range of motion gain.",
    {
      intensity_level: 2,
      target_outcome: ["Mobilidade"],
      required_equipment: ["Parede"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Utilizar uma faixa elástica para realizar uma mobilização com tração articular posterior.",
      instruction_pt:
        "Em pé de frente para a parede, leve o joelho à frente sem tirar o calcanhar do chão.",
      image_url: "/exercises/illustrations/mobilidade-tornozelo-parede.png",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-mob-quadril",
    "Mobilização de Quadril",
    "Hip Mobilization",
    ["mobilidade de quadril", "hip 90/90"],
    ["hip 90/90", "hip capsule mobilization"],
    "Mobilidade",
    "Melhora da mobilidade capsular e rotacional do quadril.",
    "Improving hip capsular and rotational mobility.",
    {
      intensity_level: 2,
      target_outcome: ["Mobilidade"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Retirar as mãos do chão e realizar a troca de posição 90/90 sem apoio dos braços.",
      instruction_pt:
        "Sentado no chão com os joelhos a 90 graus (posição 90/90), gire o tronco sobre a perna da frente e depois sobre a de trás.",
      image_url: "/exercises/illustrations/mobilizacao-quadril-capsular.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-mob-toracica",
    "Mobilização Torácica",
    "Thoracic Mobilization",
    ["mobilidade torácica", "foam roller torácico"],
    ["thoracic spine mobility", "t-spine extension"],
    "Mobilidade",
    "Melhora da extensão e rotação da coluna torácica.",
    "Improving thoracic spine extension and rotation.",
    {
      intensity_level: 2,
      target_outcome: ["Mobilidade"],
      required_equipment: ["Foam Roller"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Segurar um peso acima da cabeça enquanto realiza a extensão no rolo.",
      instruction_pt:
        "Sentado ou sobre um rolo, realize a extensão da coluna torácica para trás, mantendo a lombar estável.",
      image_url: "/exercises/illustrations/mobilidade-coluna-sentado.avif",

      indicated_pathologies: ["Lombalgia", "Hérnia de Disco", "Cervicalgia"],
      contraindicated_pathologies: ["Estenose Severa", "Fratura Vertebral"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Coluna",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-lbp-2021",
        },
      ],
    },
  ),
  ex(
    "exd-mob-ombro",
    "Mobilização de Ombro",
    "Shoulder Mobilization",
    ["mobilidade de ombro", "sleeper stretch"],
    ["shoulder mobility drill"],
    "Mobilidade",
    "Mobilização articular para ganho de ADM de ombro.",
    "Joint mobilization for shoulder ROM gain.",
    {
      intensity_level: 2,
      target_outcome: ["Mobilidade"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Realizar movimentos contra a resistência de uma mini-band para estabilidade reativa.",
      instruction_pt:
        "Realize movimentos circulares e amplos com o ombro ou use um bastão para auxiliar na mobilização passiva.",
      image_url: "/exercises/illustrations/mobilidade-ombro.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Discinesia Escapular"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-world-greatest",
    "World's Greatest Stretch",
    "World's Greatest Stretch",
    ["maior alongamento do mundo"],
    ["wgs"],
    "Mobilidade",
    "Mobilidade global envolvendo quadril, coluna e ombros.",
    "Global mobility involving hip, spine, and shoulders.",
    {
      intensity_level: 3,
      target_outcome: ["Mobilidade"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Adicionar uma pausa na rotação máxima ou realizar o movimento de forma dinâmica (passada com rotação).",
      instruction_pt:
        "Em posição de lunge, coloque a mão oposta no chão e gire o tronco levantando o outro braço para o teto.",
      image_url: "/exercises/illustrations/worlds-greatest-stretch.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Discinesia Escapular"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-hip-cars",
    "CARs de Quadril",
    "Hip CARs",
    ["rotação articular controlada", "hip cars"],
    ["controlled articular rotations"],
    "Mobilidade",
    "Rotações articulares controladas para saúde articular do quadril.",
    "Controlled articular rotations for hip joint health.",
    {
      intensity_level: 2,
      target_outcome: ["Mobilidade"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Realizar em pé ou em posição de 'Bear Crawl' (joelhos fora do chão) para maior desafio de core.",
      instruction_pt:
        "Em quatro apoios, realize círculos lentos e amplos com o quadril, explorando toda a amplitude sem mover o tronco.",
      image_url: "/exercises/illustrations/hip-cars.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-shoulder-cars",
    "CARs de Ombro",
    "Shoulder CARs",
    ["rotação articular de ombro"],
    ["shoulder controlled articular rotations"],
    "Mobilidade",
    "Rotações articulares controladas para saúde articular do ombro.",
    "Controlled articular rotations for shoulder joint health.",
    {
      intensity_level: 2,
      target_outcome: ["Mobilidade"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Segurar um peso leve (kettlebell pequeno) enquanto realiza a rotação controlada.",
      instruction_pt:
        "Em pé, realize círculos lentos e amplos com o ombro, mantendo o braço esticado e sem girar o tronco.",
      image_url: "/exercises/illustrations/shoulder-cars.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Discinesia Escapular"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
];

// ─── RESPIRATÓRIO ─────────────────────────────────────
const respiratory: PhysioDictionaryEntry[] = [
  ex(
    "exd-respiracao-diafragmatica",
    "Respiração Diafragmática",
    "Diaphragmatic Breathing",
    ["respiração abdominal", "respiração profunda"],
    ["belly breathing", "deep breathing"],
    "Respiratório",
    "Padrão respiratório correto com ativação do diafragma para estabilização central e redução de estresse.",
    "Correct breathing pattern with diaphragm activation for core stability and stress reduction.",
    {
      intensity_level: 1,
      target_outcome: ["Estabilidade", "Analgesia"],
      suggested_sets: 2,
      suggested_reps: 10,
      suggested_rpe: "4-5",
      progression_suggestion: "Realizar em posição sentada ou em pé para maior desafio postural.",
      instruction_pt:
        "Coloque uma mão no peito e outra na barriga. Respire pelo nariz fazendo a barriga subir, sem mexer o peito. Solte o ar lentamente pela boca.",
      image_url: "/exercises/illustrations/respiracao-diafragmatica.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Discinesia Escapular"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-expansao-costal",
    "Expansão Costal",
    "Rib Cage Expansion",
    ["expansão torácica", "respiração lateral"],
    ["lateral costal breathing"],
    "Respiratório",
    "Mobilização da caixa torácica e aumento da capacidade vital.",
    "Thoracic cage mobilization and increase in vital capacity.",
    {
      intensity_level: 1,
      target_outcome: ["Mobilidade"],
      suggested_sets: 2,
      suggested_reps: 10,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Utilizar uma faixa elástica em volta das costelas para oferecer resistência à expansão.",
      instruction_pt:
        "Respire profundamente tentando expandir as costelas para os lados, evitando subir os ombros.",
      image_url: "/exercises/illustrations/expansao-costal.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Discinesia Escapular"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-respiracao-360",
    "Respiração 360",
    "360 Breathing",
    ["respiração circunferencial"],
    ["circumferential breathing"],
    "Respiratório",
    "Expansão tridimensional do tronco para suporte lombo-pélvico.",
    "Three-dimensional trunk expansion for lumbo-pelvic support.",
    {
      intensity_level: 1,
      target_outcome: ["Estabilidade"],
      suggested_sets: 2,
      suggested_reps: 10,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Adicionar movimentos de membros (Dead Bug) enquanto mantém a respiração 360.",
      instruction_pt:
        "Sinta a expansão da respiração em toda a circunferência do tronco (frente, lados e costas) simultaneamente.",
      image_url: "/exercises/illustrations/respiracao-360.avif",

      indicated_pathologies: ["Entorse de Tornozelo", "Fascite Plantar"],
      contraindicated_pathologies: ["Fratura Aguda", "Ruptura de Tendão"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Tornozelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-ankle-sprain",
        },
      ],
    },
  ),
];

// ─── NEUROMUSCULAR ─────────────────────────────────────
const neuromuscular: PhysioDictionaryEntry[] = [
  ex(
    "exd-y-balance",
    "Y-Balance",
    "Y-Balance",
    ["teste y", "equilíbrio dinâmico"],
    ["y balance test", "dynamic balance"],
    "Neuromuscular",
    "Treino de equilíbrio dinâmico e controle motor de membros inferiores.",
    "Dynamic balance and lower limb motor control training.",
    {
      intensity_level: 3,
      target_outcome: ["Estabilidade", "Mobilidade"],
      suggested_sets: 3,
      suggested_reps: 8,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Utilizar superfícies instáveis (espuma de equilíbrio) sob o pé de apoio.",
      instruction_pt:
        "Em um pé só, alcance com o outro pé o mais longe possível nas três direções (frente, lateral-atrás e medial-atrás) sem perder o equilíbrio.",
      image_url: "/exercises/illustrations/y-balance-test.avif",

      indicated_pathologies: ["Entorse de Tornozelo", "Fascite Plantar"],
      contraindicated_pathologies: ["Fratura Aguda", "Ruptura de Tendão"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Tornozelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-ankle-sprain",
        },
      ],
    },
  ),
  ex(
    "exd-rnt-squat",
    "Agachamento RNT",
    "RNT Squat",
    ["agachamento com tração lateral"],
    ["reactive neuromuscular training squat"],
    "Neuromuscular",
    "Treino neuromuscular reativo para correção de valgo dinâmico.",
    "Reactive neuromuscular training for dynamic valgus correction.",
    {
      intensity_level: 3,
      target_outcome: ["Estabilidade"],
      required_equipment: ["Faixa Elástica"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Aumentar a resistência da faixa elástica ou realizar de forma unilateral.",
      instruction_pt:
        "Realize um agachamento com uma faixa elástica puxando seu joelho para dentro. Você deve resistir à tração, mantendo o joelho alinhado.",
      image_url: "/exercises/illustrations/rnt-squat.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-sl-deadlift-balance",
    "Stiff Unipodal com Equilíbrio",
    "Single Leg RDL with Balance",
    ["stiff unilateral", "equilíbrio em um pé"],
    ["single leg deadlift balance"],
    "Neuromuscular",
    "Fortalecimento de cadeia posterior com alto desafio proprioceptivo.",
    "Posterior chain strengthening with high proprioceptive challenge.",
    {
      intensity_level: 4,
      target_outcome: ["Força", "Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 10,
      suggested_rpe: "8-9",
      progression_suggestion:
        "Segurar um peso (halter ou kettlebell) na mão oposta à perna de apoio (unilateral ipsilateral).",
      instruction_pt:
        "Incline o tronco para frente em uma perna só, mantendo a coluna neutra e a perna de trás alinhada, focando no controle do equilíbrio.",
      image_url: "/exercises/illustrations/single-leg-deadlift.avif",

      indicated_pathologies: ["Entorse de Tornozelo", "Fascite Plantar"],
      contraindicated_pathologies: ["Fratura Aguda", "Ruptura de Tendão"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Tornozelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-ankle-sprain",
        },
      ],
    },
  ),
];

// ─── VESTIBULAR ─────────────────────────────────────
const vestibular: PhysioDictionaryEntry[] = [
  ex(
    "exd-estabilizacao-olhar",
    "Estabilização do Olhar (VOR)",
    "Gaze Stabilization (VOR)",
    ["exercício vestibular", "vor x1"],
    ["vestibular ocular reflex"],
    "Vestibular",
    "Treino de reflexo vestíbulo-ocular para equilíbrio.",
    "Vestibular ocular reflex training for balance.",
    {
      intensity_level: 1,
      target_outcome: ["Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 60,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Aumentar a velocidade do movimento ou realizar a estabilização enquanto caminha.",
      instruction_pt:
        "Olhe para um ponto fixo à sua frente e vire a cabeça lentamente de um lado para o outro, sem tirar os olhos do ponto.",
      image_url: "/exercises/illustrations/estabilizacao-olhar-vor.avif",

      indicated_pathologies: ["Prevenção de Quedas", "Reabilitação Pós-Entorse"],
      contraindicated_pathologies: ["Vertigem Aguda Severa", "Incapacidade de Sustentação de Peso"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Equilíbrio",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "neuro-balance",
        },
      ],
    },
  ),
  ex(
    "exd-manobra-epley",
    "Manobra de Epley",
    "Epley Maneuver",
    ["reposicionamento otoconial"],
    ["canalith repositioning"],
    "Vestibular",
    "Manobra para tratamento de VPPB.",
    "Maneuver for BPPV treatment.",
    {
      intensity_level: 1,
      target_outcome: ["Analgesia"],
      suggested_sets: 3,
      suggested_reps: 60,
      suggested_rpe: "4-5",
      progression_suggestion:
        "Realizar a manobra de Brandt-Daroff como complemento para habituação vestibular.",
      instruction_pt:
        "Sequência de movimentos de cabeça para reposicionamento de cristais no ouvido interno (deve ser orientada por profissional).",
      image_url: "/exercises/illustrations/manobra-epley.avif",

      indicated_pathologies: ["Descondicionamento", "Condicionamento Geral"],
      contraindicated_pathologies: ["Fadiga Extrema", "Instabilidade Cardiovascular"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Global",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "general-exercise-guidelines",
        },
      ],
    },
  ),
];

// ─── NEURODINÂMICA ─────────────────────────────────────
const neurodynamics: PhysioDictionaryEntry[] = [
  ex(
    "exd-neuro-mediano",
    "Deslizamento de Nervo Mediano",
    "Median Nerve Slider",
    ["mobilização neural mediano"],
    ["median nerve glide"],
    "Neurodinâmica",
    "Redução da mecanossensibilidade do nervo mediano.",
    "Reducing median nerve mechanosensitivity.",
    {
      intensity_level: 2,
      target_outcome: ["Mobilidade", "Analgesia"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "3-4",
      progression_suggestion:
        "Aumentar a amplitude da inclinação lateral da cabeça para intensificar o deslizamento.",
      instruction_pt:
        "Estenda o braço para o lado com a palma da mão aberta. Incline a cabeça para o mesmo lado enquanto dobra o punho, e depois incline para o lado oposto enquanto estende o punho.",
      image_url: "/exercises/illustrations/deslizamento-nervo-mediano.avif",

      indicated_pathologies: ["Epicondilite Lateral", "Epicondilite Medial"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Cotovelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-neuro-ciatico",
    "Deslizamento de Nervo Ciático",
    "Sciatic Nerve Slider",
    ["mobilização neural ciático", "slump slider"],
    ["sciatic nerve glide"],
    "Neurodinâmica",
    "Mobilização do nervo ciático e raízes lombossacrais.",
    "Sciatic nerve and lumbosacral root mobilization.",
    {
      intensity_level: 2,
      target_outcome: ["Mobilidade", "Analgesia"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "3-4",
      progression_suggestion:
        "Realizar na posição de decúbito dorsal (deitado) com elevação da perna estendida.",
      instruction_pt:
        "Sentado, estique o joelho e aponte os dedos do pé para cima enquanto olha para o teto. Depois, dobre o joelho e aponte o pé para baixo enquanto olha para o colo.",
      image_url: "/exercises/illustrations/deslizamento-nervo-ciatico.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
  ex(
    "exd-neuro-radial",
    "Deslizamento de Nervo Radial",
    "Radial Nerve Slider",
    ["mobilização neural radial"],
    ["radial nerve glide"],
    "Neurodinâmica",
    "Mobilização para redução de tensão no nervo radial.",
    "Mobilization to reduce radial nerve tension.",
    {
      intensity_level: 2,
      target_outcome: ["Mobilidade", "Analgesia"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "3-4",
      progression_suggestion:
        "Adicionar uma depressão escapular ativa para aumentar a tensão neural.",
      instruction_pt:
        "Com o braço ao lado do corpo e palma para trás, dobre o punho e gire o braço para dentro enquanto inclina a cabeça.",
      image_url: "/exercises/illustrations/deslizamento-nervo-radial.avif",

      indicated_pathologies: ["Epicondilite Lateral", "Epicondilite Medial"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Cotovelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
  ex(
    "exd-neuro-ulnar",
    "Deslizamento de Nervo Ulnar",
    "Ulnar Nerve Slider",
    ["mobilização neural ulnar"],
    ["ulnar nerve glide"],
    "Neurodinâmica",
    "Mobilização para redução de tensão no nervo ulnar.",
    "Mobilization to reduce ulnar nerve tension.",
    {
      intensity_level: 2,
      target_outcome: ["Mobilidade", "Analgesia"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "3-4",
      progression_suggestion:
        "Aumentar a abdução do ombro para colocar o nervo ulnar em maior estiramento.",
      instruction_pt:
        "Faça um 'óculos' com a mão e leve em direção ao rosto, rodando o punho para fora e para cima.",
      image_url: "/exercises/illustrations/deslizamento-nervo-ulnar.avif",

      indicated_pathologies: ["Lesão de Manguito Rotador", "Discinesia Escapular"],
      contraindicated_pathologies: ["Luxação Aguda", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Ombro",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-rotator-cuff-2025",
        },
      ],
    },
  ),
];

// ─── GERIÁTRICO / FUNCIONAL ─────────────────────────────────────
const geriatricFunctional: PhysioDictionaryEntry[] = [
  ex(
    "exd-sentar-levantar",
    "Sentar e Levantar (5x STS)",
    "Sit-to-Stand",
    ["sts", "sentar e levantar da cadeira"],
    ["sit to stand"],
    "Geriátrico / Funcional",
    "Avaliação e treino de força de MMII e independência funcional.",
    "Lower limb strength and functional independence training.",
    {
      intensity_level: 2,
      target_outcome: ["Força", "Potência"],
      required_equipment: ["Banco/Cadeira"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Utilizar uma cadeira mais baixa ou realizar o movimento com uma carga extra no colo.",
      instruction_pt:
        "Sente-se em uma cadeira firme e levante-se completamente sem usar as mãos para apoio. Repita o movimento com controle.",
      image_url: "/exercises/illustrations/sentar-levantar.avif",

      indicated_pathologies: ["Síndrome do Túnel do Carpo", "Tendinopatia de Punho"],
      contraindicated_pathologies: ["Fratura Recente", "Luxação Aguda"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Punho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-cts",
        },
      ],
    },
  ),
  ex(
    "exd-alcance-funcional",
    "Alcance Funcional",
    "Functional Reach",
    ["alcance frontal"],
    ["forward reach"],
    "Geriátrico / Funcional",
    "Treino de equilíbrio dinâmico e limites de estabilidade.",
    "Dynamic balance and stability limits training.",
    {
      intensity_level: 1,
      target_outcome: ["Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 15,
      suggested_rpe: "4-5",
      progression_suggestion: "Realizar o alcance em diferentes direções (lateral e diagonal).",
      instruction_pt:
        "Em pé, estenda o braço para frente o máximo que conseguir sem tirar os calcanhares do chão ou perder o equilíbrio.",
      image_url: "/exercises/illustrations/alcance-funcional.avif",

      indicated_pathologies: ["Entorse de Tornozelo", "Fascite Plantar"],
      contraindicated_pathologies: ["Fratura Aguda", "Ruptura de Tendão"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Tornozelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-ankle-sprain",
        },
      ],
    },
  ),
  ex(
    "exd-caminhada-tandem",
    "Caminhada Tandem",
    "Tandem Walk",
    ["caminhada pé ante pé", "linha reta"],
    ["tandem gait"],
    "Geriátrico / Funcional",
    "Treino de equilíbrio dinâmico with a narrow base.",
    "Dynamic balance training with narrow base.",
    {
      intensity_level: 2,
      target_outcome: ["Estabilidade"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Realizar a caminhada tandem para trás ou com movimentos de cabeça (olhar para os lados).",
      instruction_pt:
        "Caminhe em linha reta, colocando um pé diretamente à frente do outro (calcanhar tocando os dedos), mantendo os braços abertos para equilíbrio.",
      image_url: "/exercises/illustrations/marcha_tandem.avif",

      indicated_pathologies: ["Entorse de Tornozelo", "Fascite Plantar"],
      contraindicated_pathologies: ["Fratura Aguda", "Ruptura de Tendão"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Tornozelo",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-ankle-sprain",
        },
      ],
    },
  ),
  ex(
    "exd-subida-degrau-assistida",
    "Subida de Degrau Assistida",
    "Assisted Step-Up",
    ["subida com apoio"],
    ["assisted step up"],
    "Geriátrico / Funcional",
    "Treino de força e funcionalidade de membros inferiores com assistência.",
    "Lower limb strength and functionality training with assistance.",
    {
      intensity_level: 2,
      target_outcome: ["Força", "Estabilidade"],
      required_equipment: ["Step/Degrau"],
      suggested_sets: 3,
      suggested_reps: 12,
      suggested_rpe: "7-8",
      progression_suggestion:
        "Reduzir gradualmente o apoio manual até realizar a subida de forma independente.",
      instruction_pt:
        "Suba um degrau apoiando-se em um corrimão ou suporte, mantendo o controle do joelho e do tronco.",
      image_url: "/exercises/illustrations/subida-degrau-assistida.avif",

      indicated_pathologies: ["Artrose", "Tendinopatia Patelar", "Pós-Operatório LCA"],
      contraindicated_pathologies: ["Fase Aguda Pós-Op", "Fratura Recente"],
      precaution_level: "supervised",
      scientific_references: [
        {
          title: "Diretrizes Clínicas e Prática Baseada em Evidências para Joelho",
          year: 2024,
          evidence_level: "CPG",
          wiki_artifact_id: "ortho-knee-oa",
        },
      ],
    },
  ),
];

export const exerciseDictionary: ExerciseEntry[] = [
  ...lowerBody,
  ...upperBody,
  ...coreSpine,
  ...functional,
  ...stretching,
  ...mobility,
  ...respiratory,
  ...neuromuscular,
  ...vestibular,
  ...neurodynamics,
  ...geriatricFunctional,
];
