import React from 'react';
import {
  Aperture,
  ArrowRight,
  Camera,
  Crown,
  Film,
  Folder,
  GraduationCap,
  Heart,
  Home,
  LayoutGrid,
  Paintbrush,
  Play,
  Settings,
  Sparkles,
} from 'lucide-react';
import {useStudio} from '../context/StudioContext';
import {StudioSection} from '../types/studio';

export const Dashboard: React.FC = () => {
  const {section, setSection, navigateToTool, library, t} = useStudio();

  const mobileNavItems: Array<{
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

  return (
    <div className="flex-1 flex flex-col justify-between min-h-[calc(100vh-88px)]">
      {/* MOBILE HOME SCREEN — Exact visual architecture of user's reference interface */}
      <div className="lg:hidden flex-1 flex flex-col justify-between pt-2 pb-2">
        <div className="max-w-[310px] w-full">
          {/* Brand Logo */}
          <div className="flex flex-col items-center text-center mb-5 pr-4">
            <div className="relative w-14 h-14 flex items-center justify-center mb-2">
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
            <h1 className="text-xl font-extrabold tracking-tight leading-none text-white">
              ALMA Y LENTE
            </h1>
            <div
              className="text-sm font-bold tracking-[0.22em] mt-1"
              style={{color: 'var(--studio-accent-2)'}}
            >
              STUDIO PRO
            </div>
            <p className="font-brand italic text-sm mt-1 text-white/90">
              {t('Crea · Edita · Inspira', 'Create · Edit · Inspire')}
            </p>
          </div>

          {/* 8 Glass Stack Menu Buttons */}
          <div className="space-y-2">
            {mobileNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = section === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setSection(item.id)}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl border flex items-center gap-3.5 text-left text-[14px] font-medium transition-all duration-150 cursor-pointer backdrop-blur-md"
                  style={{
                    background: isActive
                      ? 'linear-gradient(90deg, var(--studio-accent) 0%, color-mix(in srgb, var(--studio-accent) 68%, transparent) 55%, rgba(255,255,255,0.04) 100%)'
                      : 'rgba(8, 16, 38, 0.56)',
                    borderColor: isActive
                      ? 'color-mix(in srgb, var(--studio-accent-2) 60%, rgba(255,255,255,0.32))'
                      : 'rgba(255, 255, 255, 0.14)',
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
          </div>

          {/* Direct Canon EOS R Camera Quick Pill under menu */}
          <button
            onClick={() => setSection('camaras')}
            className="mt-3 w-full min-h-[42px] px-4 py-2 rounded-2xl border flex items-center justify-between text-xs font-semibold backdrop-blur-md cursor-pointer hover:brightness-110 transition-all"
            style={{
              backgroundColor: 'rgba(8, 16, 38, 0.72)',
              borderColor: 'color-mix(in srgb, var(--studio-accent-2) 40%, rgba(255,255,255,0.14))',
              color: '#ffffff',
            }}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Aperture className="w-4 h-4 shrink-0" style={{color: 'var(--studio-accent-2)'}} />
              <span className="truncate">{t('Conectar Canon EOS R (Solo Fotos)', 'Connect Canon EOS R (Photos Only)')}</span>
            </span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-80" />
          </button>
        </div>

        {/* Bottom Footer Row matching screenshot */}
        <div className="flex items-end justify-between gap-3 pt-6">
          <button
            onClick={() => setSection('acerca')}
            className="rounded-2xl border px-3.5 py-2.5 flex items-center gap-2.5 text-left backdrop-blur-md cursor-pointer"
            style={{
              backgroundColor: 'rgba(8, 16, 38, 0.78)',
              borderColor: 'rgba(255, 255, 255, 0.14)',
            }}
          >
            <div className="w-8 h-8 rounded-full bg-amber-500/15 border border-amber-400/35 flex items-center justify-center shrink-0">
              <Crown className="w-4 h-4 text-amber-400 fill-amber-400" />
            </div>
            <div>
              <div className="text-xs font-bold text-amber-300 leading-tight">
                {t('Versión Pro', 'Pro Version')}
              </div>
              <div className="text-[10px]" style={{color: 'var(--studio-text-muted)'}}>
                {t('100% Gratis • Sin Límites', '100% Free • Unlimited')}
              </div>
            </div>
          </button>

          <button
            onClick={() => setSection('biblioteca')}
            className="text-right cursor-pointer shrink-0"
          >
            <div className="font-brand italic text-base leading-tight text-white">
              {t('Tu creatividad', 'Your creativity')}
              <br />
              {t('sin límites', 'without limits')}
            </div>
            <div
              className="font-brand italic text-sm mt-0.5 flex items-center justify-end gap-1"
              style={{color: 'var(--studio-accent-2)'}}
            >
              <span>{t('Nuestro Estudio', 'Our Studio')}</span>
              <Heart className="w-3.5 h-3.5 shrink-0" />
            </div>
          </button>
        </div>
      </div>

      {/* DESKTOP STAGE — Preserves full 1440px breathing room with Canon EOS R focal canvas */}
      <div className="hidden lg:flex flex-1 flex-col justify-between py-6">
        {/* Top Hero Editorial Intro over atmospheric Canon EOS R backdrop */}
        <div className="max-w-xl space-y-4 pt-6">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase" style={{color: 'var(--studio-accent-2)'}}>
            Alma y Lente Studio Pro
          </p>
          <h1 className="text-5xl font-extrabold tracking-tight leading-[1.08] text-white text-balance">
            {t('Crea. Edita.', 'Create. Edit.')}{' '}
            <span style={{color: 'var(--studio-accent-2)'}}>
              {t('Inspira.', 'Inspire.')}
            </span>
          </h1>
          <p className="text-base leading-relaxed" style={{color: 'var(--studio-text-muted)'}}>
            {t(
              'Estudio creativo completo sin marcas de agua: fotografía con separación de frecuencias, video multipista hasta 8K 8D, ilustración digital y conexión directa de fotos con cámaras Canon EOS R.',
              'Watermark-free creative studio: frequency separation photo retouching, up to 8K 8D video editing, digital illustration, and Canon EOS R photo connection.'
            )}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => setSection('camaras')}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl text-xs font-bold text-white flex items-center gap-2.5 hover:brightness-110 transition-all cursor-pointer shadow-lg"
              style={{
                background: 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))',
                boxShadow: '0 8px 26px var(--studio-glow)',
              }}
            >
              <Aperture className="w-4 h-4" />
              <span>{t('Conectar Canon EOS R (Solo Fotos)', 'Connect Canon EOS R (Photos Only)')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => setSection('estudios')}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl border text-xs font-semibold flex items-center gap-2 backdrop-blur-md hover:bg-white/10 transition-all cursor-pointer"
              style={{
                backgroundColor: 'rgba(8, 16, 38, 0.65)',
                borderColor: 'rgba(255, 255, 255, 0.16)',
              }}
            >
              <LayoutGrid className="w-4 h-4" style={{color: 'var(--studio-accent-2)'}} />
              <span>{t('Explorar 23 Estudios Pro', 'Explore 23 Pro Studios')}</span>
            </button>
          </div>
        </div>

        {/* Bottom Desktop Quick Glass Cards + Poetic Signature */}
        <div className="space-y-6 pt-10">
          <div className="grid grid-cols-4 gap-3 max-w-4xl">
            <button
              onClick={() => navigateToTool('fotos', 'frecuencias')}
              className="rounded-2xl border p-4 text-left backdrop-blur-md hover:brightness-110 transition-all cursor-pointer"
              style={{
                backgroundColor: 'rgba(8, 16, 38, 0.68)',
                borderColor: 'rgba(255, 255, 255, 0.12)',
              }}
            >
              <Sparkles className="w-5 h-5 mb-2" style={{color: 'var(--studio-accent-2)'}} />
              <div className="text-sm font-bold">{t('Fotografía IA', 'AI Photography')}</div>
              <div className="text-xs mt-0.5" style={{color: 'var(--studio-text-muted)'}}>
                {t('20 módulos · Sep. de frecuencias', '20 modules · Freq. separation')}
              </div>
            </button>

            <button
              onClick={() => setSection('video')}
              className="rounded-2xl border p-4 text-left backdrop-blur-md hover:brightness-110 transition-all cursor-pointer"
              style={{
                backgroundColor: 'rgba(8, 16, 38, 0.68)',
                borderColor: 'rgba(255, 255, 255, 0.12)',
              }}
            >
              <Film className="w-5 h-5 mb-2" style={{color: 'var(--studio-accent-2)'}} />
              <div className="text-sm font-bold">{t('Edición de Video', 'Video Editing')}</div>
              <div className="text-xs mt-0.5" style={{color: 'var(--studio-text-muted)'}}>
                {t('27 transiciones · 360p a 8K 8D', '27 transitions · 360p to 8K 8D')}
              </div>
            </button>

            <button
              onClick={() => setSection('dibujo')}
              className="rounded-2xl border p-4 text-left backdrop-blur-md hover:brightness-110 transition-all cursor-pointer"
              style={{
                backgroundColor: 'rgba(8, 16, 38, 0.68)',
                borderColor: 'rgba(255, 255, 255, 0.12)',
              }}
            >
              <Paintbrush className="w-5 h-5 mb-2" style={{color: 'var(--studio-accent-2)'}} />
              <div className="text-sm font-bold">{t('Dibujo e Ilustración', 'Drawing Studio')}</div>
              <div className="text-xs mt-0.5" style={{color: 'var(--studio-text-muted)'}}>
                {t('16 pinceles · Simetría · GIF', '16 brushes · Symmetry · GIF')}
              </div>
            </button>

            <button
              onClick={() => setSection('camaras')}
              className="rounded-2xl border p-4 text-left backdrop-blur-md hover:brightness-110 transition-all cursor-pointer"
              style={{
                backgroundColor: 'rgba(8, 16, 38, 0.68)',
                borderColor: 'rgba(255, 255, 255, 0.12)',
              }}
            >
              <Aperture className="w-5 h-5 mb-2" style={{color: 'var(--studio-accent-2)'}} />
              <div className="text-sm font-bold">Canon EOS R</div>
              <div className="text-xs mt-0.5" style={{color: 'var(--studio-text-muted)'}}>
                {t('Wi-Fi · BT · Cable sin OTG', 'Wi-Fi · BT · USB no OTG')}
              </div>
            </button>
          </div>

          <div className="flex items-end justify-between">
            <button
              onClick={() => setSection('biblioteca')}
              className="text-xs hover:underline cursor-pointer"
              style={{color: 'var(--studio-text-muted)'}}
            >
              {library.length} {t('proyectos en tu biblioteca local', 'projects in local library')} →
            </button>

            <button
              onClick={() => setSection('biblioteca')}
              className="text-right cursor-pointer"
            >
              <div className="font-brand italic text-2xl leading-tight text-white">
                {t('Tu creatividad sin límites', 'Your creativity without limits')}
              </div>
              <div
                className="font-brand italic text-base flex items-center justify-end gap-1.5"
                style={{color: 'var(--studio-accent-2)'}}
              >
                <span>{t('Nuestro Estudio', 'Our Studio')}</span>
                <Heart className="w-4 h-4" />
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
