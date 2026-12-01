import {GoogleGenAI, Type} from '@google/genai';

export interface GeminiEnv {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
}

const DEFAULT_MODEL = 'gemini-4-hydrogen';
const ALLOWED_FREE_TIER_MODELS = new Set<string>([
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
]);

const ALLOWED_IMAGE_MIMES = new Set<string>([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const MAX_BODY_BYTES = 4_500_000;
const MAX_BASE64_CHARS = 3_800_000;

function resolveModel(env: GeminiEnv): string {
  const requested = (env.GEMINI_MODEL || '').trim();
  if (requested && ALLOWED_FREE_TIER_MODELS.has(requested)) {
    return requested;
  }
  return DEFAULT_MODEL;
}

function jsonResponse(
  data: unknown,
  status = 200
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function clampNum(value: unknown, min: number, max: number, fallback = 0): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.round(Math.max(min, Math.min(max, num)));
}

function cleanText(value: unknown, maxLen = 400): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function extractBase64Image(
  rawBase64: unknown,
  rawMimeType: unknown
): {data: string; mimeType: string} | {error: string} {
  if (typeof rawBase64 !== 'string' || !rawBase64.trim()) {
    return {error: 'Image payload is required.'};
  }

  let mimeType = typeof rawMimeType === 'string' ? rawMimeType.trim().toLowerCase() : 'image/jpeg';
  let base64 = rawBase64.trim();

  const dataUrlMatch = /^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/=\s]+)$/i.exec(base64);
  if (dataUrlMatch) {
    mimeType = dataUrlMatch[1].toLowerCase();
    base64 = dataUrlMatch[2];
  }

  if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
    return {error: 'Unsupported image MIME type. Allowed: image/jpeg, image/png, image/webp.'};
  }

  const normalized = base64.replace(/\s+/g, '');
  if (normalized.length < 64 || normalized.length > MAX_BASE64_CHARS) {
    return {error: 'Image size exceeds allowed server limit.'};
  }
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(normalized)) {
    return {error: 'Invalid base64 image data.'};
  }

  return {data: normalized, mimeType};
}

async function parseJsonBody(request: Request): Promise<{body?: Record<string, unknown>; errorResponse?: Response}> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredLen = Number(contentLengthHeader);
    if (Number.isFinite(declaredLen) && declaredLen > MAX_BODY_BYTES) {
      return {
        errorResponse: jsonResponse(
          {error: 'Payload too large. Reduce image resolution before uploading.'},
          413
        ),
      };
    }
  }

  let rawText = '';
  try {
    rawText = await request.text();
  } catch {
    return {errorResponse: jsonResponse({error: 'Could not read request body.'}, 400)};
  }

  if (rawText.length > MAX_BODY_BYTES) {
    return {
      errorResponse: jsonResponse(
        {error: 'Payload too large. Reduce image resolution before uploading.'},
        413
      ),
    };
  }

  try {
    const parsed: unknown = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {errorResponse: jsonResponse({error: 'JSON object expected.'}, 400)};
    }
    return {body: parsed as Record<string, unknown>};
  } catch {
    return {errorResponse: jsonResponse({error: 'Malformed JSON body.'}, 400)};
  }
}

function createAiClient(env: GeminiEnv): {ai?: GoogleGenAI; model: string; errorResponse?: Response} {
  const apiKey = (env.GEMINI_API_KEY || '').trim();
  const model = resolveModel(env);

  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return {
      model,
      errorResponse: jsonResponse(
        {
          available: false,
          error: 'GEMINI_API_KEY is not configured on the server.',
        },
        503
      ),
    };
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  return {ai, model};
}

function mapGeminiError(err: unknown): Response {
  const status =
    typeof err === 'object' && err !== null && 'status' in err && typeof (err as {status?: unknown}).status === 'number'
      ? (err as {status: number}).status
      : undefined;
  const message = err instanceof Error ? err.message : 'Unexpected Gemini API error.';
  const lower = message.toLowerCase();

  if (status === 429 || lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return jsonResponse(
      {
        error: 'Free-tier Gemini quota reached temporarily. Please wait a moment and try again.',
        code: 'RATE_LIMITED',
      },
      429
    );
  }
  if (
    status === 401 ||
    status === 403 ||
    lower.includes('403') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('unauthenticated')
  ) {
    return jsonResponse(
      {
        error: 'Server Gemini API key was rejected by upstream API.',
        code: 'UPSTREAM_AUTH_ERROR',
      },
      502
    );
  }
  if (status === 404 || lower.includes('404') || lower.includes('not_found')) {
    return jsonResponse(
      {
        error: 'Configured Gemini model is unavailable.',
        code: 'MODEL_NOT_FOUND',
      },
      502
    );
  }

  return jsonResponse(
    {
      error: 'Could not complete Gemini request right now.',
      code: 'UPSTREAM_ERROR',
    },
    502
  );
}

export async function handleGeminiHealth(
  request: Request,
  env: GeminiEnv,
  runtime: 'cloudflare-pages-function' | 'node-server'
): Promise<Response> {
  if (request.method !== 'GET') {
    return jsonResponse({error: 'Method not allowed'}, 405);
  }
  const key = (env.GEMINI_API_KEY || '').trim();
  const available = Boolean(key && key !== 'MY_GEMINI_API_KEY');
  return jsonResponse({
    available,
    model: resolveModel(env),
    runtime,
    features: ['photo-enhance', 'photo-analyze', 'photo-retouch', 'translate'],
  });
}

export async function handlePhotoEnhance(request: Request, env: GeminiEnv): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse({error: 'Method not allowed'}, 405);
  }

  const {ai, model, errorResponse: authErr} = createAiClient(env);
  if (authErr || !ai) return authErr!;

  const {body, errorResponse: bodyErr} = await parseJsonBody(request);
  if (bodyErr || !body) return bodyErr!;

  const img = extractBase64Image(body.imageBase64, body.mimeType);
  if ('error' in img) {
    return jsonResponse({error: img.error}, 400);
  }

  const lang = body.lang === 'en' ? 'en' : 'es';
  const style =
    body.style === 'editorial' || body.style === 'vivid' || body.style === 'cinematic'
      ? body.style
      : 'natural';

  const systemInstruction =
    lang === 'es'
      ? 'Eres un colorista y retocador fotográfico profesional. Analiza la imagen real enviada y devuelve parámetros precisos, sutiles y equilibrados para un motor de revelado no destructivo en Canvas. Nunca exageres ni quemes altas luces. Responde solo en JSON según el esquema.'
      : 'You are a professional photographic colorist and retoucher. Analyze the provided photo and return precise, balanced non-destructive develop parameters for a Canvas photo engine. Avoid clipping highlights or oversaturation. Respond strictly in JSON matching the schema.';

  const prompt = `Evaluate exposure, white balance, dynamic range, contrast, micro-contrast, and noise in this photograph. Target style: "${style}". Return calibrated integer adjustments and a concise 1-2 sentence summary in ${lang === 'es' ? 'Spanish' : 'English'}.`;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          {inlineData: {mimeType: img.mimeType, data: img.data}},
          {text: prompt},
        ],
      },
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {type: Type.STRING, description: 'Concise explanation of corrections applied.'},
            adjustments: {
              type: Type.OBJECT,
              properties: {
                exposure: {type: Type.INTEGER, description: 'Range -45 to 45'},
                brightness: {type: Type.INTEGER, description: 'Range -30 to 30'},
                contrast: {type: Type.INTEGER, description: 'Range -35 to 45'},
                highlights: {type: Type.INTEGER, description: 'Range -70 to 40'},
                shadows: {type: Type.INTEGER, description: 'Range -40 to 70'},
                whites: {type: Type.INTEGER, description: 'Range -40 to 40'},
                blacks: {type: Type.INTEGER, description: 'Range -40 to 40'},
                temperature: {type: Type.INTEGER, description: 'Range -45 to 45'},
                tint: {type: Type.INTEGER, description: 'Range -35 to 35'},
                vibrance: {type: Type.INTEGER, description: 'Range -30 to 50'},
                saturation: {type: Type.INTEGER, description: 'Range -30 to 35'},
                clarity: {type: Type.INTEGER, description: 'Range 0 to 45'},
                dehaze: {type: Type.INTEGER, description: 'Range 0 to 35'},
                sharpness: {type: Type.INTEGER, description: 'Range 0 to 45'},
                denoise: {type: Type.INTEGER, description: 'Range 0 to 45'},
              },
              required: [
                'exposure',
                'contrast',
                'highlights',
                'shadows',
                'temperature',
                'tint',
                'vibrance',
                'clarity',
                'sharpness',
              ],
            },
          },
          required: ['summary', 'adjustments'],
        },
      },
    });

    const parsed = JSON.parse((response.text || '{}').trim()) as {
      summary?: unknown;
      adjustments?: Record<string, unknown>;
    };
    const rawAdj = parsed.adjustments || {};

    return jsonResponse({
      model,
      style,
      summary: cleanText(parsed.summary, 320),
      adjustments: {
        exposure: clampNum(rawAdj.exposure, -45, 45),
        brightness: clampNum(rawAdj.brightness, -30, 30),
        contrast: clampNum(rawAdj.contrast, -35, 45),
        highlights: clampNum(rawAdj.highlights, -70, 40),
        shadows: clampNum(rawAdj.shadows, -40, 70),
        whites: clampNum(rawAdj.whites, -40, 40),
        blacks: clampNum(rawAdj.blacks, -40, 40),
        temperature: clampNum(rawAdj.temperature, -45, 45),
        tint: clampNum(rawAdj.tint, -35, 35),
        vibrance: clampNum(rawAdj.vibrance, -30, 50),
        saturation: clampNum(rawAdj.saturation, -30, 35),
        clarity: clampNum(rawAdj.clarity, 0, 45),
        dehaze: clampNum(rawAdj.dehaze, 0, 35),
        sharpness: clampNum(rawAdj.sharpness, 0, 45),
        denoise: clampNum(rawAdj.denoise, 0, 45),
      },
    });
  } catch (err) {
    return mapGeminiError(err);
  }
}

export async function handlePhotoAnalyze(request: Request, env: GeminiEnv): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse({error: 'Method not allowed'}, 405);
  }

  const {ai, model, errorResponse: authErr} = createAiClient(env);
  if (authErr || !ai) return authErr!;

  const {body, errorResponse: bodyErr} = await parseJsonBody(request);
  if (bodyErr || !body) return bodyErr!;

  const img = extractBase64Image(body.imageBase64, body.mimeType);
  if ('error' in img) {
    return jsonResponse({error: img.error}, 400);
  }

  const lang = body.lang === 'en' ? 'en' : 'es';
  const systemInstruction =
    lang === 'es'
      ? 'Eres director de fotografía e inspector técnico de imagen. Evalúa únicamente lo que observas en la fotografía real. Sé preciso, honesto y constructivo en español.'
      : 'You are a director of photography and technical image analyst. Evaluate strictly what is visible in the provided photograph with concise, accurate feedback in English.';

  try {
    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          {inlineData: {mimeType: img.mimeType, data: img.data}},
          {
            text: `Analyze this photograph's scene, lighting, exposure, color balance, sharpness/noise, strengths, and editing recommendations in ${lang === 'es' ? 'Spanish' : 'English'}, plus optional balanced adjustment values.`,
          },
        ],
      },
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            sceneType: {type: Type.STRING},
            lighting: {type: Type.STRING},
            colorBalance: {type: Type.STRING},
            composition: {type: Type.STRING},
            exposureScore: {type: Type.INTEGER, description: 'Score 1 to 10'},
            sharpnessScore: {type: Type.INTEGER, description: 'Score 1 to 10'},
            strengths: {type: Type.ARRAY, items: {type: Type.STRING}},
            recommendations: {type: Type.ARRAY, items: {type: Type.STRING}},
            suggestedAdjustments: {
              type: Type.OBJECT,
              properties: {
                exposure: {type: Type.INTEGER},
                contrast: {type: Type.INTEGER},
                highlights: {type: Type.INTEGER},
                shadows: {type: Type.INTEGER},
                temperature: {type: Type.INTEGER},
                tint: {type: Type.INTEGER},
                vibrance: {type: Type.INTEGER},
                clarity: {type: Type.INTEGER},
                sharpness: {type: Type.INTEGER},
                denoise: {type: Type.INTEGER},
              },
            },
          },
          required: [
            'sceneType',
            'lighting',
            'colorBalance',
            'composition',
            'exposureScore',
            'sharpnessScore',
            'strengths',
            'recommendations',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text || '{}').trim()) as {
      sceneType?: unknown;
      lighting?: unknown;
      colorBalance?: unknown;
      composition?: unknown;
      exposureScore?: unknown;
      sharpnessScore?: unknown;
      strengths?: unknown;
      recommendations?: unknown;
      suggestedAdjustments?: Record<string, unknown>;
    };

    const strengths = Array.isArray(parsed.strengths)
      ? parsed.strengths.map((s) => cleanText(s, 180)).filter(Boolean).slice(0, 4)
      : [];
    const recommendations = Array.isArray(parsed.recommendations)
      ? parsed.recommendations.map((r) => cleanText(r, 200)).filter(Boolean).slice(0, 5)
      : [];
    const rawAdj = parsed.suggestedAdjustments || {};

    return jsonResponse({
      model,
      sceneType: cleanText(parsed.sceneType, 120),
      lighting: cleanText(parsed.lighting, 220),
      colorBalance: cleanText(parsed.colorBalance, 220),
      composition: cleanText(parsed.composition, 220),
      exposureScore: clampNum(parsed.exposureScore, 1, 10, 7),
      sharpnessScore: clampNum(parsed.sharpnessScore, 1, 10, 7),
      strengths,
      recommendations,
      suggestedAdjustments: {
        exposure: clampNum(rawAdj.exposure, -45, 45),
        contrast: clampNum(rawAdj.contrast, -35, 45),
        highlights: clampNum(rawAdj.highlights, -70, 40),
        shadows: clampNum(rawAdj.shadows, -40, 70),
        temperature: clampNum(rawAdj.temperature, -45, 45),
        tint: clampNum(rawAdj.tint, -35, 35),
        vibrance: clampNum(rawAdj.vibrance, -30, 50),
        clarity: clampNum(rawAdj.clarity, 0, 45),
        sharpness: clampNum(rawAdj.sharpness, 0, 45),
        denoise: clampNum(rawAdj.denoise, 0, 45),
      },
    });
  } catch (err) {
    return mapGeminiError(err);
  }
}

export async function handlePhotoRetouch(request: Request, env: GeminiEnv): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse({error: 'Method not allowed'}, 405);
  }

  const {ai, model, errorResponse: authErr} = createAiClient(env);
  if (authErr || !ai) return authErr!;

  const {body, errorResponse: bodyErr} = await parseJsonBody(request);
  if (bodyErr || !body) return bodyErr!;

  const img = extractBase64Image(body.imageBase64, body.mimeType);
  if ('error' in img) {
    return jsonResponse({error: img.error}, 400);
  }

  const lang = body.lang === 'en' ? 'en' : 'es';
  const intensity =
    body.intensity === 'subtle' || body.intensity === 'studio' ? body.intensity : 'natural';

  const systemInstruction =
    lang === 'es'
      ? 'Eres especialista en retoque editorial y separación de frecuencias. Evalúa si hay rostro/piel en la fotografía. Si hay retrato, calibra parámetros respetando la textura natural de los poros sin efecto plástico. Si no hay persona, ajusta portraitDetected en false e indica un retoque general limpio de ruido, luz y microdetalle.'
      : 'You are an editorial portrait and frequency separation specialist. Check whether a human portrait/skin is visible. Preserve natural skin texture without plastic smoothing. If no portrait is present, set portraitDetected to false and provide clean tonal/noise retouch parameters.';

  try {
    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          {inlineData: {mimeType: img.mimeType, data: img.data}},
          {
            text: `Analyze skin/subject lighting, noise, shadows, and detail for "${intensity}" retouch intensity. Respond in ${lang === 'es' ? 'Spanish' : 'English'}.`,
          },
        ],
      },
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            portraitDetected: {type: Type.BOOLEAN},
            assessment: {type: Type.STRING},
            retouchAdjustments: {
              type: Type.OBJECT,
              properties: {
                skinSmooth: {type: Type.INTEGER, description: '0 to 75'},
                skinGlow: {type: Type.INTEGER, description: '0 to 65'},
                freqSepEnabled: {type: Type.BOOLEAN},
                freqRadius: {type: Type.INTEGER, description: '2 to 10'},
                freqLowSmooth: {type: Type.INTEGER, description: '0 to 75'},
                freqHighDetail: {type: Type.INTEGER, description: '90 to 150'},
                eyeBright: {type: Type.INTEGER, description: '0 to 55'},
                teethWhiten: {type: Type.INTEGER, description: '0 to 55'},
                denoise: {type: Type.INTEGER, description: '0 to 55'},
                clarity: {type: Type.INTEGER, description: '-15 to 35'},
                shadows: {type: Type.INTEGER, description: '-20 to 50'},
                highlights: {type: Type.INTEGER, description: '-50 to 20'},
                temperature: {type: Type.INTEGER, description: '-20 to 25'},
              },
              required: [
                'skinSmooth',
                'skinGlow',
                'freqSepEnabled',
                'freqRadius',
                'freqLowSmooth',
                'freqHighDetail',
                'eyeBright',
                'teethWhiten',
                'denoise',
              ],
            },
          },
          required: ['portraitDetected', 'assessment', 'retouchAdjustments'],
        },
      },
    });

    const parsed = JSON.parse((response.text || '{}').trim()) as {
      portraitDetected?: unknown;
      assessment?: unknown;
      retouchAdjustments?: Record<string, unknown>;
    };
    const portraitDetected = Boolean(parsed.portraitDetected);
    const raw = parsed.retouchAdjustments || {};

    return jsonResponse({
      model,
      intensity,
      portraitDetected,
      assessment: cleanText(parsed.assessment, 320),
      retouchAdjustments: {
        skinSmooth: portraitDetected ? clampNum(raw.skinSmooth, 0, 75) : 0,
        skinGlow: portraitDetected ? clampNum(raw.skinGlow, 0, 65) : 0,
        freqSepEnabled: portraitDetected ? Boolean(raw.freqSepEnabled) : false,
        freqRadius: clampNum(raw.freqRadius, 2, 10, 4),
        freqLowSmooth: portraitDetected ? clampNum(raw.freqLowSmooth, 0, 75) : 0,
        freqHighDetail: clampNum(raw.freqHighDetail, 90, 150, 115),
        eyeBright: portraitDetected ? clampNum(raw.eyeBright, 0, 55) : 0,
        teethWhiten: portraitDetected ? clampNum(raw.teethWhiten, 0, 55) : 0,
        denoise: clampNum(raw.denoise, 0, 55),
        clarity: clampNum(raw.clarity, -15, 35),
        shadows: clampNum(raw.shadows, -20, 50),
        highlights: clampNum(raw.highlights, -50, 20),
        temperature: clampNum(raw.temperature, -20, 25),
      },
    });
  } catch (err) {
    return mapGeminiError(err);
  }
}

export async function handleSubtitleTranslate(request: Request, env: GeminiEnv): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse({error: 'Method not allowed'}, 405);
  }

  const {ai, model, errorResponse: authErr} = createAiClient(env);
  if (authErr || !ai) return authErr!;

  const {body, errorResponse: bodyErr} = await parseJsonBody(request);
  if (bodyErr || !body) return bodyErr!;

  const text = cleanText(body.text, 600);
  if (!text) {
    return jsonResponse({error: 'Subtitle text is required.'}, 400);
  }

  const targetLangMap: Record<string, string> = {
    es: 'Spanish',
    en: 'English',
    fr: 'French',
    pt: 'Portuguese',
  };
  const targetLangCode = typeof body.targetLang === 'string' ? body.targetLang : 'en';
  const targetLangName = targetLangMap[targetLangCode];
  if (!targetLangName) {
    return jsonResponse({error: 'Unsupported target language.'}, 400);
  }

  try {
    const response = await ai.models.generateContent({
      model,
      contents: `Translate this video subtitle naturally into ${targetLangName}, keeping punctuation and emojis if present:\n${text}`,
      config: {
        systemInstruction:
          'You are a subtitle translator for creative video editing. Return only the translated subtitle text with no quotes or extra notes.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            translatedText: {type: Type.STRING},
          },
          required: ['translatedText'],
        },
      },
    });

    const parsed = JSON.parse((response.text || '{}').trim()) as {translatedText?: unknown};
    const translatedText = cleanText(parsed.translatedText, 600);
    if (!translatedText) {
      return jsonResponse({error: 'Empty translation returned by model.'}, 502);
    }

    return jsonResponse({model, translatedText, targetLang: targetLangCode});
  } catch (err) {
    return mapGeminiError(err);
  }
}
