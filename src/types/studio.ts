export type StudioSection =
  | 'inicio'
  | 'fotos'
  | 'video'
  | 'dibujo'
  | 'estudios'
  | 'biblioteca'
  | 'camaras'
  | 'academia'
  | 'ajustes'
  | 'acerca';

export type LanguageCode = 'es' | 'en';

export interface ThemePalette {
  id: string;
  name: string;
  bg: string;
  sidebar: string;
  card: string;
  elevated: string;
  accent: string;
  accent2: string;
  accent3: string;
  text: string;
  textMuted: string;
  isLight?: boolean;
}

export interface LibraryItem {
  id: string;
  title: string;
  kind: 'photo' | 'video' | 'drawing' | 'collage';
  dataUrl: string;
  thumbnailUrl: string;
  width: number;
  height: number;
  createdAt: number;
  updatedAt: number;
  folder: string;
  favorite: boolean;
  adjustments?: PhotoAdjustments;
  projectPayload?: string;
}

export interface PhotoAdjustments {
  exposure: number;
  brightness: number;
  contrast: number;
  highlights: number;
  shadows: number;
  whites: number;
  blacks: number;
  temperature: number;
  tint: number;
  vibrance: number;
  saturation: number;
  clarity: number;
  dehaze: number;
  sharpness: number;
  fade: number;
  vignette: number;
  grain: number;
  skinSmooth: number;
  skinGlow: number;
  freqSepEnabled: boolean;
  freqRadius: number;
  freqLowSmooth: number;
  freqHighDetail: number;
  freqViewMode: 'composite' | 'low' | 'high';
  lipTint: number;
  lipColor: string;
  blush: number;
  eyeBright: number;
  teethWhiten: number;
  bwEnabled: boolean;
  bwRed: number;
  bwGreen: number;
  bwBlue: number;
  splitHighlightHue: number;
  splitHighlightSat: number;
  splitShadowHue: number;
  splitShadowSat: number;
  presetId: string;
  presetIntensity: number;
  hueShift: Record<string, number>;
  satShift: Record<string, number>;
  lumShift: Record<string, number>;
  curves: {
    master: [number, number][];
    red: [number, number][];
    green: [number, number][];
    blue: [number, number][];
  };
  maskType: 'none' | 'radial' | 'linear';
  maskFeather: number;
  maskInvert: boolean;
  opticsBlur: number;
  chromaticAberration: number;
  lensFlare: number;
  symmetry: 'none' | 'horizontal' | 'vertical' | 'quad';
  hdrBoost: number;
  denoise: number;
  rotation: number;
  flipH: boolean;
  flipV: boolean;
  perspectiveX: number;
  perspectiveY: number;
  bgMode: 'original' | 'transparent' | 'solid' | 'gradient' | 'blur';
  bgColor: string;
  bgThreshold: number;
}

export const DEFAULT_PHOTO_ADJUSTMENTS: PhotoAdjustments = {
  exposure: 0,
  brightness: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  whites: 0,
  blacks: 0,
  temperature: 0,
  tint: 0,
  vibrance: 0,
  saturation: 0,
  clarity: 0,
  dehaze: 0,
  sharpness: 0,
  fade: 0,
  vignette: 0,
  grain: 0,
  skinSmooth: 0,
  skinGlow: 0,
  freqSepEnabled: false,
  freqRadius: 8,
  freqLowSmooth: 35,
  freqHighDetail: 110,
  freqViewMode: 'composite',
  lipTint: 0,
  lipColor: '#d946ef',
  blush: 0,
  eyeBright: 0,
  teethWhiten: 0,
  bwEnabled: false,
  bwRed: 30,
  bwGreen: 59,
  bwBlue: 11,
  splitHighlightHue: 42,
  splitHighlightSat: 0,
  splitShadowHue: 225,
  splitShadowSat: 0,
  presetId: 'none',
  presetIntensity: 100,
  hueShift: {red: 0, orange: 0, yellow: 0, green: 0, aqua: 0, blue: 0, purple: 0, magenta: 0},
  satShift: {red: 0, orange: 0, yellow: 0, green: 0, aqua: 0, blue: 0, purple: 0, magenta: 0},
  lumShift: {red: 0, orange: 0, yellow: 0, green: 0, aqua: 0, blue: 0, purple: 0, magenta: 0},
  curves: {
    master: [[0, 0], [64, 64], [128, 128], [192, 192], [255, 255]],
    red: [[0, 0], [128, 128], [255, 255]],
    green: [[0, 0], [128, 128], [255, 255]],
    blue: [[0, 0], [128, 128], [255, 255]],
  },
  maskType: 'none',
  maskFeather: 40,
  maskInvert: false,
  opticsBlur: 0,
  chromaticAberration: 0,
  lensFlare: 0,
  symmetry: 'none',
  hdrBoost: 0,
  denoise: 0,
  rotation: 0,
  flipH: false,
  flipV: false,
  perspectiveX: 0,
  perspectiveY: 0,
  bgMode: 'original',
  bgColor: '#1e103c',
  bgThreshold: 35,
};

export interface StudioAssets {
  heroBanner: string;
  portraitSample: string;
  videoCinema: string;
  animeSample: string;
  natureSample: string;
  academyBook: string;
}

export const STUDIO_ASSETS: StudioAssets = {
  heroBanner: '/src/assets/images/hero_studio_banner_1796072412974.jpg',
  portraitSample: '/src/assets/images/card_portrait_retouch_1796072413993.jpg',
  videoCinema: '/src/assets/images/card_video_cinema_1796072413489.jpg',
  animeSample: '/src/assets/images/card_illustration_anime_1796072414654.jpg',
  natureSample: '/src/assets/images/card_collage_nature_1796072414085.jpg',
  academyBook: '/src/assets/images/card_academy_book_1796072415731.jpg',
};
