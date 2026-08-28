// types.ts — Shared types for clinical parser

export interface SideDetection {
  side: "D" | "E" | "B" | "U" | null;
  raw: string | null;
  start: number | null;
  end: number | null;
}

export interface BodyRegionMatch {
  canonical: string;
  name_pt: string;
  raw: string;
  start: number;
  end: number;
}

export interface ProcedureMatch {
  code: string;
  name_pt: string;
  name_en: string;
  category: string;
  side: SideDetection;
  body_regions: BodyRegionMatch[];
  equipment: string[];
  source_start: number;
  source_end: number;
  raw_text: string;
}

export interface ExerciseMatch {
  code: string;
  name_pt: string;
  name_en: string;
  group: string;
  muscles_primary: string[];
  muscles_secondary: string[];
  prescription: string | null;
  equipment: string[];
  sets: number | null;
  repetitions: number | null;
  duration_seconds: number | null;
  source_start: number;
  source_end: number;
  raw_text: string;
  laterality: "D" | "E" | "B" | "U" | null;
}

export interface ParseResult {
  procedures: ProcedureMatch[];
  exercises: ExerciseMatch[];
  confidence: number;
  lexicon_version: string;
}

export interface BodyRegion {
  canonical: string;
  name_pt: string;
  name_en: string;
  aliases: string[];
}

export interface ProcedureLexiconEntry {
  code: string;
  name_pt: string;
  name_en: string;
  category: string;
  keywords: string[];
  regex: string;
  equipment: string[];
}

export interface ExerciseLexiconEntry {
  code: string;
  name_pt: string;
  name_en: string;
  group: string;
  muscles_primary: string[];
  muscles_secondary: string[];
  keywords: string[];
  regex: string;
  equipment: string[];
  default_prescription: string;
}
