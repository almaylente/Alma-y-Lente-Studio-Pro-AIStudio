import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {
  LanguageCode,
  LibraryItem,
  PhotoAdjustments,
  StudioSection,
  ThemePalette,
} from '../types/studio';
import {
  deleteMediaItem,
  saveMediaItem,
  seedInitialLibraryIfEmpty,
} from '../utils/storage';

export const PRESET_THEMES: ThemePalette[] = [
  {
    id: 'midnight-canon',
    name: 'Zafiro Canon Studio (Original)',
    bg: '#050a18',
    sidebar: '#08122b',
    card: '#0c1836',
    elevated: '#122248',
    accent: '#2563eb',
    accent2: '#38bdf8',
    accent3: '#60a5fa',
    text: '#f8fafc',
    textMuted: '#9fb3d9',
  },
  {
    id: 'cosmic-violet',
    name: 'Violeta Cósmico',
    bg: '#0a0616',
    sidebar: '#110a24',
    card: '#16102d',
    elevated: '#211845',
    accent: '#8b5cf6',
    accent2: '#ec4899',
    accent3: '#38bdf8',
    text: '#f8fafc',
    textMuted: '#b8b2d1',
  },
  {
    id: 'obsidian-gold',
    name: 'Obsidiana y Oro Editorial',
    bg: '#0c0a09',
    sidebar: '#14110f',
    card: '#1c1815',
    elevated: '#29231e',
    accent: '#f59e0b',
    accent2: '#ef4444',
    accent3: '#fbbf24',
    text: '#fafaf9',
    textMuted: '#a8a29e',
  },
  {
    id: 'emerald-forest',
    name: 'Esmeralda Profunda',
    bg: '#04120e',
    sidebar: '#081e17',
    card: '#0d2b22',
    elevated: '#143d31',
    accent: '#10b981',
    accent2: '#06b6d4',
    accent3: '#34d399',
    text: '#f0fdf4',
    textMuted: '#99c2b2',
  },
  {
    id: 'crimson-noir',
    name: 'Carmesí Cine Noir',
    bg: '#12060a',
    sidebar: '#1d0a10',
    card: '#281018',
    elevated: '#3a1723',
    accent: '#f43f5e',
    accent2: '#fb923c',
    accent3: '#e879f9',
    text: '#fff1f2',
    textMuted: '#cfa6b0',
  },
  {
    id: 'rose-quartz',
    name: 'Magenta Neón Estudio',
    bg: '#140617',
    sidebar: '#1f0924',
    card: '#2a0f31',
    elevated: '#3b1645',
    accent: '#ec4899',
    accent2: '#8b5cf6',
    accent3: '#22d3ee',
    text: '#fdf4ff',
    textMuted: '#d8b4e2',
  },
  {
    id: 'ivory-daylight',
    name: 'Estudio Claro (Día)',
    bg: '#f4f2f8',
    sidebar: '#ffffff',
    card: '#ffffff',
    elevated: '#ede9f5',
    accent: '#7c3aed',
    accent2: '#db2777',
    accent3: '#0284c7',
    text: '#0f172a',
    textMuted: '#475569',
    isLight: true,
  },
];

function hexToRgb(hex: string): {r: number; g: number; b: number} {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return rgbToHex(
    a.r * (1 - weightB) + b.r * weightB,
    a.g * (1 - weightB) + b.g * weightB,
    a.b * (1 - weightB) + b.b * weightB
  );
}

export function getLuminance(hex: string): number {
  const {r, g, b} = hexToRgb(hex);
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

export function deriveThemeFromSingleColor(
  primaryHex: string,
  baseMode: 'dark' | 'light' = 'dark'
): ThemePalette {
  const isLight = baseMode === 'light';
  if (isLight) {
    return {
      id: 'custom',
      name: 'Personalizado',
      bg: mixHex('#f6f7fb', primaryHex, 0.06),
      sidebar: '#ffffff',
      card: '#ffffff',
      elevated: mixHex('#eef0f7', primaryHex, 0.1),
      accent: primaryHex,
      accent2: mixHex(primaryHex, '#ec4899', 0.45),
      accent3: mixHex(primaryHex, '#0ea5e9', 0.5),
      text: '#0f172a',
      textMuted: '#475569',
      isLight: true,
    };
  }
  return {
    id: 'custom',
    name: 'Personalizado',
    bg: mixHex('#07070c', primaryHex, 0.08),
    sidebar: mixHex('#0d0d16', primaryHex, 0.12),
    card: mixHex('#121220', primaryHex, 0.14),
    elevated: mixHex('#1b1b30', primaryHex, 0.2),
    accent: primaryHex,
    accent2: mixHex(primaryHex, '#ec4899', 0.42),
    accent3: mixHex(primaryHex, '#38bdf8', 0.48),
    text: '#f8fafc',
    textMuted: '#b8b8cf',
    isLight: false,
  };
}

interface ToastMessage {
  id: number;
  text: string;
}

interface StudioContextValue {
  section: StudioSection;
  setSection: (s: StudioSection) => void;
  photoToolHint: string | null;
  setPhotoToolHint: (hint: string | null) => void;
  videoTabHint: string | null;
  setVideoTabHint: (hint: string | null) => void;
  drawingToolHint: string | null;
  setDrawingToolHint: (hint: string | null) => void;
  libraryTabHint: 'all' | 'collage' | 'compare' | null;
  setLibraryTabHint: (hint: 'all' | 'collage' | 'compare' | null) => void;
  navigateToTool: (section: StudioSection, hint?: string) => void;
  theme: ThemePalette;
  setTheme: (palette: ThemePalette) => void;
  updateThemeField: (field: keyof ThemePalette, value: string | boolean) => void;
  applyFullUniversalColor: (hex: string, mode?: 'dark' | 'light') => void;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: (es: string, en: string) => string;
  library: LibraryItem[];
  refreshLibrary: () => Promise<void>;
  addToLibrary: (item: LibraryItem) => Promise<void>;
  removeFromLibrary: (id: string) => Promise<void>;
  copiedAdjustments: PhotoAdjustments | null;
  setCopiedAdjustments: (adj: PhotoAdjustments | null) => void;
  activePhotoItem: LibraryItem | null;
  setActivePhotoItem: (item: LibraryItem | null) => void;
  openInPhotoEditor: (item: LibraryItem) => void;
  activeDrawingSeed: string | null;
  setActiveDrawingSeed: (url: string | null) => void;
  notify: (text: string) => void;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export const StudioProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [section, setSection] = useState<StudioSection>('inicio');
  const [photoToolHint, setPhotoToolHint] = useState<string | null>(null);
  const [videoTabHint, setVideoTabHint] = useState<string | null>(null);
  const [drawingToolHint, setDrawingToolHint] = useState<string | null>(null);
  const [libraryTabHint, setLibraryTabHint] = useState<'all' | 'collage' | 'compare' | null>(null);
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem('alma_lente_lang');
    return saved === 'en' ? 'en' : 'es';
  });

  const [theme, setThemeState] = useState<ThemePalette>(() => {
    try {
      const saved = localStorage.getItem('alma_lente_theme_v2');
      if (saved) return JSON.parse(saved) as ThemePalette;
    } catch {
      // fallback
    }
    return PRESET_THEMES[0];
  });

  const [library, setLibrary] = useState<LibraryItem[]>([]);
  const [copiedAdjustments, setCopiedAdjustments] = useState<PhotoAdjustments | null>(null);
  const [activePhotoItem, setActivePhotoItem] = useState<LibraryItem | null>(null);
  const [activeDrawingSeed, setActiveDrawingSeed] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const applyThemeVars = useCallback((p: ThemePalette) => {
    const root = document.documentElement;
    const isLight = p.isLight ?? getLuminance(p.bg) > 0.45;
    const text = p.text || (isLight ? '#0f172a' : '#f8fafc');
    const textMuted = p.textMuted || (isLight ? '#475569' : '#b8b2d1');
    root.style.setProperty('--studio-bg', p.bg);
    root.style.setProperty('--studio-sidebar', p.sidebar);
    root.style.setProperty('--studio-card', p.card);
    root.style.setProperty('--studio-elevated', p.elevated);
    root.style.setProperty('--studio-accent', p.accent);
    root.style.setProperty('--studio-accent-2', p.accent2);
    root.style.setProperty('--studio-accent-3', p.accent3);
    root.style.setProperty('--studio-text', text);
    root.style.setProperty('--studio-text-muted', textMuted);
    root.style.setProperty(
      '--studio-border',
      isLight ? 'rgba(15, 23, 42, 0.12)' : `color-mix(in srgb, ${p.accent} 26%, rgba(255,255,255,0.08))`
    );
    root.style.setProperty('--studio-glow', `color-mix(in srgb, ${p.accent} 34%, transparent)`);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', p.bg);
  }, []);

  useEffect(() => {
    applyThemeVars(theme);
    localStorage.setItem('alma_lente_theme_v2', JSON.stringify(theme));
  }, [theme, applyThemeVars]);

  const setLanguage = useCallback((lang: LanguageCode) => {
    setLanguageState(lang);
    localStorage.setItem('alma_lente_lang', lang);
  }, []);

  const t = useCallback(
    (es: string, en: string) => (language === 'en' ? en : es),
    [language]
  );

  const refreshLibrary = useCallback(async () => {
    const items = await seedInitialLibraryIfEmpty();
    setLibrary(items);
  }, []);

  useEffect(() => {
    refreshLibrary();
  }, [refreshLibrary]);

  const addToLibrary = useCallback(async (item: LibraryItem) => {
    await saveMediaItem(item);
    setLibrary((prev) => {
      const filtered = prev.filter((x) => x.id !== item.id);
      return [item, ...filtered];
    });
  }, []);

  const removeFromLibrary = useCallback(async (id: string) => {
    await deleteMediaItem(id);
    setLibrary((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const setTheme = useCallback((palette: ThemePalette) => {
    setThemeState(palette);
  }, []);

  const updateThemeField = useCallback(
    (field: keyof ThemePalette, value: string | boolean) => {
      setThemeState((prev) => {
        const next: ThemePalette = {
          ...prev,
          id: 'custom',
          name: 'Personalizado',
          [field]: value,
        };
        if (field === 'bg' && typeof value === 'string') {
          const isLight = getLuminance(value) > 0.45;
          next.isLight = isLight;
          next.text = isLight ? '#0f172a' : '#f8fafc';
          next.textMuted = isLight ? '#475569' : '#b8b2d1';
        }
        return next;
      });
    },
    []
  );

  const applyFullUniversalColor = useCallback(
    (hex: string, mode?: 'dark' | 'light') => {
      const targetMode = mode ?? (theme.isLight ? 'light' : 'dark');
      setThemeState(deriveThemeFromSingleColor(hex, targetMode));
    },
    [theme.isLight]
  );

  const notify = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), {id, text}]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((m) => m.id !== id));
    }, 2800);
  }, []);

  const navigateToTool = useCallback((target: StudioSection, hint?: string) => {
    setSection(target);
    if (target === 'fotos') setPhotoToolHint(hint || null);
    if (target === 'video') setVideoTabHint(hint || null);
    if (target === 'dibujo') setDrawingToolHint(hint || null);
    if (target === 'biblioteca') {
      setLibraryTabHint(
        hint === 'collage' || hint === 'compare' ? hint : 'all'
      );
    }
  }, []);

  const openInPhotoEditor = useCallback((item: LibraryItem) => {
    setActivePhotoItem(item);
    setSection('fotos');
  }, []);

  return (
    <StudioContext.Provider
      value={{
        section,
        setSection,
        photoToolHint,
        setPhotoToolHint,
        videoTabHint,
        setVideoTabHint,
        drawingToolHint,
        setDrawingToolHint,
        libraryTabHint,
        setLibraryTabHint,
        navigateToTool,
        theme,
        setTheme,
        updateThemeField,
        applyFullUniversalColor,
        language,
        setLanguage,
        t,
        library,
        refreshLibrary,
        addToLibrary,
        removeFromLibrary,
        copiedAdjustments,
        setCopiedAdjustments,
        activePhotoItem,
        setActivePhotoItem,
        openInPhotoEditor,
        activeDrawingSeed,
        setActiveDrawingSeed,
        notify,
      }}
    >
      {children}
      {toasts.length > 0 && (
        <div className="fixed bottom-20 right-4 z-[90] flex flex-col gap-2 pointer-events-none no-print">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="px-4 py-2.5 rounded-xl text-xs font-medium shadow-2xl border backdrop-blur-md transition-all"
              style={{
                background: 'var(--studio-elevated)',
                borderColor: 'var(--studio-accent)',
                color: 'var(--studio-text)',
                boxShadow: '0 8px 24px var(--studio-glow)',
              }}
            >
              {toast.text}
            </div>
          ))}
        </div>
      )}
    </StudioContext.Provider>
  );
};

export function useStudio() {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used inside StudioProvider');
  return ctx;
}
