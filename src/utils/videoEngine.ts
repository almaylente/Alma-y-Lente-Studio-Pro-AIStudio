export type AspectRatioId = '16:9' | '9:16' | '1:1' | '4:5' | '21:9';
export type ResolutionId =
  | '360p'
  | '480p'
  | '720p'
  | '1080p'
  | '2k'
  | '4k'
  | '6k'
  | '8k'
  | '8k-8d';

export interface VideoQualityTier {
  id: ResolutionId;
  label: string;
  badge: string;
  tierHint: string;
  recommendedBitrateMbps: number;
  is8D?: boolean;
}

export const VIDEO_QUALITY_TIERS: VideoQualityTier[] = [
  {id: '360p', label: '360p Ligero', badge: 'Menor', tierHint: 'Archivo liviano · 2 Mbps', recommendedBitrateMbps: 2},
  {id: '480p', label: '480p SD', badge: 'Básica', tierHint: 'Redes rápidas · 4 Mbps', recommendedBitrateMbps: 4},
  {id: '720p', label: '720p HD', badge: 'Media', tierHint: 'HD equilibrado · 8 Mbps', recommendedBitrateMbps: 8},
  {id: '1080p', label: '1080p Full HD', badge: 'Alta', tierHint: 'Estándar Pro · 14 Mbps', recommendedBitrateMbps: 14},
  {id: '2k', label: '2K QHD', badge: 'QHD', tierHint: '1440p nítido · 22 Mbps', recommendedBitrateMbps: 22},
  {id: '4k', label: '4K Ultra HD', badge: '4K', tierHint: '2160p Cine · 40 Mbps', recommendedBitrateMbps: 40},
  {id: '6k', label: '6K Cinema', badge: '6K', tierHint: '3240p Master · 65 Mbps', recommendedBitrateMbps: 65},
  {id: '8k', label: '8K Ultra Cinema', badge: '8K', tierHint: '4320p Extremo · 95 Mbps', recommendedBitrateMbps: 95},
  {id: '8k-8d', label: '8K 8D Espacial', badge: '8D MAX', tierHint: '4320p + Audio 8D 360° · 120 Mbps', recommendedBitrateMbps: 120, is8D: true},
];

export interface Keyframe {
  id: string;
  time: number; // relative to clip start in seconds
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  volume: number;
  easing: 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out';
}

export interface ClipColorGrade {
  exposure: number;
  brightness: number;
  contrast: number;
  highlights: number;
  shadows: number;
  whites: number;
  blacks: number;
  temperature: number;
  tint: number;
  saturation: number;
  vibrance: number;
  sharpness: number;
  clarity: number;
  fade: number;
  vignette: number;
  grain: number;
  wheelShadows: string;
  wheelMidtones: string;
  wheelHighlights: string;
  lutId: string;
  curvePreset: 'linear' | 's-curve' | 'matte' | 'cinema';
}

export const DEFAULT_CLIP_COLOR: ClipColorGrade = {
  exposure: 0,
  brightness: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  whites: 0,
  blacks: 0,
  temperature: 0,
  tint: 0,
  saturation: 0,
  vibrance: 0,
  sharpness: 0,
  clarity: 0,
  fade: 0,
  vignette: 0,
  grain: 0,
  wheelShadows: '#000000',
  wheelMidtones: '#808080',
  wheelHighlights: '#ffffff',
  lutId: 'none',
  curvePreset: 'linear',
};

export interface ClipVfx {
  blur: number;
  motionBlur: number;
  radialBlur: number;
  vintage: number;
  vhs: number;
  retro: number;
  cinematicBars: number;
  lightFlare: number;
  glow: number;
  particles: number;
  smoke: number;
  fire: number;
  rain: number;
  snow: number;
  lightning: number;
  chromaticAberration: number;
  glitch: number;
  shake: number;
  lensDistortion: number;
  depthBokeh: number;
  stabilize: boolean;
  denoise: boolean;
  antiFlicker: boolean;
}

export const DEFAULT_CLIP_VFX: ClipVfx = {
  blur: 0,
  motionBlur: 0,
  radialBlur: 0,
  vintage: 0,
  vhs: 0,
  retro: 0,
  cinematicBars: 0,
  lightFlare: 0,
  glow: 0,
  particles: 0,
  smoke: 0,
  fire: 0,
  rain: 0,
  snow: 0,
  lightning: 0,
  chromaticAberration: 0,
  glitch: 0,
  shake: 0,
  lensDistortion: 0,
  depthBokeh: 0,
  stabilize: false,
  denoise: false,
  antiFlicker: false,
};

export interface ClipPortrait {
  skinSmooth: number;
  faceBrighten: number;
  skinWarmth: number;
  eyeSmileBoost: number;
}

export interface ClipMask {
  type: 'none' | 'circle' | 'rectangle' | 'linear';
  feather: number;
  invert: boolean;
}

export interface ClipChromaKey {
  enabled: boolean;
  color: string;
  tolerance: number;
  smoothness: number;
}

export interface TransitionConfig {
  id: string;
  duration: number;
  direction: 'left' | 'right' | 'up' | 'down' | 'in' | 'out';
  intensity: number;
  curve: 'linear' | 'ease-in-out' | 'bounce';
}

export interface VideoClip {
  id: string;
  track: 'V1' | 'V2' | 'T1' | 'A1' | 'A2';
  kind: 'video' | 'image' | 'text' | 'audio' | 'sticker';
  title: string;
  src?: string;
  startTime: number;
  duration: number;
  trimStart: number;
  speed: number;
  speedRamp: 'none' | 'hero' | 'montage' | 'bullet' | 'ramp-in' | 'ramp-out';
  reversed: boolean;
  freezeFrame: boolean;
  kenBurns: 'none' | 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right';
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  blendMode: GlobalCompositeOperation;
  volume: number;
  pan: number;
  fadeIn: number;
  fadeOut: number;
  eq: [number, number, number, number, number];
  noiseReduction: boolean;
  windFilter: boolean;
  vocalIsolate: boolean;
  normalize: boolean;
  compressor: boolean;
  reverb: number;
  echo: number;
  distortion: number;
  pitch: number;
  color: ClipColorGrade;
  vfx: ClipVfx;
  portrait: ClipPortrait;
  mask: ClipMask;
  chromaKey: ClipChromaKey;
  autoBgRemove: boolean;
  keyframes: Keyframe[];
  transitionOut?: TransitionConfig;
  // Text / Sticker properties
  textContent?: string;
  fontFamily?: string;
  textColor?: string;
  strokeColor?: string;
  shadowBlur?: number;
  letterSpacing?: number;
  text3d?: boolean;
  textAnim?: 'none' | 'fade' | 'slide-up' | 'zoom-pop' | 'typewriter' | 'cinema';
  fontSize?: number;
  groupId?: string;
}

export interface VideoProject {
  id: string;
  name: string;
  folder: string;
  favorite: boolean;
  aspectRatio: AspectRatioId;
  resolution: ResolutionId;
  fps: 24 | 25 | 30 | 50 | 60;
  clips: VideoClip[];
  beatMarkers: number[];
  trackLocks: Record<string, boolean>;
  trackMuted: Record<string, boolean>;
  updatedAt: number;
}

export interface TransitionDef {
  id: string;
  name: string;
  category: 'Cine' | 'Movimiento' | 'Máscaras' | '3D & Glitch';
}

export const VIDEO_TRANSITIONS: TransitionDef[] = [
  // Cine
  {id: 'fade', name: 'Fundido Cruzado', category: 'Cine'},
  {id: 'dissolve', name: 'Disolución Suave', category: 'Cine'},
  {id: 'dip-black', name: 'Fundido a Negro', category: 'Cine'},
  {id: 'dip-white', name: 'Fundido a Blanco', category: 'Cine'},
  {id: 'film-burn', name: 'Quemado Fílmico', category: 'Cine'},
  {id: 'light-flash', name: 'Destello Luminoso', category: 'Cine'},
  {id: 'anamorphic', name: 'Destello Anamórfico', category: 'Cine'},
  // Movimiento
  {id: 'slide-left', name: 'Deslizar Izquierda', category: 'Movimiento'},
  {id: 'slide-right', name: 'Deslizar Derecha', category: 'Movimiento'},
  {id: 'slide-up', name: 'Deslizar Arriba', category: 'Movimiento'},
  {id: 'slide-down', name: 'Deslizar Abajo', category: 'Movimiento'},
  {id: 'whip-pan', name: 'Barrido Rápido', category: 'Movimiento'},
  {id: 'zoom-in', name: 'Zoom de Entrada', category: 'Movimiento'},
  {id: 'zoom-out', name: 'Zoom de Salida', category: 'Movimiento'},
  {id: 'spin', name: 'Rotación Dinámica', category: 'Movimiento'},
  // Máscaras
  {id: 'iris-circle', name: 'Iris Circular', category: 'Máscaras'},
  {id: 'wipe-horiz', name: 'Cortina Horizontal', category: 'Máscaras'},
  {id: 'barn-door', name: 'Puerta Doble', category: 'Máscaras'},
  {id: 'diag-split', name: 'Corte Diagonal', category: 'Máscaras'},
  {id: 'diamond', name: 'Máscara Rombo', category: 'Máscaras'},
  {id: 'radial-sweep', name: 'Barrido Radial', category: 'Máscaras'},
  // 3D & Glitch
  {id: 'flip-3d', name: 'Giro 3D Horizontal', category: '3D & Glitch'},
  {id: 'cube-3d', name: 'Cubo 3D Perspectiva', category: '3D & Glitch'},
  {id: 'glitch-tear', name: 'Glitch Digital', category: '3D & Glitch'},
  {id: 'rgb-split', name: 'Separación RGB', category: '3D & Glitch'},
  {id: 'pixel-morph', name: 'Pixelado Morph', category: '3D & Glitch'},
  {id: 'blur-morph', name: 'Desenfoque Óptico', category: '3D & Glitch'},
];

export const VIDEO_LUTS: Array<{id: string; name: string; filter: string}> = [
  {id: 'none', name: 'Sin LUT', filter: ''},
  {id: 'teal-orange', name: 'Teal & Orange Cine', filter: 'contrast(1.16) saturate(1.18) sepia(0.12)'},
  {id: 'golden', name: 'Hora Dorada', filter: 'sepia(0.24) saturate(1.25) brightness(1.06)'},
  {id: 'noir', name: 'Cine Noir B&W', filter: 'grayscale(1) contrast(1.38) brightness(0.96)'},
  {id: 'kodak', name: 'Kodak 2383', filter: 'contrast(1.14) saturate(1.08) hue-rotate(-6deg)'},
  {id: 'cyber-violet', name: 'Alma Violeta', filter: 'contrast(1.12) saturate(1.26) hue-rotate(16deg)'},
  {id: 'arctic', name: 'Frío Nórdico', filter: 'saturate(0.82) contrast(1.1) hue-rotate(175deg) brightness(1.03)'},
  {id: 'pastel', name: 'Sueño Pastel', filter: 'contrast(0.9) brightness(1.1) saturate(0.88)'},
];

export function getDimensions(ratio: AspectRatioId, res: ResolutionId): {w: number; h: number} {
  const baseHeights: Record<ResolutionId, number> = {
    '360p': 360,
    '480p': 480,
    '720p': 720,
    '1080p': 1080,
    '2k': 1440,
    '4k': 2160,
    '6k': 3240,
    '8k': 4320,
    '8k-8d': 4320,
  };
  const base = baseHeights[res] || 1080;
  // Ensure even pixel dimensions for hardware video codecs
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  switch (ratio) {
    case '16:9': return {w: even((base * 16) / 9), h: even(base)};
    case '9:16': return {w: even(base), h: even((base * 16) / 9)};
    case '1:1': return {w: even(base), h: even(base)};
    case '4:5': return {w: even(base), h: even((base * 5) / 4)};
    case '21:9': return {w: even((base * 21) / 9), h: even(base)};
  }
}

export function interpolateClipTransform(clip: VideoClip, localTime: number) {
  if (!clip.keyframes || clip.keyframes.length === 0) {
    return {
      x: clip.x,
      y: clip.y,
      scale: clip.scale,
      rotation: clip.rotation,
      opacity: clip.opacity,
      volume: clip.volume,
    };
  }
  const sorted = [...clip.keyframes].sort((a, b) => a.time - b.time);
  if (localTime <= sorted[0].time) return sorted[0];
  if (localTime >= sorted[sorted.length - 1].time) return sorted[sorted.length - 1];

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (localTime >= a.time && localTime <= b.time) {
      let t = (localTime - a.time) / Math.max(0.0001, b.time - a.time);
      if (b.easing === 'ease-in') t = t * t;
      else if (b.easing === 'ease-out') t = 1 - (1 - t) * (1 - t);
      else if (b.easing === 'ease-in-out') t = t * t * (3 - 2 * t);
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        scale: a.scale + (b.scale - a.scale) * t,
        rotation: a.rotation + (b.rotation - a.rotation) * t,
        opacity: a.opacity + (b.opacity - a.opacity) * t,
        volume: a.volume + (b.volume - a.volume) * t,
      };
    }
  }
  return {
    x: clip.x,
    y: clip.y,
    scale: clip.scale,
    rotation: clip.rotation,
    opacity: clip.opacity,
    volume: clip.volume,
  };
}

// Offline Procedural WAV Audio Synthesizer (100% offline music & SFX generator!)
export function generateOfflineAudioWav(
  preset: 'lofi' | 'epic' | 'urban' | 'ambient' | 'whoosh' | 'impact' | 'riser',
  durationSec = 6
): {dataUrl: string; peaks: number[]; beatTimes: number[]} {
  const sampleRate = 22050;
  const totalSamples = Math.floor(sampleRate * durationSec);
  const samples = new Float32Array(totalSamples);
  const beatTimes: number[] = [];

  if (preset === 'lofi' || preset === 'urban' || preset === 'epic') {
    const bpm = preset === 'lofi' ? 84 : preset === 'urban' ? 110 : 124;
    const beatSec = 60 / bpm;
    for (let t = 0; t < durationSec; t += beatSec) beatTimes.push(Number(t.toFixed(2)));
    const chords =
      preset === 'lofi'
        ? [[220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66], [164.81, 196, 246.94]]
        : preset === 'epic'
          ? [[146.83, 220, 293.66], [130.81, 196, 261.63], [116.54, 174.61, 233.08], [130.81, 196, 261.63]]
          : [[110, 164.81, 220], [123.47, 185, 246.94], [130.81, 196, 261.63], [98, 146.83, 196]];

    for (let i = 0; i < totalSamples; i++) {
      const t = i / sampleRate;
      const chordIdx = Math.floor(t / (beatSec * 2)) % chords.length;
      const chord = chords[chordIdx];
      let val = 0;
      for (const freq of chord) {
        val += Math.sin(2 * Math.PI * freq * t) * 0.12;
      }
      // Kick & snare pulse on beat
      const beatPhase = (t % beatSec) / beatSec;
      const kick = Math.sin(2 * Math.PI * (120 * Math.exp(-beatPhase * 12) + 42) * t) * Math.exp(-beatPhase * 10) * 0.45;
      const hihat = ((Math.sin(i * 12.9898) * 43758.5453) % 1) * Math.exp(-((t % (beatSec / 2)) / (beatSec / 2)) * 18) * 0.1;
      val += kick + hihat;
      // Fade edges
      const env = Math.min(1, t * 4, (durationSec - t) * 4);
      samples[i] = Math.max(-0.95, Math.min(0.95, val * env));
    }
  } else if (preset === 'ambient') {
    for (let i = 0; i < totalSamples; i++) {
      const t = i / sampleRate;
      const mod = 0.5 + 0.5 * Math.sin(2 * Math.PI * 0.25 * t);
      const pad =
        Math.sin(2 * Math.PI * 174.61 * t) * 0.16 +
        Math.sin(2 * Math.PI * 261.63 * t) * 0.12 +
        Math.sin(2 * Math.PI * 349.23 * t) * 0.08 * mod;
      const env = Math.min(1, t * 1.2, (durationSec - t) * 1.2);
      samples[i] = pad * env;
    }
  } else if (preset === 'whoosh') {
    for (let i = 0; i < totalSamples; i++) {
      const t = i / sampleRate;
      const p = t / durationSec;
      const env = Math.sin(Math.PI * p);
      const noise = ((Math.sin(i * 78.233) * 43758.5453) % 1) * 2 - 1;
      const sweep = Math.sin(2 * Math.PI * (90 + 600 * env) * t);
      samples[i] = (noise * 0.35 + sweep * 0.25) * env * env;
    }
  } else if (preset === 'impact') {
    beatTimes.push(0.05);
    for (let i = 0; i < totalSamples; i++) {
      const t = i / sampleRate;
      const freq = 180 * Math.exp(-t * 6) + 34;
      const boom = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 2.2);
      const hit = (((Math.sin(i * 41.23) * 19283.11) % 1) * 2 - 1) * Math.exp(-t * 14) * 0.4;
      samples[i] = Math.max(-0.95, Math.min(0.95, (boom * 0.8 + hit) * 0.9));
    }
  } else {
    // riser
    for (let i = 0; i < totalSamples; i++) {
      const t = i / sampleRate;
      const p = t / durationSec;
      const freq = 110 + 880 * p * p;
      samples[i] = Math.sin(2 * Math.PI * freq * t) * p * 0.55;
    }
  }

  // Compute 40 waveform peaks
  const peaks: number[] = [];
  const step = Math.max(1, Math.floor(totalSamples / 40));
  for (let i = 0; i < totalSamples; i += step) {
    let max = 0;
    for (let j = i; j < Math.min(totalSamples, i + step); j++) {
      max = Math.max(max, Math.abs(samples[j]));
    }
    peaks.push(max);
  }

  // Encode 16-bit PCM WAV
  const buffer = new ArrayBuffer(44 + totalSamples * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + totalSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, totalSamples * 2, true);
  for (let i = 0; i < totalSamples; i++) {
    view.setInt16(44 + i * 2, Math.max(-32767, Math.min(32767, Math.round(samples[i] * 32767))), true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return {
    dataUrl: `data:audio/wav;base64,${btoa(binary)}`,
    peaks,
    beatTimes,
  };
}

export async function detectBeatsFromAudioUrl(url: string): Promise<number[]> {
  try {
    const res = await fetch(url);
    const arr = await res.arrayBuffer();
    const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
    const ctx = new AudioCtx();
    const decoded = await ctx.decodeAudioData(arr);
    const ch = decoded.getChannelData(0);
    const sr = decoded.sampleRate;
    const win = Math.floor(sr * 0.05);
    const energies: number[] = [];
    for (let i = 0; i < ch.length; i += win) {
      let sum = 0;
      for (let j = i; j < Math.min(ch.length, i + win); j++) sum += ch[j] * ch[j];
      energies.push(Math.sqrt(sum / win));
    }
    const avg = energies.reduce((a, b) => a + b, 0) / Math.max(1, energies.length);
    const beats: number[] = [];
    let lastBeat = -1;
    for (let i = 1; i < energies.length - 1; i++) {
      const t = i * 0.05;
      if (energies[i] > avg * 1.45 && energies[i] > energies[i - 1] && energies[i] >= energies[i + 1] && t - lastBeat > 0.35) {
        beats.push(Number(t.toFixed(2)));
        lastBeat = t;
      }
    }
    await ctx.close();
    return beats;
  } catch {
    return [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0];
  }
}

export function translateSubtitleText(text: string, target: 'en' | 'es' | 'fr' | 'pt'): string {
  const dict: Record<string, Record<string, string>> = {
    en: {
      'hola': 'hello',
      'bienvenidos': 'welcome',
      'estudio': 'studio',
      'fotografía': 'photography',
      'video': 'video',
      'alma': 'soul',
      'arte': 'art',
      'música': 'music',
      'luz': 'light',
      'historia': 'story',
      'crear': 'create',
      'gratis': 'free',
    },
    fr: {
      'hola': 'bonjour',
      'bienvenidos': 'bienvenue',
      'estudio': 'studio',
      'fotografía': 'photographie',
      'alma': 'âme',
      'arte': 'art',
      'luz': 'lumière',
    },
    pt: {
      'hola': 'olá',
      'bienvenidos': 'bem-vindos',
      'estudio': 'estúdio',
      'fotografía': 'fotografia',
      'alma': 'alma',
      'luz': 'luz',
    },
    es: {
      'hello': 'hola',
      'welcome': 'bienvenidos',
      'studio': 'estudio',
      'photography': 'fotografía',
      'soul': 'alma',
      'light': 'luz',
    },
  };
  const map = dict[target] || {};
  return text
    .split(/\b/)
    .map((token) => map[token.toLowerCase()] || token)
    .join('');
}
