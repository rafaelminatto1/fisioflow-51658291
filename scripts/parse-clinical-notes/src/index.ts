import { parseObservacao } from "./parser";
import { getProcedureLexicon, LEXICON_VERSION } from "./lexicon";

export { parseObservacao, LEXICON_VERSION };
export type {
  ParseResult,
  ProcedureMatch,
  ExerciseMatch,
  SideDetection,
  BodyRegionMatch,
} from "./types";
export { BODY_REGIONS, PROCEDURE_LEXICON, EXERCISE_LEXICON } from "./lexicon";
export type { BodyRegion, ProcedureLexiconEntry, ExerciseLexiconEntry } from "./types";

export { getProcedureLexicon };
