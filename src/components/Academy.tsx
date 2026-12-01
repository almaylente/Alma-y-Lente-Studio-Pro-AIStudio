import React, {useState} from 'react';
import {
  BookOpen,
  Camera,
  CheckCircle2,
  Film,
  Paintbrush,
  Palette,
  Play,
  Sliders,
  Sparkles,
} from 'lucide-react';
import {useStudio} from '../context/StudioContext';
import {STUDIO_ASSETS} from '../types/studio';

interface Lesson {
  id: string;
  category: string;
  title: string;
  duration: string;
  steps: string[];
  proTip: string;
  targetSection: 'fotos' | 'video' | 'dibujo' | 'biblioteca';
}

export const Academy: React.FC = () => {
  const {setSection, t} = useStudio();
  const [selectedLesson, setSelectedLesson] = useState<string>('l1');
  const [simAperture, setSimAperture] = useState(2.8);
  const [simShutter, setSimShutter] = useState(125);
  const [simIso, setSimIso] = useState(200);

  const lessons: Lesson[] = [
    {
      id: 'l1',
      category: t('Fotografía y Retoque', 'Photo & Retouch'),
      title: t('Retoque Natural de Retrato Sin Perder Textura', 'Natural Portrait Retouching'),
      duration: '5 min',
      steps: [
        t('1. Abre el módulo Revelado y equilibra Altas Luces (-15) y Sombras (+20).', '1. Open Develop and balance Highlights (-15) and Shadows (+20).'),
        t('2. En Piel IA, ajusta Suavizado entre 25 y 40 para conservar poros naturales.', '2. In Skin AI, set Smooth between 25 and 40 to preserve skin texture.'),
        t('3. Usa el Pincel Ojos y Dientes con opacidad suave para dar brillo sutil al iris.', '3. Use Eyes & Teeth brush gently on the iris.'),
        t('4. Finaliza con Viñeta al 18% para centrar la mirada en el rostro.', '4. Finish with 18% Vignette to draw focus to the face.'),
      ],
      proTip: t('Nunca lleves el suavizado al 100%; combinar suavizado al 30% con +12 de Claridad logra acabado de revista.', 'Combining 30% smoothing with +12 Clarity yields an editorial magazine finish.'),
      targetSection: 'fotos',
    },
    {
      id: 'l2',
      category: t('Edición de Video 4K', '4K Video Editing'),
      title: t('Cortes al Ritmo Musical y Transiciones Cinematográficas', 'Beat-Synced Cuts & Cinema Transitions'),
      duration: '7 min',
      steps: [
        t('1. En Audio/Música, inserta un beat integrado o importa tu canción.', '1. In Audio/Music, insert a beat or import your song.'),
        t('2. Pulsa "Detectar Ritmos" para marcar automáticamente los golpes musicales en la regla.', '2. Click "Detect Beats" to place rhythm markers on the ruler.'),
        t('3. Divide los clips en los puntos dorados usando la tecla S o el botón Dividir.', '3. Split clips on golden beat markers using S or Split.'),
        t('4. Toca el ícono de rayo entre clips para aplicar Disolución, Barrido Rápido o Zoom 3D.', '4. Tap the lightning icon between clips to apply transitions.'),
      ],
      proTip: t('Usa Speed Ramp "Hero Moment" en clips de acción para desacelerar justo en el punto culminante.', 'Use Speed Ramp "Hero Moment" to slow down action peaks.'),
      targetSection: 'video',
    },
    {
      id: 'l3',
      category: t('Colorimetría', 'Color Grading'),
      title: t('Cómo Dominar Curvas RGB y Ruedas de Color', 'Mastering RGB Curves & Color Wheels'),
      duration: '6 min',
      steps: [
        t('1. Activa Scopes en el editor de video o mira el Histograma RGB en Fotografía.', '1. Enable Scopes in Video or inspect the RGB Histogram in Photo.'),
        t('2. Aplica una Curva S suave para dar contraste fílmico profundo.', '2. Apply a gentle S-Curve for filmic contrast.'),
        t('3. Lleva la rueda de Sombras hacia azul/cian y las Luces hacia dorado cálido.', '3. Push Shadows wheel slightly cool and Highlights warm.'),
      ],
      proTip: t('Guarda tu ajuste en Video o cópialo en Fotos para mantener la misma estética en toda tu serie.', 'Save or Copy Adjustments to unify your visual series.'),
      targetSection: 'video',
    },
    {
      id: 'l4',
      category: t('Dibujo e Ilustración', 'Drawing & Illustration'),
      title: t('Simetría Mandala y Animación Cuadro por Cuadro', 'Mandala Symmetry & Frame Animation'),
      duration: '5 min',
      steps: [
        t('1. Elige Mandala 8x o Espejo H en el panel derecho de Dibujo.', '1. Pick Mandala 8x or Mirror H in Drawing Studio.'),
        t('2. Traza con el pincel Pluma Tinta o Neón Brillo para crear patrones luminosos.', '2. Paint with Ink or Neon brush for luminous patterns.'),
        t('3. Activa Papel Cebolla y añade cuadros en Animación para dar movimiento.', '3. Enable Onion Skin and add frames to animate.'),
      ],
      proTip: t('Trabaja el boceto en Capa 1 con opacidad baja y entinta en Capa 2 para trazos limpios.', 'Sketch on Layer 1 and ink cleanly on Layer 2.'),
      targetSection: 'dibujo',
    },
  ];

  const active = lessons.find((l) => l.id === selectedLesson) || lessons[0];
  const exposureScore = Math.log2((100 / simShutter) * (simIso / 100) * (16 / (simAperture * simAperture)));
  const simBrightness = Math.max(0.3, Math.min(1.8, 1 + exposureScore * 0.14));
  const simBlur = Math.max(0, (5.6 - simAperture) * 0.65);

  return (
    <div className="space-y-4">
      {/* Banner */}
      <div className="rounded-2xl border p-5 relative overflow-hidden" style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-8 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold" style={{color: 'var(--studio-accent-2)'}}>
              <BookOpen className="w-4 h-4" />
              <span>{t('Academia Creativa Alma y Lente', 'Alma y Lente Creative Academy')}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold">
              {t('Aprende y domina cada herramienta del estudio', 'Master every studio tool step by step')}
            </h1>
            <p className="text-xs sm:text-sm" style={{color: 'var(--studio-text-muted)'}}>
              {t('Guías prácticas, consejos de colorimetría y laboratorio interactivo de luz disponibles siempre.', 'Practical guides, color grading tips, and interactive lighting lab.')}
            </p>
          </div>
          <div className="md:col-span-4 rounded-xl overflow-hidden aspect-[16/9]">
            <img src={STUDIO_ASSETS.academyBook} alt="Academia" className="w-full h-full object-cover" />
          </div>
        </div>
      </div>

      {/* Lessons Grid + Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 space-y-2.5">
          {lessons.map((l) => (
            <button
              key={l.id}
              onClick={() => setSelectedLesson(l.id)}
              className="w-full p-4 rounded-2xl border text-left transition-all cursor-pointer"
              style={{
                backgroundColor: selectedLesson === l.id ? 'var(--studio-elevated)' : 'var(--studio-card)',
                borderColor: selectedLesson === l.id ? 'var(--studio-accent)' : 'var(--studio-border)',
              }}
            >
              <div className="flex items-center justify-between text-[11px] mb-1" style={{color: 'var(--studio-accent-2)'}}>
                <span>{l.category}</span>
                <span className="font-mono-num">{l.duration}</span>
              </div>
              <div className="text-sm font-bold">{l.title}</div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-7 rounded-2xl border p-5 space-y-4" style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <div className="text-xs font-semibold" style={{color: 'var(--studio-accent-2)'}}>{active.category} · {active.duration}</div>
              <h2 className="text-lg font-bold mt-0.5">{active.title}</h2>
            </div>
            <button
              onClick={() => setSection(active.targetSection)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              style={{background: 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))'}}
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>{t('Practicar ahora', 'Practice now')}</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {active.steps.map((st, idx) => (
              <div key={idx} className="p-3 rounded-xl border flex items-start gap-2.5 text-xs sm:text-sm" style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}>
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                <span>{st}</span>
              </div>
            ))}
          </div>

          <div className="p-3.5 rounded-xl border text-xs" style={{borderColor: 'var(--studio-accent)', backgroundColor: 'color-mix(in srgb, var(--studio-accent) 12%, transparent)'}}>
            <span className="font-bold"><Sparkles className="w-3.5 h-3.5 inline mr-1" />{t('Consejo Pro:', 'Pro Tip:')} </span>
            {active.proTip}
          </div>
        </div>
      </div>

      {/* Interactive Exposure Triangle Simulator */}
      <div className="rounded-2xl border p-5 space-y-4" style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}>
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4" style={{color: 'var(--studio-accent-3)'}} />
          <h3 className="text-sm sm:text-base font-bold">{t('Laboratorio Interactivo: Triángulo de Exposición y Profundidad', 'Interactive Lab: Exposure Triangle')}</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-5 rounded-xl overflow-hidden aspect-[16/10] relative">
            <img
              src={STUDIO_ASSETS.portraitSample}
              alt="Simulador"
              className="w-full h-full object-cover transition-all duration-150"
              style={{
                filter: `brightness(${simBrightness.toFixed(2)}) blur(${simBlur.toFixed(1)}px)`,
              }}
            />
            <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-lg bg-black/70 text-[11px] font-mono-num text-white">
              f/{simAperture} · 1/{simShutter}s · ISO {simIso}
            </div>
          </div>
          <div className="md:col-span-7 space-y-3 text-xs">
            <div>
              <div className="flex justify-between mb-1"><span>{t('Apertura (Bokeh / Desenfoque)', 'Aperture (f-stop)')}</span><span className="font-mono-num">f/{simAperture}</span></div>
              <input type="range" min={1.4} max={16} step={0.2} value={simAperture} onChange={(e) => setSimAperture(Number(e.target.value))} className="w-full studio-slider" />
            </div>
            <div>
              <div className="flex justify-between mb-1"><span>{t('Velocidad de Obturación', 'Shutter Speed')}</span><span className="font-mono-num">1/{simShutter}s</span></div>
              <input type="range" min={15} max={1000} step={5} value={simShutter} onChange={(e) => setSimShutter(Number(e.target.value))} className="w-full studio-slider" />
            </div>
            <div>
              <div className="flex justify-between mb-1"><span>{t('Sensibilidad ISO', 'ISO Sensitivity')}</span><span className="font-mono-num">{simIso}</span></div>
              <input type="range" min={100} max={3200} step={100} value={simIso} onChange={(e) => setSimIso(Number(e.target.value))} className="w-full studio-slider" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
