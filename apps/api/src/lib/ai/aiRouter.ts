import { TaskType, AI_TASK_LIMITS, AI_TASK_PRIVACY_LEVELS } from "./aiTasks";
import { calculateCost } from "./aiCost";
import { AIRouterError } from "./aiErrors";
import { runWorkersAI, runGemini } from "./aiProviders";
import { sanitizePrompt } from "./sanitizeClinicalPrompt";
import { validateModelPolicy } from "./modelPolicy";
import { createModelRegistry } from "./modelRegistry";
// Stubbing db import - would normally be imported from @fisioflow/db
// import { db } from "@fisioflow/db";
// import { aiUsageEvents } from "@fisioflow/db/schema";

export type ComplexityLevel = "low" | "medium" | "high";

export interface AIRouterConfig {
  env: any;
  organizationId: string;
  userId: string;
  patientId?: string;
  patientName?: string;
  taskType: TaskType;
  complexity?: ComplexityLevel;
}

export class AIRouter {
  constructor(private config: AIRouterConfig) {}

  async checkBudget() {
    if (this.config.env.AI_ROUTER_ENABLED === "false" || this.config.env.AI_ROUTER_ENABLED === false) {
      throw new AIRouterError("AI Router está desativado por feature flag.", "FEATURE_DISABLED");
    }

    const dailyLimit = parseFloat(this.config.env.AI_DAILY_BUDGET_BRL || "50.00");
    const currentDailyUsage = 0; 
    if (currentDailyUsage >= dailyLimit) {
      throw new AIRouterError("Daily AI budget exceeded", "BUDGET_EXCEEDED");
    }
  }

  private determineComplexity(taskType: TaskType, prompt: string): ComplexityLevel {
    const highComplexityTasks: TaskType[] = [
      "clinical_reasoning",
      "patient_longitudinal_summary",
      "treatment_planning",
      "patient_360_analysis",
      "document_analysis",
    ];
    const mediumComplexityTasks: TaskType[] = [
      "soap_draft",
      "clinical_summary",
      "discharge_summary",
      "patient_360_analysis",
      "soap_evolution_generation",
    ];

    if (highComplexityTasks.includes(taskType)) return "high";
    if (mediumComplexityTasks.includes(taskType)) return "medium";
    return "low";
  }

  private selectModel(taskType: TaskType, complexity: ComplexityLevel, env: any): string {
    const registry = createModelRegistry(env);
    
    // High complexity → frontier models via Gateway
    if (complexity === "high") {
      if (taskType === "image_analysis" || taskType === "document_analysis") {
        return "gemini-3.5-flash"; // 1M context, multimodal
      }
      if (taskType === "patient_360_analysis" || taskType === "treatment_planning") {
        return "claude-sonnet-5"; // Superior clinical reasoning
      }
      return "gpt-5-mini"; // General high-quality reasoning
    }

    // Medium complexity → best free Workers AI models
    if (complexity === "medium") {
      if (taskType === "image_analysis") {
        return "glm-5.3-flash"; // Free multimodal
      }
      return "glm-5.3-flash"; // Best free model with thinking
    }

    // Low complexity → fast free models
    return env.AI_DEFAULT_CHEAP_MODEL || "@cf/meta/llama-3.1-8b-instruct-fast";
  }

  async run(prompt: string, forceModel?: string): Promise<string> {
    const { env, taskType, organizationId } = this.config;
    const complexity = this.config.complexity || this.determineComplexity(taskType, prompt);

    const tokenLimit = AI_TASK_LIMITS[taskType];
    if (!tokenLimit) {
      throw new AIRouterError(`Unknown taskType: ${taskType}`, "UNKNOWN_TASK");
    }
    
    if (prompt.length / 4 > tokenLimit) {
      throw new AIRouterError(`Estimated tokens exceed limit for task ${taskType}`, "TOKEN_LIMIT_EXCEEDED");
    }

    await this.checkBudget();

    const primaryModel = forceModel || this.selectModel(taskType, complexity, env);
    validateModelPolicy(primaryModel, taskType as any);

    const provider = primaryModel.includes("gemini") ? "google" : "workers-ai";
    let responseText = "";
    let inputTokens = 0;
    let outputTokens = 0;
    let latencyMs = 0;
    let redactedLog: string[] = [];

    const exposureLevel = AI_TASK_PRIVACY_LEVELS[taskType];
    const { sanitizedPrompt, redactedEntities } = sanitizePrompt(prompt, {
      level: exposureLevel,
      patientName: this.config.patientName,
      provider
    });
    
    redactedLog = redactedEntities;

    const startTime = Date.now();
    const providerOptions = {
      organizationId,
      taskType,
      cacheTtl: taskType.includes("report") || taskType.includes("analysis") ? 7200 : 3600,
    };

    try {
      if (provider === "google") {
        const res = await runGemini(env, primaryModel, sanitizedPrompt, providerOptions);
        responseText = res.text;
        inputTokens = res.inputTokens;
        outputTokens = res.outputTokens;
      } else {
        const res = await runWorkersAI(env, primaryModel, sanitizedPrompt, providerOptions);
        responseText = res.text;
        inputTokens = res.inputTokens;
        outputTokens = res.outputTokens;
      }
    } catch {
      // Fallback chain: frontier → best free → fast free
      const fallbackModels = [
        "glm-5.3-flash",
        "glm-5.2",
        "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
        "@cf/meta/llama-3.1-8b-instruct-fast",
      ].filter(m => m !== primaryModel);

      for (const fallbackModel of fallbackModels) {
        try {
          const fallbackProvider = "workers-ai";
          const fbSanitize = sanitizePrompt(prompt, {
            level: exposureLevel,
            patientName: this.config.patientName,
            provider: fallbackProvider
          });
          
          const res = await runWorkersAI(env, fallbackModel, fbSanitize.sanitizedPrompt, providerOptions);
          responseText = res.text;
          inputTokens = res.inputTokens;
          outputTokens = res.outputTokens;
          break;
        } catch (fallbackError: any) {
          console.warn(`[AI_ROUTER] Fallback ${fallbackModel} failed:`, fallbackError.message);
        }
      }

      if (!responseText) {
        throw new AIRouterError("All AI providers failed", "PROVIDERS_FAILED");
      }
    } finally {
      latencyMs = Date.now() - startTime;
      
      const { estimatedCostBrl } = calculateCost(primaryModel, inputTokens, outputTokens);
      console.log(`[AI_ROUTER] Org=${organizationId}, Task=${taskType}, Complexity=${complexity}, Model=${primaryModel}, CostBRL=${estimatedCostBrl}, Latency=${latencyMs}ms, Redacted=[${redactedLog.join(",")}]`);
    }

    return responseText;
  }
}
