import React, {useMemo, useState} from 'react';
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Crown,
  Folder,
  GraduationCap,
  Heart,
  Home,
  LayoutGrid,
  Paintbrush,
  Play,
  Search,
  Settings,
  X,
} from 'lucide-react';
import {useStudio} from '../context/StudioContext';
import {StudioSection} from '../types/studio';

interface SearchEntry {
  id: string;
  label: string;
  category: string;
  section: StudioSection;
  hint?: string;
}

export const HERO_CAMERA_ART =
  '/assets/aistudio/WhatsApp_Image_2026-11-30_at_15.58.57_00a67f33.jpeg';

export const Layout: React.FC<{children: React.ReactNode}> = ({children}) => {
  const {
    section,
    setSection,
    navigateToTool,
    t,
    library,
  } = useStudio();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const navItems: Array<{
    id: StudioSection;
    label: string;
    icon: React.ComponentType<{className?: string; style?: React.CSSProperties}>;
  }> = [
    {id: 'inicio', label: t('Inicio', 'Home'), icon: Home},
    {id: 'fotos', label: t('Fotografía IA', 'AI Photography'), icon: Camera},
    {id: 'video', label: t('Edición de Video', 'Video Editing'), icon: Play},
    {id: 'dibujo', label: t('Dibujo e Ilustración', 'Drawing & Illustration'), icon: Paintbrush},
    {id: 'estudios', label: t('23 Estudios Pro', '23 Pro Studios'), icon: LayoutGrid},
    {id: 'biblioteca', label: t('Biblioteca', 'Library'), icon: Folder},
    {id: 'academia', label: t('Academia', 'Academy'), icon: GraduationCap},
    {id: 'ajustes', label: t('Ajustes', 'Settings'), icon: Settings},
  ];

  const sectionTitles: Record<StudioSection, string> = {
    inicio: 'Alma y Lente',
    fotos: t('Fotografía IA', 'AI Photography'),
    video: t('Edición de Video', 'Video Editing'),
    dibujo: t('Dibujo e Ilustración', 'Drawing & Illustration'),
    estudios: t('23 Estudios Pro', '23 Pro Studios'),
    biblioteca: t('Biblioteca', 'Library'),
    camaras: t('Cámaras Canon EOS R', 'Canon EOS R Cameras'),
    academia: t('Academia', 'Academy'),
    ajustes: t('Ajustes', 'Settings'),
    acerca: t('Versión Pro', 'Pro Version'),
  };

  const searchableEntries: SearchEntry[] = useMemo(
    () => [
      {id: 's1', label: t('Retoque facial y piel natural', 'Face retouch & natural skin'), category: t('Fotografía', 'Photo'), section: 'fotos', hint: 'retoque'},
      {id: 's1b', label: t('Separación de frecuencias (Color y Textura)', 'Frequency Separation (Tone & Texture)'), category: t('Fotografía', 'Photo'), section: 'fotos', hint: 'frecuencias'},
      {id: 's2', label: t('Maquillaje digital y Ojos', 'Digital makeup & Eyes'), category: t('Fotografía', 'Photo'), section: 'fotos', hint: 'maquillaje'},
      {id: 's3', label: t('Curvas RGB y Mezclador HSL', 'RGB Curves & HSL Mixer'), category: t('Fotografía', 'Photo'), section: 'fotos', hint: 'curvas'},
      {id: 's4', label: t('Exportar Video (360p, 4K, 6K, 8K, 8K 8D)', 'Export Video (360p, 4K, 6K, 8K, 8K 8D)'), category: t('Video', 'Video'), section: 'video', hint: 'medios'},
      {id: 's5', label: t('Transiciones y Efectos VFX', 'Transitions & VFX Effects'), category: t('Video', 'Video'), section: 'video', hint: 'transiciones'},
      {id: 's6', label: t('Audio 8D, Música y Voz en Off', '8D Audio, Music & Voiceover'), category: t('Video', 'Video'), section: 'video', hint: 'audio'},
      {id: 's7', label: t('16 Pinceles, Simetría y Animación', '16 Brushes, Symmetry & Animation'), category: t('Dibujo', 'Drawing'), section: 'dibujo', hint: 'pinceles'},
      {id: 's8', label: t('Conectar Cámaras Canon EOS R (Wi-Fi, Bluetooth, Cable sin OTG)', 'Connect Canon EOS R Cameras (Wi-Fi, Bluetooth, USB no OTG)'), category: t('Cámaras', 'Cameras'), section: 'camaras'},
      {id: 's9', label: t('Collages y Comparador Antes / Después', 'Collages & Before / After Compare'), category: t('Biblioteca', 'Library'), section: 'biblioteca', hint: 'collage'},
      {id: 's10', label: t('23 Estudios Pro', '23 Pro Studios'), category: t('Estudios', 'Studios'), section: 'estudios'},
      {id: 's11', label: t('Cambiar color de toda la interfaz', 'Customize full UI color'), category: t('Ajustes', 'Settings'), section: 'ajustes'},
      ...library.map((item) => ({
        id: `lib-${item.id}`,
        label: item.title,
        category: t('Biblioteca', 'Library'),
        section: 'biblioteca' as StudioSection,
      })),
    ],
    [library, t]
  );

  const filteredSearch = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return searchableEntries.slice(0, 7);
    return searchableEntries
      .filter(
        (e) =>
          e.label.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [searchQuery, searchableEntries]);

  const isMobileHome = section === 'inicio';

  return (
    <div
      className="min-h-screen flex flex-col lg:flex-row relative overflow-x-hidden"
      style={{
        backgroundColor: 'var(--studio-bg)',
        color: 'var(--studio-text)',
      }}
    >
      {/* Atmospheric Midnight Sapphire / Dynamic Color Backdrop */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(circle at 72% 48%, color-mix(in srgb, var(--studio-accent) 26%, transparent) 0%, transparent 56%), radial-gradient(circle at 12% 16%, color-mix(in srgb, var(--studio-accent-2) 14%, transparent) 0%, transparent 45%)',
        }}
      />

      {/* Right-side Canon EOS R Hero Artwork Layer on Inicio (desktop + mobile) */}
      {section === 'inicio' && (
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <img
            src={HERO_CAMERA_ART}
            alt="Canon EOS R Studio Backdrop"
            referrerPolicy="no-referrer"
            className="absolute right-0 bottom-0 w-full h-full object-cover object-right opacity-85"
            style={{
              WebkitMaskImage:
                'radial-gradient(ellipse 68% 60% at 78% 64%, rgba(0,0,0,0.95) 28%, rgba(0,0,0,0.45) 54%, transparent 78%)',
              maskImage:
                'radial-gradient(ellipse 68% 60% at 78% 64%, rgba(0,0,0,0.95) 28%, rgba(0,0,0,0.45) 54%, transparent 78%)',
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, var(--studio-bg) 0%, color-mix(in srgb, var(--studio-bg) 78%, transparent) 38%, transparent 72%)',
            }}
          />
        </div>
      )}

      {/* Desktop Left Sidebar (Exact visual match to reference stack) */}
      <aside
        className="hidden lg:flex lg:sticky top-0 left-0 z-30 h-screen w-[280px] shrink-0 flex-col justify-between px-4 py-5 border-r backdrop-blur-xl"
        style={{
          background:
            'linear-gradient(180deg, color-mix(in srgb, var(--studio-sidebar) 92%, transparent) 0%, color-mix(in srgb, var(--studio-bg) 96%, transparent) 100%)',
          borderColor: 'color-mix(in srgb, var(--studio-accent-2) 14%, transparent)',
        }}
      >
        <div className="flex flex-col flex-1 min-h-0">
          {/* Brand Crest */}
          <div className="flex flex-col items-center text-center pt-1 pb-5">
            <div className="relative w-14 h-14 flex items-center justify-center mb-2.5">
              <div
                className="w-12 h-12 rounded-full border-2 flex items-center justify-center shadow-lg"
                style={{
                  borderColor: 'var(--studio-accent-2)',
                  background:
                    'radial-gradient(circle, color-mix(in srgb, var(--studio-accent) 45%, #050a18) 0%, #050a18 75%)',
                  boxShadow: '0 0 22px var(--studio-glow)',
                }}
              >
                <div
                  className="w-5 h-5 rounded-full border"
                  style={{borderColor: 'var(--studio-accent-3)'}}
                />
              </div>
              <span
                className="absolute -top-0.5 right-0.5 w-2.5 h-2.5 rounded-full"
                style={{
                  backgroundColor: 'var(--studio-accent-2)',
                  boxShadow: '0 0 10px var(--studio-accent-2)',
                }}
              />
            </div>
            <div className="text-xl font-extrabold tracking-tight leading-none text-white">
              ALMA Y LENTE
            </div>
            <div
              className="text-sm font-bold tracking-[0.22em] mt-1"
              style={{color: 'var(--studio-accent-2)'}}
            >
              STUDIO PRO
            </div>
            <div className="font-brand italic text-sm mt-1 text-white/90">
              {t('Crea · Edita · Inspira', 'Create · Edit · Inspire')}
            </div>
          </div>

          {/* 8 Translucent Glass Navigation Buttons */}
          <nav className="space-y-2 overflow-y-auto pr-0.5 flex-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = section === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setSection(item.id)}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl border flex items-center gap-3.5 text-left text-[13.5px] font-medium transition-all duration-150 cursor-pointer backdrop-blur-md"
                  style={{
                    background: isActive
                      ? 'linear-gradient(90deg, var(--studio-accent) 0%, color-mix(in srgb, var(--studio-accent) 68%, transparent) 55%, rgba(255,255,255,0.04) 100%)'
                      : 'rgba(255, 255, 255, 0.03)',
                    borderColor: isActive
                      ? 'color-mix(in srgb, var(--studio-accent-2) 60%, rgba(255,255,255,0.28))'
                      : 'rgba(255, 255, 255, 0.1)',
                    color: '#ffffff',
                    boxShadow: isActive ? '0 6px 24px var(--studio-glow)' : 'none',
                  }}
                >
                  <Icon
                    className="w-4 h-4 shrink-0"
                    style={{
                      color: isActive ? '#ffffff' : 'var(--studio-accent-2)',
                    }}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Versión Pro Pill */}
        <button
          onClick={() => setSection('acerca')}
          className="mt-4 w-full rounded-2xl border px-3.5 py-2.5 flex items-center gap-3 text-left transition-all hover:brightness-110 cursor-pointer backdrop-blur-md"
          style={{
            backgroundColor: 'rgba(8, 16, 38, 0.72)',
            borderColor: 'rgba(255, 255, 255, 0.14)',
          }}
        >
          <div className="w-9 h-9 rounded-full bg-amber-500/15 border border-amber-400/35 flex items-center justify-center shrink-0">
            <Crown className="w-4 h-4 text-amber-400 fill-amber-400" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-amber-300 leading-tight">
              {t('Versión Pro', 'Pro Version')}
            </div>
            <div className="text-[11px] truncate" style={{color: 'var(--studio-text-muted)'}}>
              {t('100% Gratis • Sin Límites', '100% Free • Unlimited')}
            </div>
          </div>
        </button>
      </aside>

      {/* Main Viewport Area */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        {/* Top Bar (Matches screenshot's "Cómo usar" + Settings Gear, plus Back button when inside mobile editor) */}
        <header className="sticky top-0 z-30 px-4 sm:px-6 pt-3 pb-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            {!isMobileHome && (
              <button
                onClick={() => setSection('inicio')}
                className="lg:hidden min-h-[42px] px-3 rounded-full border flex items-center gap-1.5 text-xs font-semibold backdrop-blur-md cursor-pointer"
                style={{
                  backgroundColor: 'rgba(8, 16, 38, 0.68)',
                  borderColor: 'rgba(255, 255, 255, 0.14)',
                }}
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{t('Inicio', 'Home')}</span>
              </button>
            )}
            {!isMobileHome && (
              <span className="lg:hidden text-sm font-bold truncate">
                {sectionTitles[section]}
              </span>
            )}
            {isMobileHome && <div className="lg:hidden" />}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setSearchOpen(true)}
              className="min-h-[42px] min-w-[42px] px-3 rounded-full border flex items-center justify-center gap-2 text-xs font-medium backdrop-blur-md hover:brightness-110 transition-all cursor-pointer"
              style={{
                backgroundColor: 'rgba(8, 16, 38, 0.68)',
                borderColor: 'rgba(255, 255, 255, 0.14)',
              }}
              title={t('Buscar herramientas', 'Search tools')}
              aria-label={t('Buscar herramientas', 'Search tools')}
            >
              <Search className="w-4 h-4" style={{color: 'var(--studio-accent-2)'}} />
              <span className="hidden sm:inline">{t('Buscar', 'Search')}</span>
            </button>

            <button
              onClick={() => setSection('academia')}
              className="min-h-[42px] px-4 rounded-full border flex items-center gap-2 text-xs font-medium backdrop-blur-md hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'rgba(8, 16, 38, 0.68)',
                borderColor: 'rgba(255, 255, 255, 0.14)',
              }}
            >
              <BookOpen className="w-4 h-4" style={{color: 'var(--studio-accent-2)'}} />
              <span>{t('Cómo usar', 'How to use')}</span>
            </button>

            <button
              onClick={() => setSection('ajustes')}
              className="min-h-[42px] min-w-[42px] rounded-full border flex items-center justify-center backdrop-blur-md hover:brightness-110 transition-all cursor-pointer"
              style={{
                backgroundColor: 'rgba(8, 16, 38, 0.68)',
                borderColor: 'rgba(255, 255, 255, 0.14)',
              }}
              title={t('Ajustes y colores', 'Settings & colors')}
              aria-label={t('Ajustes', 'Settings')}
            >
              <Settings className="w-4 h-4 text-white" />
            </button>
          </div>
        </header>

        {/* Active Page Content */}
        <main className="flex-1 px-4 sm:px-6 pb-6 pt-1 max-w-[1440px] w-full mx-auto flex flex-col">
          {children}
        </main>
      </div>

      {/* Quick Global Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center p-4 pt-16"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl border p-4 shadow-2xl space-y-3"
            style={{
              backgroundColor: 'var(--studio-card)',
              borderColor: 'var(--studio-border)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-center gap-2.5 px-3.5 h-11 rounded-2xl border"
              style={{
                backgroundColor: 'var(--studio-elevated)',
                borderColor: 'var(--studio-accent)',
              }}
            >
              <Search className="w-4 h-4 shrink-0" style={{color: 'var(--studio-accent-2)'}} />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t(
                  'Buscar estudios, separación de frecuencias, 8K 8D, Canon EOS R...',
                  'Search studios, frequency separation, 8K 8D, Canon EOS R...'
                )}
                className="w-full bg-transparent text-xs sm:text-sm outline-none"
                style={{color: 'var(--studio-text)'}}
              />
              <button
                onClick={() => setSearchOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1 max-h-72 overflow-y-auto">
              {filteredSearch.map((entry) => (
                <button
                  key={entry.id}
                  onClick={() => {
                    navigateToTool(entry.section, entry.hint);
                    setSearchOpen(false);
                    setSearchQuery('');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl flex items-center justify-between text-left text-xs hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <span className="font-medium truncate">{entry.label}</span>
                  <span
                    className="text-[11px] shrink-0 ml-2"
                    style={{color: 'var(--studio-accent-2)'}}
                  >
                    {entry.category}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
