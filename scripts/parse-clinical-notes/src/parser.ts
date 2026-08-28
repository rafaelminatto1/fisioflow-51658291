// parser.ts — Main clinical text parser

import {
  ParseResult,
  SideDetection,
  BodyRegionMatch,
  ProcedureMatch,
  ExerciseMatch,
  BodyRegion,
  ProcedureLexiconEntry,
  ExerciseLexiconEntry,
} from "./types";

import {
  BODY_REGIONS,
  PROCEDURE_LEXICON,
  EXERCISE_LEXICON,
  LEXICON_VERSION,
} from "./lexicon";

export function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^\w\s\/'\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function detectSide(text: string, _context: string): SideDetection {
  const fullText = text.toLowerCase();

  // Check for explicit side markers - D or E as standalone at end
  // Use word boundary to avoid matching letters in words
  const rightMatch = fullText.match(/\s+d\s*$/);
  if (rightMatch) {
    return { side: "D", raw: "D", start: rightMatch.index ?? null, end: null };
  }

  const leftMatch = fullText.match(/\s+e\s*$/);
  if (leftMatch) {
    return { side: "E", raw: "E", start: leftMatch.index ?? null, end: null };
  }

  // Bilateral
  if (/(?:\s|,)cada lado|bilater|B\b/i.test(fullText)) {
    return { side: "B", raw: "B", start: null, end: null };
  }

  // Unilateral - only match standalone "uni"
  if (/\buni\b/i.test(fullText)) {
    return { side: "U", raw: "Uni", start: null, end: null };
  }

  return { side: null, raw: null, start: null, end: null };
}

export function extractPrescription(text: string): {
  prescription: string | null;
  sets: number | null;
  repetitions: number | null;
  duration_seconds: number | null;
} {
  // Match EENM format FIRST (15/10/5') - has priority over other formats
  const eenmMatch = text.match(/(\d+)\s*\/\s*(\d+)\s*\/\s*(\d+)\s*'/i);
  if (eenmMatch) {
    return {
      prescription: `${eenmMatch[1]}/${eenmMatch[2]}/${eenmMatch[3]}'`,
      sets: null,
      repetitions: null,
      duration_seconds: parseInt(eenmMatch[3], 10) * 60,
    };
  }

  // Match sets x reps format: 3x10rep, 2x10rep
  const setsRepsMatch = text.match(/(\d+)\s*[xX]\s*(\d+)\s*(rep|reps)/i);
  if (setsRepsMatch) {
    return {
      prescription: `${setsRepsMatch[1]}x${setsRepsMatch[2]}rep`,
      sets: parseInt(setsRepsMatch[1], 10),
      repetitions: parseInt(setsRepsMatch[2], 10),
      duration_seconds: null,
    };
  }

  // Match duration format: 3x30' (3 series of 30 seconds)
  const durationMatch = text.match(/(\d+)\s*[xX]\s*(\d+)\s*'/i);
  if (durationMatch) {
    return {
      prescription: `${durationMatch[1]}x${durationMatch[2]}'`,
      sets: parseInt(durationMatch[1], 10),
      repetitions: null,
      duration_seconds: parseInt(durationMatch[2], 10) * 60,
    };
  }

  return { prescription: null, sets: null, repetitions: null, duration_seconds: null };
}

function extractBodyRegions(
  text: string,
  regions: BodyRegion[],
): BodyRegionMatch[] {
  const results: BodyRegionMatch[] = [];
  const textLower = text.toLowerCase();

  for (const region of regions) {
    for (const alias of [...region.aliases, region.canonical]) {
      const aliasLower = alias.toLowerCase();
      let idx = textLower.indexOf(aliasLower);
      while (idx !== -1) {
        results.push({
          canonical: region.canonical,
          name_pt: region.name_pt,
          raw: text.slice(idx, idx + alias.length),
          start: idx,
          end: idx + alias.length,
        });
        idx = textLower.indexOf(aliasLower, idx + 1);
      }
    }
  }

  // Deduplicate by start position (keep longest match at each position)
  results.sort((a, b) => a.start - b.start);
  const deduped: BodyRegionMatch[] = [];
  for (let i = 0; i < results.length; i++) {
    if (i > 0 && results[i].start === results[i - 1].start) {
      const prev = deduped[deduped.length - 1];
      if (results[i].end > prev.end) {
        deduped[deduped.length - 1] = results[i];
      }
    } else {
      deduped.push(results[i]);
    }
  }

  return deduped;
}

function parseProcedures(
  normalized: string,
  raw: string,
  lexicon: ProcedureLexiconEntry[],
): ProcedureMatch[] {
  const results: ProcedureMatch[] = [];
  const normalizedLower = normalized.toLowerCase();
  const usedPositions: { start: number; end: number }[] = [];

  // Sort by source index to maintain order, then deduplicate overlapping matches
  const matches: { entry: ProcedureLexiconEntry; matchStart: number; matchEnd: number; matchedText: string }[] = [];

  for (const procEntry of lexicon) {
    const regex = new RegExp(procEntry.regex, "i");
    const match = normalizedLower.match(regex);
    if (match) {
      const matchStart = match.index ?? 0;
      const matchEnd = matchStart + match[0].length;
      matches.push({ entry: procEntry, matchStart, matchEnd, matchedText: match[0] });
    }
  }

  // Deduplicate: if EENM and EENM_TRICEPS_SURAL both match, keep only EENM (the more general one)
  // Since EENM_TRICEPS_SURAL has the same regex as EENM, we dedupe by regex overlap
  const dedupedMatches = matches.filter((m, idx) => {
    // Check if this match overlaps with a previous one
    for (let j = 0; j < idx; j++) {
      const prev = matches[j];
      if (m.matchStart >= prev.matchStart && m.matchStart < prev.matchEnd) {
        // Overlap - keep the more specific one (longer code name or different keyword)
        // Since EENM and EENM_TRICEPS_SURAL have same regex/length, just keep first
        return false;
      }
    }
    return true;
  });

  for (const { entry: procEntry, matchStart, matchEnd, matchedText } of dedupedMatches) {
    const afterMatch = normalizedLower.slice(matchEnd, matchEnd + 200);
    const side = detectSide(afterMatch, normalizedLower);

    // Find the raw text segment
    const rawLower = raw.toLowerCase();
    const rawIdx = rawLower.indexOf(matchedText, matchStart);
    const segmentText = raw.slice(rawIdx, rawIdx + 300);

    const bodyRegions = extractBodyRegions(segmentText, BODY_REGIONS);

    results.push({
      code: procEntry.code,
      name_pt: procEntry.name_pt,
      name_en: procEntry.name_en,
      category: procEntry.category,
      side,
      body_regions: bodyRegions,
      equipment: procEntry.equipment,
      source_start: matchStart,
      source_end: matchEnd,
      raw_text: matchedText,
    });
  }

  // Handle trailing D/E at end of entire observacao
  if (results.length > 0) {
    const lastResult = results[results.length - 1];
    const trailingMatch = raw.match(/\s+([DE])\s*$/);
    if (trailingMatch) {
      lastResult.side = {
        side: trailingMatch[1] as "D" | "E",
        raw: trailingMatch[1],
        start: raw.length - trailingMatch[0].length,
        end: raw.length,
      };
    }
  }

  return results;
}

function parseExercises(
  normalized: string,
  raw: string,
  exerciseLexicon: ExerciseLexiconEntry[],
): ExerciseMatch[] {
  const results: ExerciseMatch[] = [];
  const normalizedLower = normalized.toLowerCase();

  // Don't split by "/" — instead parse over the full normalized text
  // This fixes issues where "Tibial anterior batendo o pé 3x30' / Siri para fibulares"
  // should match BOTH exercises
  for (const exercise of exerciseLexicon) {
    const regex = new RegExp(exercise.regex, "i");
    const match = normalizedLower.match(regex);
    if (match) {
      const globalIdx = match.index ?? 0;

      // Find the corresponding raw text - search in a wider window around the match
      const rawLower = raw.toLowerCase();
      const rawIdx = rawLower.indexOf(match[0], globalIdx);

      // Look at raw text around the match for prescription and equipment
      const segmentStart = Math.max(0, rawIdx - 10);
      const segmentEnd = Math.min(raw.length, rawIdx + 200);
      const segmentRaw = raw.slice(segmentStart, segmentEnd);

      const prescription = extractPrescription(segmentRaw);
      const laterality = detectSide(segmentRaw, segmentRaw).side;

      // Check for equipment in the full text segment
      const equipment: string[] = [];
      if (/\baqua\s*bag\b/i.test(segmentRaw)) equipment.push("acqua_bag");
      if (/thera\s*band/i.test(segmentRaw)) equipment.push("thera_band");
      if (/\bstep\b/i.test(segmentRaw)) equipment.push("step");
      if (/\bparede\b/i.test(segmentRaw)) equipment.push("parede");

      // Avoid duplicate equipment from the lexicon entry
      const allEquipment = [...exercise.equipment];
      for (const eq of equipment) {
        if (!allEquipment.includes(eq)) allEquipment.push(eq);
      }

      results.push({
        code: exercise.code,
        name_pt: exercise.name_pt,
        name_en: exercise.name_en,
        group: exercise.group,
        muscles_primary: exercise.muscles_primary,
        muscles_secondary: exercise.muscles_secondary,
        prescription: prescription.prescription,
        equipment: allEquipment,
        sets: prescription.sets,
        repetitions: prescription.repetitions,
        duration_seconds: prescription.duration_seconds,
        source_start: globalIdx,
        source_end: globalIdx + match[0].length,
        raw_text: match[0],
        laterality,
      });
    }
  }

  return results;
}

export function parseObservacao(rawObservacao: string): ParseResult {
  const normalized = normalizeText(rawObservacao);

  const procedures = parseProcedures(normalized, rawObservacao, PROCEDURE_LEXICON);
  const exercises = parseExercises(normalized, rawObservacao, EXERCISE_LEXICON);

  const totalMatches = procedures.length + exercises.length;
  let confidence: number;

  if (totalMatches >= 3) confidence = 0.95;
  else if (totalMatches >= 1) confidence = 0.85;
  else confidence = 0.3;

  // Boost confidence if specific keywords matched
  if (procedures.filter((p) => p.source_start !== -1).length > 0) confidence += 0.05;
  if (exercises.filter((e) => e.source_start !== -1).length > 0) confidence += 0.03;
  confidence = Math.min(confidence, 1.0);

  return {
    procedures,
    exercises,
    confidence,
    lexicon_version: LEXICON_VERSION,
  };
}
