// lexicon.ts — Procedure and exercise lexicon with regex patterns

import { BodyRegion, ProcedureLexiconEntry, ExerciseLexiconEntry } from "./types";

export const LEXICON_VERSION = "v1.0.0";

export const BODY_REGIONS: BodyRegion[] = [
  {
    canonical: "tibial_anterior",
    name_pt: "Tibial Anterior",
    name_en: "Tibialis Anterior",
    aliases: ["tibial anterior", "tibial", "tibial ant", "tibial maior"],
  },
  {
    canonical: "fibulares",
    name_pt: "Fibulares",
    name_en: "Peroneals",
    aliases: ["fibulares", "peroneus", "peroneais", "fibular", "peroneus longus"],
  },
  {
    canonical: "panturrilha",
    name_pt: "Panturrilha",
    name_en: "Calf",
    aliases: ["panturrilha", "cala", "triceps sural", "tríceps sural", "gemelos", "triceps sural"],
  },
  {
    canonical: "quadril",
    name_pt: "Quadril",
    name_en: "Hip",
    aliases: ["quadril", "coxa", "articulacao do quadril", "quadril"],
  },
  {
    canonical: "talo_fibular_anterior",
    name_pt: "Talo-Fibular Anterior",
    name_en: "Anterior Tibiofibular Ligament",
    aliases: ["talo fibular anterior", "talo-fibular anterior", "tf anterior", "talofibular anterior"],
  },
  {
    canonical: "regiao_dorsal_pe",
    name_pt: "Região Dorsal do Pé",
    name_en: "Dorsal Foot Region",
    aliases: ["regiao dorsal de pe", "região dorsal do pé", "dorsal do pe", "dorsum pedis", "regiao dorsal do pe", "dorsal do pé"],
  },
  {
    canonical: "pe",
    name_pt: "Pé",
    name_en: "Foot",
    aliases: ["pe", "pé", "foot"],
  },
  {
    canonical: "tornozelo",
    name_pt: "Tornozelo",
    name_en: "Ankle",
    aliases: ["tornozelo", "tob", "ankle"],
  },
  {
    canonical: "lombar",
    name_pt: "Lombar",
    name_en: "Lumbar",
    aliases: ["lombar", "lumbar", "regiao lombar"],
  },
  {
    canonical: "ombro",
    name_pt: "Ombro",
    name_en: "Shoulder",
    aliases: ["ombro", "deltoides", "shoulder", "hombro"],
  },
];

export const PROCEDURE_LEXICON: ProcedureLexiconEntry[] = [
  {
    code: "LIB_MIOFASCIAL_MANUAL",
    name_pt: "Liberação Miofascial Manual",
    name_en: "Manual Myofascial Release",
    category: "MANUAL",
    keywords: ["lib miofascial", "lib mio manual", "mfr", "liberação miofascial", "lib manual"],
    regex: "lib(?:eracao)?\\s*mio(?:fascial)?\\s*(?:manual|manualmente)?",
    equipment: [],
  },
  {
    code: "TERAPIA_COMBINADA",
    name_pt: "Terapia Combinada",
    name_en: "Combined Therapy",
    category: "ELETRO",
    keywords: ["combinada", "terapia combinada"],
    regex: "terapia\\s*combinada|combinada",
    equipment: [],
  },
  {
    code: "LASER",
    name_pt: "Laser Físico",
    name_en: "Physical Laser",
    category: "TERMO_FOTO",
    keywords: ["laser", "laser físico", "fotobiomodulação"],
    regex: "laser",
    equipment: [],
  },
  {
    code: "EENM",
    name_pt: "EENM",
    name_en: "EENM",
    category: "EENM",
    keywords: ["eenm", "eletro-neuro-muscular", "estimulação"],
    regex: "eenm",
    equipment: [],
  },
  {
    code: "TENS_ACUPUNTURA",
    name_pt: "TENS Acupuntura",
    name_en: "TENS Acupuncture",
    category: "ELETRO",
    keywords: ["tens acup", "tens acupuntura", "eletroacupuntura", "tens acup"],
    regex: "tens\\s*acup",
    equipment: [],
  },
  {
    code: "BOTA_PNEUMATICA",
    name_pt: "Bota Pneumática",
    name_en: "Pneumatic Boot",
    category: "OUTROS",
    keywords: ["bota", "bota pneumática", "compressão pneumática"],
    regex: "bota",
    equipment: ["bota_pneumatica"],
  },
];

export const EXERCISE_LEXICON: ExerciseLexiconEntry[] = [
  {
    code: "PANTURRILHA_UNI_STEP",
    name_pt: "Panturrilha Unilateral no Step",
    name_en: "Unilateral Calf Raise on Step",
    group: "TORNOZELO",
    muscles_primary: ["triceps_sural"],
    muscles_secondary: ["soleo"],
    keywords: ["panturrilha", "elevação de calcanhar", "calf raise", "unilateral", "uni", "step"],
    regex: "panturrilha\\s*(?:uni|unilateral)?\\s*no\\s*step|elevação.{0,30}?calcanhar.{0,30}?step",
    equipment: ["step"],
    default_prescription: "3x12rep",
  },
  {
    code: "SOLEO_AFUNDO",
    name_pt: "Soleo em Afundo",
    name_en: "Soleus Lunge",
    group: "QUADRIL",
    muscles_primary: ["soleo"],
    muscles_secondary: [],
    keywords: ["soleo", "adubo", "afundo"],
    regex: "soleo.{0,40}?afundo|afundo.{0,40}?soleo|lunge.{0,40}?soleo",
    equipment: [],
    default_prescription: "3x12rep",
  },
  {
    code: "EDUCATIVO_CORRIDA_PAREDE",
    name_pt: "Educativo de Corrida na Parede",
    name_en: "Wall Running Education",
    group: "CORE",
    muscles_primary: ["core"],
    muscles_secondary: [],
    keywords: ["educativo", "corrida", "parede"],
    regex: "educativo.{0,30}?corrida.{0,30}?parede|corrida.{0,30}?parede",
    equipment: ["parede"],
    default_prescription: "3x10rep",
  },
  {
    code: "TIBIAL_ANTERIOR_BATENDO_PE",
    name_pt: "Tibial Anterior Batendo o Pé",
    name_en: "Tibialis Anterior Tapping Foot",
    group: "TORNOZELO",
    muscles_primary: ["tibial_anterior"],
    muscles_secondary: ["fibulares"],
    keywords: ["tibial", "batendo"],
    regex: "tibial\\s*anterior.{0,40}?batendo.{0,20}?(?:o\\s*)?(?:pe|p)\\b|batendo.{0,30}?(?:o\\s*)?(?:pe|p)\\b.{0,40}?tibial",
    equipment: [],
    default_prescription: "3x30s",
  },
  {
    code: "FIBULARES_SIRI",
    name_pt: "Fibulares Siri",
    name_en: "Peroneals Siri",
    group: "TORNOZELO",
    muscles_primary: ["fibulares"],
    muscles_secondary: [],
    keywords: ["fibulares", "siri", "sirt", "invertors"],
    regex: "fibulares.{0,20}?siri|siri.{0,20}?fibulares",
    equipment: ["thera_band"],
    default_prescription: "3x30s",
  },
];

// Exportação para compatibilidade com código existente
export function getProcedureLexicon(): { procedures: ProcedureLexiconEntry[]; regions: BodyRegion[] } {
  return {
    procedures: PROCEDURE_LEXICON,
    regions: BODY_REGIONS,
  };
}
