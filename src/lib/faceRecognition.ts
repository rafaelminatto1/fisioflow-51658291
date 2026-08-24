import * as faceapi from "@vladmandic/face-api";

// Path to the models directory. 
// We will need to place the model files in public/models/face-api
const MODEL_URL = "/models/face-api";

let isModelsLoaded = false;

export async function loadFaceApiModels() {
  if (isModelsLoaded) return;
  try {
    // Carrega os 3 modelos essenciais para reconhecimento facial
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
    ]);
    isModelsLoaded = true;
    console.log("Modelos Face-API carregados com sucesso.");
  } catch (error) {
    console.error("Erro ao carregar modelos Face-API:", error);
    throw error;
  }
}

/**
 * Captura o frame atual de um elemento <video> e extrai o descritor biométrico
 * Retorna um Float32Array(128) se detectar rosto humano.
 */
export async function extractFaceVector(videoElement: HTMLVideoElement): Promise<Float32Array | null> {
  if (!isModelsLoaded) {
    await loadFaceApiModels();
  }

  // Detecta usando TinyFaceDetector (ótimo para performance real-time)
  const detection = await faceapi
    .detectSingleFace(videoElement, new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.6 }))
    .withFaceLandmarks()
    .withFaceDescriptor();

  if (!detection) {
    return null;
  }

  return detection.descriptor; // Float32Array(128)
}

/**
 * Converter Float32Array para array normal numérico para trafegar via JSON para a API
 */
export function descriptorToArray(descriptor: Float32Array): number[] {
  return Array.from(descriptor);
}
