export { request, requestPublic } from "./base";

export * from "./admin";
export * from "./billing";
export * from "./boards";
export * from "./clinical";
export * from "./communications";
export * from "./contacts";
export * from "./crmAutomations";
export * from "./nps";
export * from "./referrals";
export * from "./documents";
export * from "./doctors";
export * from "./events";
export * from "./exercises";
export * from "./feedback";
export * from "./financial";
export * from "./gamification";
export * from "./iaStudio";
export * from "./imaging";
export * from "./insights";
export * from "./knowledge";
export * from "./notes";
export * from "./marketing";
export * from "./operations";
export * from "./patients";
export * from "./scheduling";
export * from "./system";
export * from "./tracking";
export * from "./clinicMetrics";
export * from "./presence";
export * from "./intake";

// export { biomechanicsApi, type BiomechanicsData } from "./clinical"; // Replaced by the module above

export { appointmentsApi } from "./appointments";
export { exercisesApi, exerciseTemplatesApi, protocolsApi, templatesApi } from "./exercises";
export {
  exerciseSessionsApi,
  telemedicineApi,
  documentSignaturesApi,
  exercisePlansApi,
  exerciseVideosApi,
} from "./rehab";
export {
  biomechanicsApi as biomechanicsAssessmentsApi,
  type BiomechanicsAssessment,
} from "./biomechanics";

export type {
  PatientLifecycleEvent,
  PatientOutcomeMeasure,
  PatientSessionMetrics,
  PatientPrediction,
  PatientRiskScore,
  PatientInsight,
  PatientGoalTracking,
  ClinicalBenchmark,
} from "@/types/patientAnalytics";

export type {
  ClinicalTestTemplateRecord,
  PatientChallengeRow,
  WeeklyChallengeRow,
  EvaluationFormFieldRow,
  EvaluationFormRow,
  EvaluationFormWithFieldsRow,
  PatientEvaluationResponseRow,
  PatientEvaluationResponseStatus,
  GamificationProfileRow,
  DailyQuestRow,
  AchievementRow,
  AchievementLogRow,
  XpTransactionRow,
  GamificationLeaderboardRow,
  ShopItemRow,
  UserInventoryRow,
  GamificationSettingRow,
  GamificationStats,
  AtRiskPatient,
  PopularAchievement,
  QuestDefinitionRow,
  Protocol,
} from "@/types/workers";
export * from "./messaging";
export * from "./groups";
export * from "./patientMedia";
export {
  packagesApi,
  type SessionPackage,
  type PatientPackage,
  type PackageStats,
} from "./packages";
