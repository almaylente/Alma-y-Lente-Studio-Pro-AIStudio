import React, {useRef, useState} from 'react';
import {
  Check,
  Crown,
  Download,
  Globe,
  Heart,
  Keyboard,
  Moon,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import {PRESET_THEMES, useStudio} from '../context/StudioContext';
import {
  clearAllStudioData,
  exportFullBackup,
  importFullBackup,
} from '../utils/storage';

export const SettingsPanel: React.FC = () => {
  const {
    theme,
    setTheme,
    updateThemeField,
    applyFullUniversalColor,
    language,
    setLanguage,
    library,
    refreshLibrary,
    t,
    notify,
  } = useStudio();

  const [universalHex, setUniversalHex] = useState(theme.accent);
  const [baseMode, setBaseMode] = useState<'dark' | 'light'>(theme.isLight ? 'light' : 'dark');
  const importInputRef = useRef<HTMLInputElement>(null);

  const handleUniversalColorChange = (hex: string, mode: 'dark' | 'light' = baseMode) => {
    setUniversalHex(hex);
    setBaseMode(mode);
    applyFullUniversalColor(hex, mode);
  };

  const handleExportBackup = async () => {
    const json = await exportFullBackup();
    const blob = new Blob([json], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `alma-y-lente-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify(t('Respaldo completo descargado', 'Full backup downloaded'));
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const txt = await f.text();
      const count = await importFullBackup(txt);
      await refreshLibrary();
      notify(t(`Respaldo restaurado (${count} elementos)`, `Backup restored (${count} items)`));
    } catch {
      notify(t('El archivo de respaldo no es válido', 'Invalid backup file'));
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      {/* Universal Color Customizer */}
      <div
        className="rounded-2xl border p-5 space-y-5"
        style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Palette className="w-5 h-5" style={{color: 'var(--studio-accent-2)'}} />
              <span>{t('Selector Universal de Color de Interfaz', 'Universal Interface Color Customizer')}</span>
            </h2>
            <p className="text-xs mt-1" style={{color: 'var(--studio-text-muted)'}}>
              {t('Cambia el color de toda la aplicación a cualquier tono que elijas al instante.', 'Change the color of the entire interface to any color you choose.')}
            </p>
          </div>
          <button
            onClick={() => {
              setTheme(PRESET_THEMES[0]);
              setUniversalHex(PRESET_THEMES[0].accent);
              setBaseMode('dark');
              notify(t('Tema original restaurado', 'Original theme restored'));
            }}
            className="px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            style={{borderColor: 'var(--studio-border)'}}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t('Restaurar Original', 'Reset Default')}</span>
          </button>
        </div>

        {/* Single Master Color Picker + Mode */}
        <div
          className="p-4 rounded-2xl border grid grid-cols-1 md:grid-cols-12 gap-4 items-center"
          style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}
        >
          <div className="md:col-span-5 flex items-center gap-3">
            <input
              type="color"
              value={universalHex}
              onChange={(e) => handleUniversalColorChange(e.target.value)}
              className="w-16 h-16 rounded-2xl border-2 border-white/40 cursor-pointer bg-transparent shrink-0"
              aria-label={t('Elegir color principal', 'Pick master color')}
            />
            <div className="space-y-1">
              <div className="text-xs font-bold">{t('Color Libre (Cualquier Tono)', 'Free Color Picker')}</div>
              <input
                type="text"
                value={universalHex}
                onChange={(e) => {
                  const val = e.target.value;
                  setUniversalHex(val);
                  if (/^#[0-9a-fA-F]{6}$/.test(val)) {
                    handleUniversalColorChange(val);
                  }
                }}
                className="px-2.5 py-1 rounded-lg border bg-black/30 font-mono-num text-xs w-28"
                style={{borderColor: 'var(--studio-border)'}}
              />
            </div>
          </div>

          <div className="md:col-span-7 space-y-2">
            <div className="text-xs font-semibold">{t('Modo de Base', 'Base Surface Mode')}</div>
            <div className="flex gap-2">
              <button
                onClick={() => handleUniversalColorChange(universalHex, 'dark')}
                className="flex-1 py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: baseMode === 'dark' ? 'var(--studio-accent)' : 'var(--studio-card)',
                  borderColor: 'var(--studio-border)',
                  color: baseMode === 'dark' ? '#ffffff' : 'var(--studio-text)',
                }}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>{t('Oscuro Estudio', 'Dark Studio')}</span>
              </button>
              <button
                onClick={() => handleUniversalColorChange(universalHex, 'light')}
                className="flex-1 py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: baseMode === 'light' ? 'var(--studio-accent)' : 'var(--studio-card)',
                  borderColor: 'var(--studio-border)',
                  color: baseMode === 'light' ? '#ffffff' : 'var(--studio-text)',
                }}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>{t('Claro Día', 'Daylight')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Fine-Grained Surface & Accent Pickers */}
        <div>
          <div className="text-xs font-bold mb-2">{t('Ajuste Fino por Zona de Interfaz', 'Fine-Tune Individual UI Layers')}</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {([
              ['bg', t('Fondo General', 'Background')],
              ['sidebar', t('Barra Lateral', 'Sidebar')],
              ['card', t('Tarjetas', 'Cards')],
              ['elevated', t('Controles', 'Elevated')],
              ['accent', t('Acento 1', 'Accent 1')],
              ['accent2', t('Acento 2', 'Accent 2')],
            ] as const).map(([field, label]) => (
              <label
                key={field}
                className="p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs cursor-pointer"
                style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}
              >
                <span className="truncate font-medium">{label}</span>
                <input
                  type="color"
                  value={String(theme[field])}
                  onChange={(e) => updateThemeField(field, e.target.value)}
                  className="w-7 h-7 rounded cursor-pointer bg-transparent shrink-0"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Curated Studio Presets */}
        <div>
          <div className="text-xs font-bold mb-2">{t('Paletas Predefinidas del Estudio', 'Curated Studio Palettes')}</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {PRESET_THEMES.map((preset) => {
              const active = theme.id === preset.id;
              return (
                <button
                  key={preset.id}
                  onClick={() => {
                    setTheme(preset);
                    setUniversalHex(preset.accent);
                    setBaseMode(preset.isLight ? 'light' : 'dark');
                  }}
                  className="p-3 rounded-xl border text-left flex items-center gap-3 hover:brightness-110 transition-all cursor-pointer"
                  style={{
                    backgroundColor: preset.card,
                    color: preset.text,
                    borderColor: active ? preset.accent : 'var(--studio-border)',
                  }}
                >
                  <div
                    className="w-8 h-8 rounded-full shrink-0 border border-white/30"
                    style={{background: `linear-gradient(135deg, ${preset.accent}, ${preset.accent2})`}}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold truncate">{preset.name}</div>
                  </div>
                  {active && <Check className="w-4 h-4 shrink-0" style={{color: preset.accent}} />}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Language + Backup + Shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Idioma */}
        <div className="rounded-2xl border p-5 space-y-3" style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}>
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Globe className="w-4 h-4 text-sky-400" />
            <span>{t('Idioma de la Interfaz', 'Interface Language')}</span>
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setLanguage('es')}
              className="py-2.5 rounded-xl border text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: language === 'es' ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                borderColor: 'var(--studio-border)',
                color: language === 'es' ? '#ffffff' : 'var(--studio-text)',
              }}
            >
              Español
            </button>
            <button
              onClick={() => setLanguage('en')}
              className="py-2.5 rounded-xl border text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: language === 'en' ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                borderColor: 'var(--studio-border)',
                color: language === 'en' ? '#ffffff' : 'var(--studio-text)',
              }}
            >
              English
            </button>
          </div>
        </div>

        {/* Respaldo y Datos Locales */}
        <div className="rounded-2xl border p-5 space-y-3" style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}>
          <h3 className="text-sm font-bold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>{t('Respaldo y Almacenamiento Local', 'Local Backup & Storage')}</span>
          </h3>
          <p className="text-xs" style={{color: 'var(--studio-text-muted)'}}>
            {library.length} {t('elementos guardados en tu dispositivo.', 'items stored on your device.')}
          </p>
          <div className="flex gap-2">
            <button onClick={handleExportBackup} className="flex-1 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer" style={{borderColor: 'var(--studio-border)'}}>
              <Download className="w-3.5 h-3.5" /> {t('Exportar', 'Export')}
            </button>
            <button onClick={() => importInputRef.current?.click()} className="flex-1 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer" style={{borderColor: 'var(--studio-border)'}}>
              <Upload className="w-3.5 h-3.5" /> {t('Importar', 'Import')}
            </button>
            <input ref={importInputRef} type="file" accept=".json" onChange={handleImportBackup} className="hidden" />
          </div>
          <button
            onClick={async () => {
              await clearAllStudioData();
              await refreshLibrary();
              notify(t('Datos reiniciados con ejemplos base', 'Data reset to sample library'));
            }}
            className="w-full py-2 rounded-xl border text-xs font-semibold text-rose-400 flex items-center justify-center gap-1.5 cursor-pointer"
            style={{borderColor: 'var(--studio-border)'}}
          >
            <Trash2 className="w-3.5 h-3.5" /> {t('Reiniciar Biblioteca', 'Reset Library')}
          </button>
        </div>

        {/* Atajos */}
        <div className="rounded-2xl border p-5 space-y-2" style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}>
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-amber-400" />
            <span>{t('Atajos de Teclado', 'Keyboard Shortcuts')}</span>
          </h3>
          <div className="space-y-1.5 text-xs">
            {[
              ['Espacio', t('Reproducir / Pausar video', 'Play / Pause video')],
              ['S', t('Dividir clip en cabezal', 'Split clip at playhead')],
              ['Ctrl + Z', t('Deshacer cambio', 'Undo change')],
            ].map(([key, desc]) => (
              <div key={key} className="flex items-center justify-between py-1 border-b" style={{borderColor: 'var(--studio-border)'}}>
                <span style={{color: 'var(--studio-text-muted)'}}>{desc}</span>
                <kbd className="px-2 py-0.5 rounded bg-black/30 font-mono-num text-[11px]">{key}</kbd>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const AboutPanel: React.FC = () => {
  const {t} = useStudio();
  return (
    <div className="max-w-3xl mx-auto rounded-3xl border p-6 sm:p-8 space-y-5 text-center" style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}>
      <div
        className="w-20 h-20 rounded-3xl mx-auto flex items-center justify-center shadow-xl"
        style={{background: 'linear-gradient(135deg, var(--studio-accent), var(--studio-accent-2))'}}
      >
        <Heart className="w-9 h-9 text-amber-200 fill-amber-200/80" />
      </div>
      <div>
        <h1 className="font-brand italic text-4xl font-bold">Alma y Lente</h1>
        <div className="text-xs tracking-[0.28em] mt-1" style={{color: 'var(--studio-text-muted)'}}>STUDIO PRO</div>
        <p className="font-brand italic text-lg mt-2" style={{color: 'var(--studio-accent-2)'}}>
          {t('La fotografía que nace del alma', 'Photography born from the soul')}
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-left">
        <div className="p-4 rounded-2xl border" style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}>
          <Crown className="w-5 h-5 text-amber-400 mb-2" />
          <div className="font-bold mb-1">{t('100% Gratis e Ilimitada', '100% Free & Unlimited')}</div>
          <p style={{color: 'var(--studio-text-muted)'}}>{t('Todas las funciones profesionales desbloqueadas sin suscripciones ni pagos.', 'All pro tools unlocked with zero subscriptions.')}</p>
        </div>
        <div className="p-4 rounded-2xl border" style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}>
          <Check className="w-5 h-5 text-emerald-400 mb-2" />
          <div className="font-bold mb-1">{t('Sin Marcas de Agua', 'Zero Watermarks')}</div>
          <p style={{color: 'var(--studio-text-muted)'}}>{t('Exporta fotografías, ilustraciones, collages y videos 4K limpios.', 'Export clean photos, drawings, collages, and 4K videos.')}</p>
        </div>
        <div className="p-4 rounded-2xl border" style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}>
          <ShieldCheck className="w-5 h-5 text-sky-400 mb-2" />
          <div className="font-bold mb-1">{t('Privacidad Total', 'Total Privacy')}</div>
          <p style={{color: 'var(--studio-text-muted)'}}>{t('Procesamiento directo en tu dispositivo para funcionar siempre con o sin conexión.', 'Processed directly on your device so everything works anytime.')}</p>
        </div>
      </div>
    </div>
  );
};
