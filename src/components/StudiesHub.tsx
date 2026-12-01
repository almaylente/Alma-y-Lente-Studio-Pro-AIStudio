import React, {useState} from 'react';
import {
  Aperture,
  ArrowRight,
  Blend,
  Brush,
  Camera,
  Contrast,
  Crop,
  Eraser,
  Film,
  FlipHorizontal2,
  Grid,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Music,
  Palette,
  Sliders,
  Sparkles,
  SquareStack,
  Type,
  Wand2,
  Zap,
} from 'lucide-react';
import {useStudio} from '../context/StudioContext';
import {StudioSection} from '../types/studio';

interface ProStudyItem {
  id: number;
  title: string;
  category: 'Foto' | 'Video' | 'Dibujo' | 'Cámara' | 'Archivo';
  subtitle: string;
  section: StudioSection;
  hint?: string;
  icon: React.ComponentType<{className?: string}>;
}

export const StudiesHub: React.FC = () => {
  const {navigateToTool, setSection, t} = useStudio();
  const [filter, setFilter] = useState<'Todos' | ProStudyItem['category']>('Todos');

  const studies: ProStudyItem[] = [
    {id: 1, title: t('Revelado RAW Pro', 'Pro RAW Develop'), category: 'Foto', subtitle: t('Exposición, luces, sombras y claridad', 'Exposure, highlights, shadows & clarity'), section: 'fotos', hint: 'revelado', icon: Sliders},
    {id: 2, title: t('Retoque Facial IA', 'AI Face Retouch'), category: 'Foto', subtitle: t('Piel natural y luminosidad de rostro', 'Natural skin & portrait radiance'), section: 'fotos', hint: 'retoque', icon: Sparkles},
    {id: 3, title: t('Separación de Frecuencias', 'Frequency Separation'), category: 'Foto', subtitle: t('Color y textura en capas separadas', 'Tone & texture separated layers'), section: 'fotos', hint: 'frecuencias', icon: Layers},
    {id: 4, title: t('Maquillaje Digital', 'Digital Makeup'), category: 'Foto', subtitle: t('Labios, rubor e iluminación selectiva', 'Lips, blush & selective glow'), section: 'fotos', hint: 'maquillaje', icon: Palette},
    {id: 5, title: t('Ojos y Sonrisa', 'Eyes & Smile'), category: 'Foto', subtitle: t('Realce de iris y blanqueado dental', 'Iris detail & teeth whitening'), section: 'fotos', hint: 'ojos', icon: Wand2},
    {id: 6, title: t('Curvas RGB Maestras', 'Master RGB Curves'), category: 'Foto', subtitle: t('Control tonal punto a punto', 'Point-by-point tonal curves'), section: 'fotos', hint: 'curvas', icon: Contrast},
    {id: 7, title: t('Mezclador HSL 8 Bandas', '8-Band HSL Mixer'), category: 'Foto', subtitle: t('Matiz, saturación y luminancia', 'Hue, saturation & luminance'), section: 'fotos', hint: 'hsl', icon: Blend},
    {id: 8, title: t('LUTs Cinematográficos', 'Cinematic LUTs'), category: 'Foto', subtitle: t('12 estilos fílmicos y editoriales', '12 film & editorial looks'), section: 'fotos', hint: 'filtros', icon: Camera},
    {id: 9, title: t('Máscaras y Recorte', 'Masks & Cutout'), category: 'Foto', subtitle: t('Radial, lineal y difuminado suave', 'Radial, linear & soft feather'), section: 'fotos', hint: 'mascaras', icon: SquareStack},
    {id: 10, title: t('Fondos Inteligentes', 'Smart Backgrounds'), category: 'Foto', subtitle: t('Desenfoque, sólido o transparente', 'Blur, solid or transparent'), section: 'fotos', hint: 'fondos', icon: ImageIcon},
    {id: 11, title: t('Pincel Eliminador', 'Heal & Clone Brush'), category: 'Foto', subtitle: t('Borra imperfecciones y objetos', 'Remove blemishes & objects'), section: 'fotos', hint: 'eliminar', icon: Eraser},
    {id: 12, title: t('HDR y Ampliación 4x', 'HDR & 4x Upscale'), category: 'Foto', subtitle: t('Detalle extremo y reducción ruido', 'Extreme detail & denoise'), section: 'fotos', hint: 'hdr', icon: Maximize2},
    {id: 13, title: t('Diseño, Capas y Texto', 'Design, Layers & Text'), category: 'Foto', subtitle: t('Tipografía, stickers y composición', 'Typography, stickers & layout'), section: 'fotos', hint: 'capas', icon: Type},
    {id: 14, title: t('Línea de Tiempo 8K 8D', '8K 8D Video Timeline'), category: 'Video', subtitle: t('Multipista con export 360p a 8K 8D', 'Multitrack export 360p to 8K 8D'), section: 'video', hint: 'medios', icon: Film},
    {id: 15, title: t('27 Transiciones Cine', '27 Cine Transitions'), category: 'Video', subtitle: t('Cine, movimiento, máscaras y 3D', 'Cinema, motion, masks & 3D'), section: 'video', hint: 'transiciones', icon: Zap},
    {id: 16, title: t('Efectos VFX y Clima', 'VFX & Weather FX'), category: 'Video', subtitle: t('VHS, glitch, lluvia, fuego y destellos', 'VHS, glitch, rain, fire & flares'), section: 'video', hint: 'efectos', icon: Sparkles},
    {id: 17, title: t('Colorimetría y Scopes', 'Color & Scopes'), category: 'Video', subtitle: t('Ruedas 3 vías e histograma RGB vivo', '3-way wheels & live RGB scope'), section: 'video', hint: 'color', icon: Palette},
    {id: 18, title: t('Audio 8D y Voz en Off', '8D Audio & Voiceover'), category: 'Video', subtitle: t('Música offline, EQ, micrófono y 8D', 'Offline music, EQ, mic & 8D'), section: 'video', hint: 'audio', icon: Music},
    {id: 19, title: t('Ilustración 16 Pinceles', '16-Brush Illustration'), category: 'Dibujo', subtitle: t('Óleo, acuarela, tinta manga y capas', 'Oil, watercolor, ink & layers'), section: 'dibujo', hint: 'pinceles', icon: Brush},
    {id: 20, title: t('Simetría Mandala 8x', 'Mandala 8x Symmetry'), category: 'Dibujo', subtitle: t('Espejo radial y guías de perspectiva', 'Radial mirror & perspective grids'), section: 'dibujo', hint: 'simetria', icon: FlipHorizontal2},
    {id: 21, title: t('Animación Cuadro a Cuadro', 'Frame-by-Frame Anim'), category: 'Dibujo', subtitle: t('Papel cebolla y exportación GIF', 'Onion skin & GIF export'), section: 'dibujo', hint: 'animacion', icon: Crop},
    {id: 22, title: t('Collages y Lotes ZIP', 'Collages & Batch ZIP'), category: 'Archivo', subtitle: t('Comparador Antes/Después y ZIP', 'Before/After compare & ZIP'), section: 'biblioteca', hint: 'collage', icon: Grid},
    {id: 23, title: t('Cámaras Canon EOS R', 'Canon EOS R Cameras'), category: 'Cámara', subtitle: t('Wi-Fi, Bluetooth y Cable sin OTG · Solo fotos', 'Wi-Fi, Bluetooth & USB no OTG · Photos only'), section: 'camaras', icon: Aperture},
  ];

  const categories: Array<'Todos' | ProStudyItem['category']> = ['Todos', 'Foto', 'Video', 'Dibujo', 'Cámara', 'Archivo'];

  const visible = filter === 'Todos' ? studies : studies.filter((s) => s.category === filter);

  return (
    <div className="space-y-4">
      <div
        className="rounded-2xl border p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--studio-card) 82%, transparent)',
          borderColor: 'var(--studio-border)',
        }}
      >
        <div>
          <h1 className="text-lg sm:text-xl font-bold">
            {t('23 Estudios Profesionales', '23 Pro Creative Studios')}
          </h1>
          <p className="text-xs sm:text-sm mt-0.5" style={{color: 'var(--studio-text-muted)'}}>
            {t(
              'Acceso directo a todos los módulos especializados de fotografía, video 8K 8D, dibujo y cámaras Canon EOS R.',
              'Direct launch into every specialized photo, 8K 8D video, drawing, and Canon EOS R camera module.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => {
            const active = filter === cat;
            return (
              <button
                key={cat}
                onClick={() => setFilter(cat)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap"
                style={{
                  background: active
                    ? 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))'
                    : 'var(--studio-elevated)',
                  borderColor: active ? 'transparent' : 'var(--studio-border)',
                  color: active ? '#ffffff' : 'var(--studio-text)',
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {visible.map((study) => {
          const Icon = study.icon;
          return (
            <button
              key={study.id}
              onClick={() => {
                if (study.hint) navigateToTool(study.section, study.hint);
                else setSection(study.section);
              }}
              className="rounded-2xl border p-4 text-left flex flex-col justify-between gap-3 hover:brightness-110 transition-all cursor-pointer group backdrop-blur-md"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--studio-card) 85%, transparent)',
                borderColor: 'var(--studio-border)',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--studio-accent) 22%, var(--studio-elevated))',
                    borderColor: 'var(--studio-border)',
                    color: 'var(--studio-accent-2)',
                  }}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-mono-num" style={{color: 'var(--studio-text-muted)'}}>
                  {String(study.id).padStart(2, '0')} · {study.category}
                </span>
              </div>

              <div>
                <h2 className="text-sm font-bold leading-snug group-hover:text-sky-300 transition-colors">
                  {study.title}
                </h2>
                <p className="text-xs mt-1 line-clamp-2" style={{color: 'var(--studio-text-muted)'}}>
                  {study.subtitle}
                </p>
              </div>

              <div className="flex items-center justify-between pt-1 text-xs font-semibold" style={{color: 'var(--studio-accent-2)'}}>
                <span>{t('Abrir estudio', 'Open studio')}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
