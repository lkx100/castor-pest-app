import {InferenceSession, Tensor} from 'onnxruntime-react-native';
import ImageResizer from '@bam.tech/react-native-image-resizer';
import {Platform} from 'react-native';
import * as RNFS from 'react-native-fs';
import * as jpeg from 'jpeg-js';
import {Buffer} from 'buffer';

/* ================= CONFIG ================= */

const INPUT_SIZE = 224;

const MEAN = [0.485, 0.456, 0.406];
const STD  = [0.229, 0.224, 0.225];

const CLASS_LABELS: {[key: number]: string} = {
  0: 'Healthy leaf',
  1: 'Semilooper',
  2: 'Spodoptera',
};

/* ================= MODEL REGISTRY ================= */

export interface ModelConfig {
  id: string;
  filename: string;
  label: string;
}

export const MODEL_REGISTRY: ModelConfig[] = [
  {id: 'yolovit', filename: 'YoloViT.onnx', label: 'Yolo-ViT'},
  {id: 'fusion', filename: 'fusion.onnx', label: 'ResNet-Swin'},
  {id: 'efficientnetV2', filename: 'EfficientNetV2_S.onnx', label: 'EfficientNetV2-S'},
];

export const DEFAULT_MODEL_ID = MODEL_REGISTRY[0].id;

export function getAvailableModels(): ModelConfig[] {
  return MODEL_REGISTRY;
}

function getModelConfig(modelId: string): ModelConfig {
  const config = MODEL_REGISTRY.find(m => m.id === modelId);
  if (!config) {
    throw new Error(`Unknown model ID: ${modelId}`);
  }
  return config;
}

/* =================================================== */

const DEBUG = true;
const log = (...a: unknown[]) => DEBUG && console.log('[Inference]', ...a);

/* ========================================== */

let session: InferenceSession | null = null;
let cachedModelPath: string | null = null;
let currentModelId: string | null = null;

/* ---------- Model loading ---------- */

async function resolveModelPath(modelId: string): Promise<string> {
  const config = getModelConfig(modelId);
  const modelName = config.filename;

  // If same model is already cached, return it
  if (cachedModelPath && currentModelId === modelId && await RNFS.exists(cachedModelPath)) {
    return cachedModelPath;
  }

  if (Platform.OS === 'android') {
    const dst = `${RNFS.CachesDirectoryPath}/${modelName}`;
    if (!(await RNFS.exists(dst))) {
      log('Copying model to cache...', modelName);
      try {
        await RNFS.copyFileAssets(modelName, dst);
      } catch (copyError) {
        throw new Error(
          `Model file "${modelName}" not found in app assets. ` +
          `Please ensure the file exists in android/app/src/main/assets/`
        );
      }
    }
    // Verify the copy succeeded
    if (!(await RNFS.exists(dst))) {
      throw new Error(
        `Failed to copy model "${modelName}" to cache. ` +
        `The file may not exist in android/app/src/main/assets/`
      );
    }
    cachedModelPath = dst;
    return dst;
  }

  // iOS
  const iosPath = `${RNFS.MainBundlePath}/${modelName}`;
  if (!(await RNFS.exists(iosPath))) {
    throw new Error(
      `Model file "${modelName}" not found in app bundle. ` +
      `Please ensure the file is added to the Xcode project.`
    );
  }
  cachedModelPath = iosPath;
  return cachedModelPath;
}

async function loadModel(modelId: string): Promise<InferenceSession> {
  // If same model is already loaded, return existing session
  if (session && currentModelId === modelId) {
    return session;
  }

  // Release previous model if switching
  if (session && currentModelId !== modelId) {
    log('Switching model from', currentModelId, 'to', modelId);
    releaseModel();
  }

  const path = await resolveModelPath(modelId);
  log('Loading model:', path);

  session = await InferenceSession.create(path);
  currentModelId = modelId;
  log('Inputs:', session.inputNames);
  log('Outputs:', session.outputNames);

  return session;
}

/* ---------- Image preprocessing ---------- */

async function preprocessImage(uri: string): Promise<Float32Array> {
  const resized = await ImageResizer.createResizedImage(
    uri,
    INPUT_SIZE,
    INPUT_SIZE,
    'JPEG',
    100,
    0,
    undefined, // outputPath (use default cache)
    false,     // keepMeta
    {mode: 'stretch'}, // Force exact 224x224 dimensions
  );

  const base64 = await RNFS.readFile(resized.uri, 'base64');
  const buffer = Buffer.from(base64, 'base64');
  const decoded = jpeg.decode(buffer, {useTArray: true});

  if (
    decoded.width !== INPUT_SIZE ||
    decoded.height !== INPUT_SIZE
  ) {
    throw new Error(
      `Decoded image has wrong size: ${decoded.width}x${decoded.height}`,
    );
  }

  const {data} = decoded; // RGBA
  const chw = new Float32Array(3 * INPUT_SIZE * INPUT_SIZE);

  for (let y = 0; y < INPUT_SIZE; y++) {
    for (let x = 0; x < INPUT_SIZE; x++) {
      const pixelIndex = (y * INPUT_SIZE + x) * 4;
      const r = data[pixelIndex]     / 255;
      const g = data[pixelIndex + 1] / 255;
      const b = data[pixelIndex + 2] / 255;

      const idx = y * INPUT_SIZE + x;

      chw[idx]                       = (r - MEAN[0]) / STD[0];
      chw[idx + INPUT_SIZE ** 2]     = (g - MEAN[1]) / STD[1];
      chw[idx + 2 * INPUT_SIZE ** 2] = (b - MEAN[2]) / STD[2];
    }
  }

  return chw;
}

/* ---------- Postprocessing ---------- */

function softmax(logits: Float32Array): number[] {
  const max = Math.max(...logits);
  const exps = Array.from(logits, v => Math.exp(v - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map(v => v / sum);
}

/* ---------- Public API ---------- */

export async function runInference(imageUri: string, modelId: string = DEFAULT_MODEL_ID) {
  const totalStart = Date.now();

  const model = await loadModel(modelId);

  /* ---- Preprocessing ---- */
  const preprocessStart = Date.now();
  const inputData = await preprocessImage(imageUri);
  const preprocessingTime = Date.now() - preprocessStart;

  /* ---- Inference ---- */
  const inputName = model.inputNames[0];
  const tensor = new Tensor(
    'float32',
    inputData,
    [1, 3, INPUT_SIZE, INPUT_SIZE],
  );

  const inferenceStart = Date.now();
  const outputs = await model.run({[inputName]: tensor});
  const inferenceTime = Date.now() - inferenceStart;

  /* ---- Postprocessing ---- */
  const postprocessStart = Date.now();

  const outputName = model.outputNames[0];
  const logits = outputs[outputName].data as Float32Array;

  const probabilities = softmax(logits);

  let maxIdx = 0;
  for (let i = 1; i < probabilities.length; i++) {
    if (probabilities[i] > probabilities[maxIdx]) {
      maxIdx = i;
    }
  }

  const allProbabilities = probabilities.map((p, i) => ({
    className: CLASS_LABELS[i] ?? `Class ${i}`,
    probability: p,
  }));

  allProbabilities.sort((a, b) => b.probability - a.probability);

  const postprocessingTime = Date.now() - postprocessStart;
  const totalTime = Date.now() - totalStart;

  return {
    className: CLASS_LABELS[maxIdx] ?? `Class ${maxIdx}`,
    confidence: probabilities[maxIdx],
    allProbabilities,
    rawOutput: Array.from(probabilities),
    timing: {
      preprocessing: preprocessingTime,
      inference: inferenceTime,
      postprocessing: postprocessingTime,
      total: totalTime,
    },
  };
}

export function releaseModel() {
  session = null;
  currentModelId = null;
  cachedModelPath = null;
}

// Alias for backward compatibility
export const unloadModel = releaseModel;