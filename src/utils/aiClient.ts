import {PhotoAdjustments} from '../types/studio';

export interface GeminiHealthStatus {
  available: boolean;
  model: string;
  runtime?: string;
  features?: string[];
}

export interface PhotoEnhanceResponse {
  model: string;
  style: 'natural' | 'editorial' | 'vivid' | 'cinematic';
  summary: string;
  adjustments: Partial<PhotoAdjustments>;
}

export interface PhotoAnalyzeResponse {
  model: string;
  sceneType: string;
  lighting: string;
  colorBalance: string;
  composition: string;
  exposureScore: number;
  sharpnessScore: number;
  strengths: string[];
  recommendations: string[];
  suggestedAdjustments: Partial<PhotoAdjustments>;
}

export interface PhotoRetouchResponse {
  model: string;
  intensity: 'subtle' | 'natural' | 'studio';
  portraitDetected: boolean;
  assessment: string;
  retouchAdjustments: Partial<PhotoAdjustments>;
}

export async function checkGeminiHealth(): Promise<GeminiHealthStatus> {
  try {
    const res = await fetch('/api/gemini/health', {
      method: 'GET',
      headers: {Accept: 'application/json'},
    });
    if (!res.ok) {
      return {available: false, model: 'gemini-4-hydrogen'};
    }
    const data = (await res.json()) as Partial<GeminiHealthStatus>;
    return {
      available: Boolean(data.available),
      model: typeof data.model === 'string' ? data.model : 'gemini-4-hydrogen',
      runtime: typeof data.runtime === 'string' ? data.runtime : undefined,
      features: Array.isArray(data.features) ? data.features : undefined,
    };
  } catch {
    return {available: false, model: 'gemini-4-hydrogen'};
  }
}

export function canvasToOptimizedJpegBase64(
  sourceCanvas: HTMLCanvasElement,
  maxDim = 1024,
  quality = 0.84
): {imageBase64: string; mimeType: 'image/jpeg'} {
  const sw = Math.max(1, sourceCanvas.width);
  const sh = Math.max(1, sourceCanvas.height);
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const tw = Math.max(1, Math.round(sw * scale));
  const th = Math.max(1, Math.round(sh * scale));

  const temp = document.createElement('canvas');
  temp.width = tw;
  temp.height = th;
  const ctx = temp.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas context for AI encoding.');
  }
  ctx.drawImage(sourceCanvas, 0, 0, tw, th);
  const dataUrl = temp.toDataURL('image/jpeg', quality);
  const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');
  return {imageBase64: base64, mimeType: 'image/jpeg'};
}

async function postGeminiJson<T>(endpoint: string, payload: unknown): Promise<T> {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(payload),
  });

  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    // non-JSON upstream error
  }

  if (!res.ok) {
    const errMsg =
      typeof parsed.error === 'string' && parsed.error.trim()
        ? parsed.error
        : `HTTP ${res.status}`;
    throw new Error(errMsg);
  }

  return parsed as unknown as T;
}

export async function requestAutoEnhance(
  sourceCanvas: HTMLCanvasElement,
  lang: 'es' | 'en',
  style: 'natural' | 'editorial' | 'vivid' | 'cinematic'
): Promise<PhotoEnhanceResponse> {
  const {imageBase64, mimeType} = canvasToOptimizedJpegBase64(sourceCanvas);
  return postGeminiJson<PhotoEnhanceResponse>('/api/gemini/photo-enhance', {
    imageBase64,
    mimeType,
    lang,
    style,
  });
}

export async function requestImageAnalysis(
  sourceCanvas: HTMLCanvasElement,
  lang: 'es' | 'en'
): Promise<PhotoAnalyzeResponse> {
  const {imageBase64, mimeType} = canvasToOptimizedJpegBase64(sourceCanvas);
  return postGeminiJson<PhotoAnalyzeResponse>('/api/gemini/photo-analyze', {
    imageBase64,
    mimeType,
    lang,
  });
}

export async function requestSmartRetouch(
  sourceCanvas: HTMLCanvasElement,
  lang: 'es' | 'en',
  intensity: 'subtle' | 'natural' | 'studio'
): Promise<PhotoRetouchResponse> {
  const {imageBase64, mimeType} = canvasToOptimizedJpegBase64(sourceCanvas);
  return postGeminiJson<PhotoRetouchResponse>('/api/gemini/photo-retouch', {
    imageBase64,
    mimeType,
    lang,
    intensity,
  });
}

export async function requestSubtitleTranslation(
  text: string,
  targetLang: 'es' | 'en' | 'fr' | 'pt'
): Promise<{translatedText: string; model: string}> {
  return postGeminiJson<{translatedText: string; model: string}>('/api/gemini/translate', {
    text,
    targetLang,
  });
}
