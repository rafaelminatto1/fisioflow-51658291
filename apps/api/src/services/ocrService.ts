import type { Env } from "../types/env";
import { callAIVision } from "../lib/ai/callAI";

export interface OCROptions {
  language?: string;
  generateSummary?: boolean;
}

export interface OCRResult {
  extractedText: string;
  summary?: string;
  detectedType?: string;
  findings?: string[];
}

export async function processExamOCR(
  env: Env,
  imageBuffer: Uint8Array,
  options?: OCROptions
): Promise<OCRResult> {
  // Convert Uint8Array to base64
  const imageBase64 = btoa(String.fromCharCode(...imageBuffer));

  try {
    const prompt = `Analise este laudo/exame médico de fisioterapia e reabilitação:
1. Extraia todo o texto relevante (laudo, conclusão, valores de referência).
2. Forneça um breve resumo dos achados clínicos principais para o fisioterapeuta.
Responda em formato JSON com as chaves: "extractedText", "summary", "detectedType", "findings" (array de strings).`;

    const result = await callAIVision(env, {
      model: "glm-5.3-flash",
      imageBase64: imageBase64,
      imageMimeType: "image/jpeg",
      prompt,
      organizationId: "system",
    });

    const responseText = result.content;

    // Tenta fazer o parse do JSON retornado pela IA
    try {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          extractedText: parsed.extractedText || responseText,
          summary: parsed.summary || "",
          detectedType: parsed.detectedType || "Exame Geral",
          findings: Array.isArray(parsed.findings) ? parsed.findings : [],
        };
      }
    } catch {
      // Se não for JSON estrito, retorna o texto puro
    }

    return {
      extractedText: responseText,
      summary: responseText.slice(0, 300),
      detectedType: "Exame",
      findings: [],
    };
  } catch (error) {
    console.error("[OCR Service] Failed to process image with Workers AI:", error);
    return {
      extractedText: "",
      summary: "Falha ao processar OCR da imagem.",
      findings: [],
    };
  }
}
