import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Camera,
  ClipboardCopy,
  ClipboardPaste,
  Columns2,
  Download,
  Eraser,
  Eye,
  FlipHorizontal,
  FlipVertical,
  Layers,
  Palette,
  Redo2,
  RotateCw,
  Save,
  Sliders,
  Sparkles,
  SquareStack,
  Sun,
  Trash2,
  Type,
  Undo2,
  Upload,
  Wand2,
} from 'lucide-react';
import {useStudio} from '../context/StudioContext';
import {
  DEFAULT_PHOTO_ADJUSTMENTS,
  PhotoAdjustments,
  STUDIO_ASSETS,
} from '../types/studio';
import {PHOTO_PRESETS, renderPhotoAdjustments} from '../utils/photoEngine';
import {
  checkGeminiHealth,
  GeminiHealthStatus,
  PhotoAnalyzeResponse,
  PhotoEnhanceResponse,
  PhotoRetouchResponse,
  requestAutoEnhance,
  requestImageAnalysis,
  requestSmartRetouch,
} from '../utils/aiClient';

type PhotoTab =
  | 'ia'
  | 'revelado'
  | 'retoque'
  | 'frecuencias'
  | 'maquillaje'
  | 'ojos'
  | 'curvas'
  | 'hsl'
  | 'filtros'
  | 'tonos'
  | 'mascaras'
  | 'fondos'
  | 'eliminar'
  | 'restaurar'
  | 'transformar'
  | 'capas'
  | 'texto'
  | 'optica'
  | 'exportar';

type BrushTool =
  | 'none'
  | 'heal'
  | 'smooth'
  | 'whiten'
  | 'lip'
  | 'blush'
  | 'clone'
  | 'freqTone'
  | 'freqTexture';

interface TextOverlay {
  id: string;
  text: string;
  x: number;
  y: number;
  size: number;
  color: string;
  font: string;
  stroke: string;
  opacity: number;
}

interface ExtraLayer {
  id: string;
  name: string;
  dataUrl: string;
  opacity: number;
  blendMode: GlobalCompositeOperation;
  visible: boolean;
}

export const PhotoStudio: React.FC = () => {
  const {
    activePhotoItem,
    setActivePhotoItem,
    photoToolHint,
    setPhotoToolHint,
    copiedAdjustments,
    setCopiedAdjustments,
    addToLibrary,
    removeFromLibrary,
    language,
    t,
    notify,
  } = useStudio();

  const [tab, setTab] = useState<PhotoTab>('revelado');
  const [aiHealth, setAiHealth] = useState<GeminiHealthStatus | null>(null);
  const [aiChecking, setAiChecking] = useState(true);
  const [aiBusy, setAiBusy] = useState<'enhance' | 'analyze' | 'retouch' | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [enhanceStyle, setEnhanceStyle] = useState<'natural' | 'editorial' | 'vivid' | 'cinematic'>('natural');
  const [retouchIntensity, setRetouchIntensity] = useState<'subtle' | 'natural' | 'studio'>('natural');
  const [enhanceResult, setEnhanceResult] = useState<PhotoEnhanceResponse | null>(null);
  const [analysisResult, setAnalysisResult] = useState<PhotoAnalyzeResponse | null>(null);
  const [retouchResult, setRetouchResult] = useState<PhotoRetouchResponse | null>(null);
  const [adj, setAdj] = useState<PhotoAdjustments>(DEFAULT_PHOTO_ADJUSTMENTS);
  const [history, setHistory] = useState<PhotoAdjustments[]>([DEFAULT_PHOTO_ADJUSTMENTS]);
  const [histIdx, setHistIdx] = useState(0);

  const [sourceUrl, setSourceUrl] = useState<string>(
    activePhotoItem?.dataUrl || STUDIO_ASSETS.portraitSample
  );
  const [photoTitle, setPhotoTitle] = useState<string>(
    activePhotoItem?.title || t('Retrato Hora Dorada', 'Golden Hour Portrait')
  );
  const [splitCompare, setSplitCompare] = useState(false);
  const [splitPos, setSplitPos] = useState(50);
  const [activeCurveCh, setActiveCurveCh] = useState<'master' | 'red' | 'green' | 'blue'>('master');
  const [brushTool, setBrushTool] = useState<BrushTool>('none');
  const [brushSize, setBrushSize] = useState(28);
  const [textLayers, setTextLayers] = useState<TextOverlay[]>([]);
  const [extraLayers, setExtraLayers] = useState<ExtraLayer[]>([]);
  const [histogram, setHistogram] = useState<{histR: number[]; histG: number[]; histB: number[]}>({
    histR: [],
    histG: [],
    histB: [],
  });
  const [exportFormat, setExportFormat] = useState<'jpg' | 'png' | 'webp' | 'bmp'>('jpg');
  const [exportScale, setExportScale] = useState<1 | 2 | 4>(1);
  const [exportQuality, setExportQuality] = useState(95);
  const [newText, setNewText] = useState('Alma y Lente');
  const [newTextColor, setNewTextColor] = useState('#ffffff');
  const [newTextSize, setNewTextSize] = useState(44);
  const [cloneSource, setCloneSource] = useState<{x: number; y: number} | null>(null);

  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalSnapRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const layerInputRef = useRef<HTMLInputElement>(null);
  const isDrawingRef = useRef(false);

  useEffect(() => {
    let active = true;
    checkGeminiHealth().then((status) => {
      if (!active) return;
      setAiHealth(status);
      setAiChecking(false);
    });
    return () => {
      active = false;
    };
  }, []);

  // Sync deep navigation hints from Dashboard / Search
  useEffect(() => {
    if (!photoToolHint) return;
    const map: Record<string, PhotoTab> = {
      ia: 'ia',
      revelado: 'revelado',
      retoque: 'retoque',
      frecuencias: 'frecuencias',
      maquillaje: 'maquillaje',
      ojos: 'ojos',
      curvas: 'curvas',
      hsl: 'hsl',
      filtros: 'filtros',
      mascaras: 'mascaras',
      fondos: 'fondos',
      eliminar: 'eliminar',
      transformar: 'transformar',
      capas: 'capas',
      texto: 'texto',
      simetria: 'optica',
      exportar: 'exportar',
    };
    if (map[photoToolHint]) setTab(map[photoToolHint]);
    setPhotoToolHint(null);
  }, [photoToolHint, setPhotoToolHint]);

  // Load active photo from Library if chosen
  useEffect(() => {
    if (activePhotoItem) {
      setSourceUrl(activePhotoItem.dataUrl);
      setPhotoTitle(activePhotoItem.title);
      if (activePhotoItem.adjustments) {
        setAdj(activePhotoItem.adjustments);
      }
    }
  }, [activePhotoItem]);

  const updateAdj = useCallback(
    (patch: Partial<PhotoAdjustments>, recordHistory = true) => {
      setAdj((prev) => {
        const next = {...prev, ...patch};
        if (recordHistory) {
          setHistory((h) => [...h.slice(0, histIdx + 1), next].slice(-30));
          setHistIdx((idx) => Math.min(29, idx + 1));
        }
        return next;
      });
    },
    [histIdx]
  );

  const renderCanvas = useCallback(() => {
    const base = baseCanvasRef.current;
    const disp = displayCanvasRef.current;
    if (!base || !disp || base.width === 0) return;

    const hist = renderPhotoAdjustments(base, disp, adj);
    setHistogram(hist);

    const ctx = disp.getContext('2d');
    if (!ctx) return;

    // Composite extra image layers
    for (const layer of extraLayers) {
      if (!layer.visible) continue;
      const img = new Image();
      img.src = layer.dataUrl;
      if (img.complete) {
        ctx.save();
        ctx.globalAlpha = layer.opacity / 100;
        ctx.globalCompositeOperation = layer.blendMode;
        ctx.drawImage(img, 0, 0, disp.width, disp.height);
        ctx.restore();
      }
    }

    // Draw text overlays
    for (const tl of textLayers) {
      ctx.save();
      ctx.globalAlpha = tl.opacity / 100;
      ctx.font = `700 ${tl.size}px ${tl.font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (tl.stroke !== 'none') {
        ctx.lineWidth = Math.max(2, tl.size * 0.08);
        ctx.strokeStyle = tl.stroke;
        ctx.strokeText(tl.text, (tl.x / 100) * disp.width, (tl.y / 100) * disp.height);
      }
      ctx.fillStyle = tl.color;
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 10;
      ctx.fillText(tl.text, (tl.x / 100) * disp.width, (tl.y / 100) * disp.height);
      ctx.restore();
    }

    // Before/After split overlay
    if (splitCompare && originalSnapRef.current) {
      const splitX = Math.round((splitPos / 100) * disp.width);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, splitX, disp.height);
      ctx.clip();
      ctx.drawImage(originalSnapRef.current, 0, 0, disp.width, disp.height);
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(splitX - 1, 0, 2, disp.height);
    }
  }, [adj, extraLayers, splitCompare, splitPos, textLayers]);

  // Load image into offscreen base canvas
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const maxDim = 1080;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));

      const base = document.createElement('canvas');
      base.width = w;
      base.height = h;
      base.getContext('2d')?.drawImage(img, 0, 0, w, h);
      baseCanvasRef.current = base;

      const orig = document.createElement('canvas');
      orig.width = w;
      orig.height = h;
      orig.getContext('2d')?.drawImage(img, 0, 0, w, h);
      originalSnapRef.current = orig;

      renderCanvas();
    };
    img.src = sourceUrl;
  }, [sourceUrl]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  const handleUploadPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setSourceUrl(String(reader.result));
      setPhotoTitle(file.name.replace(/\.[^.]+$/, ''));
      setAdj(DEFAULT_PHOTO_ADJUSTMENTS);
      notify(t('Fotografía cargada en alta resolución', 'Photo loaded in high resolution'));
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddExtraLayer = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setExtraLayers((prev) => [
        ...prev,
        {
          id: `layer-${Date.now()}`,
          name: file.name.slice(0, 18),
          dataUrl: String(reader.result),
          opacity: 80,
          blendMode: 'screen',
          visible: true,
        },
      ]);
      notify(t('Capa añadida', 'Layer added'));
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Interactive Retouch / Heal / Makeup / Clone Brush on Canvas
  const applyBrushAt = (clientX: number, clientY: number, isClick = false) => {
    const disp = displayCanvasRef.current;
    const base = baseCanvasRef.current;
    if (!disp || !base || brushTool === 'none') return;
    const rect = disp.getBoundingClientRect();
    const x = Math.round(((clientX - rect.left) / rect.width) * base.width);
    const y = Math.round(((clientY - rect.top) / rect.height) * base.height);
    const bCtx = base.getContext('2d', {willReadFrequently: true});
    if (!bCtx) return;

    if ((brushTool === 'clone' || brushTool === 'freqTexture') && isClick && !cloneSource) {
      setCloneSource({x, y});
      notify(
        brushTool === 'freqTexture'
          ? t('Textura muestreada. Pinta sobre imperfecciones para transferir poros limpios.', 'Texture sampled. Paint over blemishes to transfer clean pores.')
          : t('Origen de clonación fijado. Pinta sobre el área a reemplazar.', 'Clone source set. Paint area to replace.')
      );
      return;
    }

    const r = brushSize;
    if (brushTool === 'freqTone' || brushTool === 'freqTexture') {
      const rx0 = Math.max(0, x - r);
      const ry0 = Math.max(0, y - r);
      const rw = Math.min(base.width - rx0, r * 2);
      const rh = Math.min(base.height - ry0, r * 2);
      if (rw <= 0 || rh <= 0) return;

      const blurCanvas = document.createElement('canvas');
      blurCanvas.width = base.width;
      blurCanvas.height = base.height;
      const blCtx = blurCanvas.getContext('2d', {willReadFrequently: true});
      if (!blCtx) return;
      blCtx.filter = `blur(${Math.max(2, adj.freqRadius)}px)`;
      blCtx.drawImage(base, 0, 0);

      const dstImg = bCtx.getImageData(rx0, ry0, rw, rh);
      const lfImg = blCtx.getImageData(rx0, ry0, rw, rh);
      const dData = dstImg.data;
      const lData = lfImg.data;

      if (brushTool === 'freqTone') {
        // Extra soft low-frequency blur for smoothing tonal blotches while preserving exact HF pores
        const extraBlur = document.createElement('canvas');
        extraBlur.width = base.width;
        extraBlur.height = base.height;
        const ebCtx = extraBlur.getContext('2d', {willReadFrequently: true});
        if (!ebCtx) return;
        ebCtx.filter = `blur(${Math.max(6, adj.freqRadius * 2)}px)`;
        ebCtx.drawImage(base, 0, 0);
        const smoothLf = ebCtx.getImageData(rx0, ry0, rw, rh).data;

        for (let py = 0; py < rh; py++) {
          for (let px = 0; px < rw; px++) {
            const dx = rx0 + px - x;
            const dy = ry0 + py - y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist > r) continue;
            const falloff = 0.65 * (1 - dist / r);
            const idx = (py * rw + px) * 4;
            for (let c = 0; c < 3; c++) {
              const hf = dData[idx + c] - lData[idx + c];
              const newLf = lData[idx + c] * (1 - falloff) + smoothLf[idx + c] * falloff;
              dData[idx + c] = Math.max(0, Math.min(255, Math.round(newLf + hf)));
            }
          }
        }
        bCtx.putImageData(dstImg, rx0, ry0);
      } else if (brushTool === 'freqTexture' && cloneSource) {
        const sx0 = Math.max(0, Math.min(base.width - rw, cloneSource.x - r));
        const sy0 = Math.max(0, Math.min(base.height - rh, cloneSource.y - r));
        const srcOrig = bCtx.getImageData(sx0, sy0, rw, rh).data;
        const srcLf = blCtx.getImageData(sx0, sy0, rw, rh).data;
        for (let py = 0; py < rh; py++) {
          for (let px = 0; px < rw; px++) {
            const dx = rx0 + px - x;
            const dy = ry0 + py - y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist > r) continue;
            const falloff = 0.85 * (1 - dist / r);
            const idx = (py * rw + px) * 4;
            for (let c = 0; c < 3; c++) {
              const srcHf = srcOrig[idx + c] - srcLf[idx + c];
              const dstHf = dData[idx + c] - lData[idx + c];
              const blendedHf = dstHf * (1 - falloff) + srcHf * falloff;
              dData[idx + c] = Math.max(0, Math.min(255, Math.round(lData[idx + c] + blendedHf)));
            }
          }
        }
        bCtx.putImageData(dstImg, rx0, ry0);
      }
      renderCanvas();
      return;
    }

    bCtx.save();
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.clip();

    if (brushTool === 'heal' || brushTool === 'smooth') {
      bCtx.filter = brushTool === 'heal' ? 'blur(8px)' : 'blur(4px)';
      bCtx.globalAlpha = brushTool === 'heal' ? 0.82 : 0.45;
      bCtx.drawImage(base, x - r * 1.3, y - r * 1.3, r * 2.6, r * 2.6, x - r * 1.3, y - r * 1.3, r * 2.6, r * 2.6);
    } else if (brushTool === 'whiten') {
      bCtx.globalCompositeOperation = 'screen';
      bCtx.fillStyle = 'rgba(245, 250, 255, 0.18)';
      bCtx.fillRect(x - r, y - r, r * 2, r * 2);
    } else if (brushTool === 'lip' || brushTool === 'blush') {
      bCtx.globalCompositeOperation = 'soft-light';
      bCtx.fillStyle = brushTool === 'lip' ? adj.lipColor : '#fb7185';
      bCtx.globalAlpha = brushTool === 'lip' ? 0.35 : 0.22;
      bCtx.fillRect(x - r, y - r, r * 2, r * 2);
    } else if (brushTool === 'clone' && cloneSource) {
      bCtx.drawImage(
        base,
        cloneSource.x - r,
        cloneSource.y - r,
        r * 2,
        r * 2,
        x - r,
        y - r,
        r * 2,
        r * 2
      );
    }
    bCtx.restore();
    renderCanvas();
  };

  const handleUndo = () => {
    if (histIdx <= 0) return;
    const prevIdx = histIdx - 1;
    setHistIdx(prevIdx);
    setAdj(history[prevIdx]);
  };

  const handleRedo = () => {
    if (histIdx >= history.length - 1) return;
    const nextIdx = histIdx + 1;
    setHistIdx(nextIdx);
    setAdj(history[nextIdx]);
  };

  const handleExport = (saveLib = false) => {
    const disp = displayCanvasRef.current;
    if (!disp) return;
    const out = document.createElement('canvas');
    out.width = disp.width * exportScale;
    out.height = disp.height * exportScale;
    const oCtx = out.getContext('2d');
    if (!oCtx) return;
    oCtx.imageSmoothingEnabled = true;
    oCtx.imageSmoothingQuality = 'high';
    oCtx.drawImage(disp, 0, 0, out.width, out.height);

    const mimeMap = {
      jpg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
      bmp: 'image/png',
    };
    const dataUrl = out.toDataURL(mimeMap[exportFormat], exportQuality / 100);

    if (saveLib) {
      addToLibrary({
        id: `photo-${Date.now()}`,
        title: photoTitle,
        kind: 'photo',
        dataUrl,
        thumbnailUrl: dataUrl,
        width: out.width,
        height: out.height,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        folder: 'Editadas',
        favorite: false,
        adjustments: adj,
      });
      notify(t('Guardado en tu Biblioteca sin marca de agua', 'Saved to Library without watermark'));
      return;
    }

    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${photoTitle.replace(/\s+/g, '-').toLowerCase()}-${exportScale}x.${exportFormat}`;
    a.click();
    notify(t(`Exportado en ${exportFormat.toUpperCase()} (${out.width}×${out.height}px)`, `Exported ${exportFormat.toUpperCase()}`));
  };

  const handleGeminiAutoEnhance = async () => {
    if (!baseCanvasRef.current || !aiHealth?.available || aiBusy) return;
    setAiBusy('enhance');
    setAiError(null);
    try {
      const res = await requestAutoEnhance(baseCanvasRef.current, language, enhanceStyle);
      updateAdj(res.adjustments, true);
      setEnhanceResult(res);
      notify(t('Mejora automática aplicada con Gemini', 'Gemini auto enhancement applied'));
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('No se pudo conectar con Gemini', 'Could not reach Gemini');
      setAiError(msg);
      notify(msg);
    } finally {
      setAiBusy(null);
    }
  };

  const handleGeminiAnalyze = async () => {
    if (!baseCanvasRef.current || !aiHealth?.available || aiBusy) return;
    setAiBusy('analyze');
    setAiError(null);
    try {
      const res = await requestImageAnalysis(baseCanvasRef.current, language);
      setAnalysisResult(res);
      notify(t('Análisis de imagen completado', 'Image analysis completed'));
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('No se pudo analizar la imagen', 'Could not analyze image');
      setAiError(msg);
      notify(msg);
    } finally {
      setAiBusy(null);
    }
  };

  const handleGeminiRetouch = async () => {
    if (!baseCanvasRef.current || !aiHealth?.available || aiBusy) return;
    setAiBusy('retouch');
    setAiError(null);
    try {
      const res = await requestSmartRetouch(baseCanvasRef.current, language, retouchIntensity);
      updateAdj(res.retouchAdjustments, true);
      setRetouchResult(res);
      notify(
        res.portraitDetected
          ? t('Retoque inteligente de retrato aplicado', 'Smart portrait retouch applied')
          : t('Optimización inteligente aplicada', 'Smart image polish applied')
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('No se pudo ejecutar el retoque inteligente', 'Could not run smart retouch');
      setAiError(msg);
      notify(msg);
    } finally {
      setAiBusy(null);
    }
  };

  const moduleTabs: Array<{id: PhotoTab; label: string; icon: React.ComponentType<{className?: string}>}> = [
    {id: 'revelado', label: t('Revelado', 'Develop'), icon: Sliders},
    {id: 'ia', label: t('IA Gemini', 'Gemini AI'), icon: Wand2},
    {id: 'retoque', label: t('Piel IA', 'Skin AI'), icon: Sparkles},
    {id: 'frecuencias', label: t('Frecuencias', 'Freq. Sep.'), icon: Layers},
    {id: 'maquillaje', label: t('Maquillaje', 'Makeup'), icon: Palette},
    {id: 'ojos', label: t('Ojos/Sonrisa', 'Eyes/Smile'), icon: Eye},
    {id: 'curvas', label: t('Curvas RGB', 'RGB Curves'), icon: Sun},
    {id: 'hsl', label: t('HSL 8x', 'HSL 8x'), icon: Wand2},
    {id: 'filtros', label: t('Filtros LUT', 'LUT Filters'), icon: Camera},
    {id: 'tonos', label: t('B&N / Tono', 'B&W / Split'), icon: Layers},
    {id: 'mascaras', label: t('Máscaras', 'Masks'), icon: SquareStack},
    {id: 'fondos', label: t('Fondos IA', 'AI Bg'), icon: Layers},
    {id: 'eliminar', label: t('Pincel/Clonar', 'Heal/Clone'), icon: Eraser},
    {id: 'restaurar', label: t('HDR / 4x', 'HDR / 4x'), icon: Sparkles},
    {id: 'transformar', label: t('Transformar', 'Transform'), icon: RotateCw},
    {id: 'capas', label: t('Capas', 'Layers'), icon: Layers},
    {id: 'texto', label: t('Texto', 'Text'), icon: Type},
    {id: 'optica', label: t('Óptica/Sim', 'Optics/Sym'), icon: FlipHorizontal},
    {id: 'exportar', label: t('Exportar', 'Export'), icon: Download},
  ];

  const SliderRow = ({
    label,
    value,
    min = -100,
    max = 100,
    onChange,
  }: {
    label: string;
    value: number;
    min?: number;
    max?: number;
    onChange: (v: number) => void;
  }) => (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span style={{color: 'var(--studio-text-muted)'}}>{label}</span>
        <span className="font-mono-num font-semibold">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full studio-slider"
      />
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div
        className="rounded-2xl border p-3 flex flex-wrap items-center justify-between gap-2"
        style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}
      >
        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="text"
            value={photoTitle}
            onChange={(e) => setPhotoTitle(e.target.value)}
            className="px-3 py-1.5 rounded-xl border bg-transparent text-sm font-semibold w-44 sm:w-56 outline-none"
            style={{borderColor: 'var(--studio-border)'}}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[38px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 hover:bg-white/10 cursor-pointer"
            style={{borderColor: 'var(--studio-border)'}}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{t('Abrir Foto', 'Open Photo')}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleUploadPhoto}
            className="hidden"
          />
          <button
            onClick={handleUndo}
            disabled={histIdx <= 0}
            className="min-h-[38px] min-w-[38px] rounded-xl border flex items-center justify-center disabled:opacity-40 hover:bg-white/10 cursor-pointer"
            style={{borderColor: 'var(--studio-border)'}}
            title={t('Deshacer', 'Undo')}
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleRedo}
            disabled={histIdx >= history.length - 1}
            className="min-h-[38px] min-w-[38px] rounded-xl border flex items-center justify-center disabled:opacity-40 hover:bg-white/10 cursor-pointer"
            style={{borderColor: 'var(--studio-border)'}}
            title={t('Rehacer', 'Redo')}
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setSplitCompare((s) => !s)}
            className="min-h-[38px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            style={{
              borderColor: splitCompare ? 'var(--studio-accent)' : 'var(--studio-border)',
              backgroundColor: splitCompare ? 'var(--studio-elevated)' : 'transparent',
            }}
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>{t('Antes/Después', 'Before/After')}</span>
          </button>
          <button
            onClick={() => {
              setCopiedAdjustments(adj);
              notify(t('Ajustes copiados para pegar en otras fotos', 'Adjustments copied'));
            }}
            className="min-h-[38px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 hover:bg-white/10 cursor-pointer"
            style={{borderColor: 'var(--studio-border)'}}
          >
            <ClipboardCopy className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('Copiar', 'Copy')}</span>
          </button>
          {copiedAdjustments && (
            <button
              onClick={() => {
                updateAdj(copiedAdjustments);
                notify(t('Ajustes pegados', 'Adjustments pasted'));
              }}
              className="min-h-[38px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 hover:bg-white/10 cursor-pointer"
              style={{borderColor: 'var(--studio-accent)'}}
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>{t('Pegar', 'Paste')}</span>
            </button>
          )}
          <button
            onClick={async () => {
              if (activePhotoItem) {
                await removeFromLibrary(activePhotoItem.id);
                setActivePhotoItem(null);
              }
              setAdj(DEFAULT_PHOTO_ADJUSTMENTS);
              setTextLayers([]);
              setExtraLayers([]);
              setSourceUrl(STUDIO_ASSETS.natureSample);
              setPhotoTitle(t('Nueva Fotografía', 'New Photo'));
              notify(t('Fotografía eliminada', 'Photo deleted'));
            }}
            className="min-h-[38px] px-3 rounded-xl border text-xs font-medium text-rose-400 hover:bg-rose-500/15 flex items-center gap-1.5 cursor-pointer"
            style={{borderColor: 'var(--studio-border)'}}
            title={t('Eliminar foto actual', 'Delete current photo')}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('Eliminar', 'Delete')}</span>
          </button>
          <button
            onClick={() => handleExport(true)}
            className="min-h-[38px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 hover:bg-white/10 cursor-pointer"
            style={{borderColor: 'var(--studio-border)'}}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{t('Guardar', 'Save')}</span>
          </button>
          <button
            onClick={() => handleExport(false)}
            className="min-h-[38px] px-4 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
            style={{background: 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))'}}
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('Exportar', 'Export')}</span>
          </button>
        </div>
      </div>

      {/* Main Workspace Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Canvas Preview Area */}
        <div className="lg:col-span-8 flex flex-col gap-3">
          <div
            className="relative rounded-2xl border p-3 flex flex-col items-center justify-center min-h-[360px] sm:min-h-[480px] overflow-hidden"
            style={{
              backgroundColor: 'var(--studio-sidebar)',
              borderColor: 'var(--studio-border)',
            }}
          >
            <canvas
              ref={displayCanvasRef}
              onPointerDown={(e) => {
                isDrawingRef.current = true;
                applyBrushAt(e.clientX, e.clientY, true);
              }}
              onPointerMove={(e) => {
                if (isDrawingRef.current) applyBrushAt(e.clientX, e.clientY, false);
              }}
              onPointerUp={() => {
                isDrawingRef.current = false;
              }}
              onPointerLeave={() => {
                isDrawingRef.current = false;
              }}
              className={`max-w-full max-h-[520px] object-contain rounded-xl shadow-2xl ${
                brushTool !== 'none' ? 'cursor-crosshair' : ''
              }`}
              style={{touchAction: brushTool !== 'none' ? 'none' : 'auto'}}
            />

            {splitCompare && (
              <div className="mt-3 w-full max-w-sm flex items-center gap-3 text-xs">
                <span>{t('Original', 'Before')}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={splitPos}
                  onChange={(e) => setSplitPos(Number(e.target.value))}
                  className="flex-1 studio-slider"
                />
                <span>{t('Editada', 'After')}</span>
              </div>
            )}
          </div>

          {/* Module Selector Strip (20 Modules) */}
          <div
            className="rounded-2xl border p-2 flex items-center gap-1.5 overflow-x-auto"
            style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}
          >
            {moduleTabs.map((mt) => {
              const Icon = mt.icon;
              const active = tab === mt.id;
              return (
                <button
                  key={mt.id}
                  onClick={() => {
                    setTab(mt.id);
                    if (
                      mt.id !== 'eliminar' &&
                      mt.id !== 'retoque' &&
                      mt.id !== 'frecuencias' &&
                      mt.id !== 'maquillaje' &&
                      mt.id !== 'ojos'
                    ) {
                      setBrushTool('none');
                    }
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-all cursor-pointer"
                  style={{
                    background: active
                      ? 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))'
                      : 'var(--studio-elevated)',
                    color: active ? '#ffffff' : 'var(--studio-text)',
                  }}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{mt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Controls Inspector + Live RGB Histogram */}
        <div
          className="lg:col-span-4 rounded-2xl border p-4 flex flex-col gap-4 max-h-[680px] overflow-y-auto"
          style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}
        >
          {/* Live RGB Histogram */}
          <div
            className="rounded-xl p-2.5 border"
            style={{backgroundColor: 'var(--studio-sidebar)', borderColor: 'var(--studio-border)'}}
          >
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span style={{color: 'var(--studio-text-muted)'}}>Histograma RGB en Vivo</span>
              <button
                onClick={() => {
                  setAdj(DEFAULT_PHOTO_ADJUSTMENTS);
                  setBrushTool('none');
                  notify(t('Ajustes restablecidos', 'Adjustments reset'));
                }}
                className="text-[11px] underline hover:opacity-80 cursor-pointer"
                style={{color: 'var(--studio-accent-2)'}}
              >
                {t('Restablecer', 'Reset')}
              </button>
            </div>
            <svg viewBox="0 0 256 56" className="w-full h-14 overflow-visible">
              {(['histR', 'histG', 'histB'] as const).map((ch, ci) => {
                const arr = histogram[ch];
                if (!arr || arr.length === 0) return null;
                const maxVal = Math.max(1, ...arr);
                const pts = arr
                  .map((v, i) => `${i * 4},${56 - (v / maxVal) * 52}`)
                  .join(' ');
                const colors = ['#f43f5e', '#10b981', '#38bdf8'];
                return (
                  <polyline
                    key={ch}
                    fill="none"
                    stroke={colors[ci]}
                    strokeWidth="1.5"
                    strokeOpacity="0.85"
                    points={pts}
                  />
                );
              })}
            </svg>
          </div>

          {/* Active Module Panel */}
          {tab === 'ia' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">{t('Estudio IA en Servidor (Gemini)', 'Server-Side Gemini AI Studio')}</h3>
                {aiHealth?.available && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                    {aiHealth.model}
                  </span>
                )}
              </div>

              {aiChecking ? (
                <p className="text-xs" style={{color: 'var(--studio-text-muted)'}}>
                  {t('Verificando disponibilidad del servicio de IA en el servidor...', 'Checking server AI availability...')}
                </p>
              ) : !aiHealth?.available ? (
                <div className="p-3 rounded-xl border text-xs space-y-1.5" style={{borderColor: 'var(--studio-border)', backgroundColor: 'var(--studio-elevated)'}}>
                  <div className="font-semibold">
                    {t('Servicio Gemini no disponible en este servidor', 'Gemini service is currently unavailable on this server')}
                  </div>
                  <p style={{color: 'var(--studio-text-muted)'}}>
                    {t(
                      'Todas las herramientas manuales y motores locales de revelado, piel, separación de frecuencias y exportación siguen operando al 100%.',
                      'All local manual develop, skin, frequency separation, and export tools remain 100% active.'
                    )}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {aiError && (
                    <div className="p-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-200">
                      {aiError}
                    </div>
                  )}

                  {/* 1. Auto Enhance */}
                  <div className="p-3 rounded-xl border space-y-2" style={{borderColor: 'var(--studio-border)', backgroundColor: 'var(--studio-elevated)'}}>
                    <div className="text-xs font-bold">{t('Mejora Automática de Fotografía', 'Automatic Photo Enhancement')}</div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {([
                        ['natural', t('Natural', 'Natural')],
                        ['editorial', t('Editorial', 'Editorial')],
                        ['vivid', t('Vibrante', 'Vivid')],
                        ['cinematic', t('Cine', 'Cinema')],
                      ] as const).map(([id, lbl]) => (
                        <button
                          key={id}
                          onClick={() => setEnhanceStyle(id)}
                          className="py-1.5 px-1.5 rounded-lg border text-[11px] font-medium cursor-pointer"
                          style={{
                            backgroundColor: enhanceStyle === id ? 'var(--studio-accent)' : 'transparent',
                            borderColor: 'var(--studio-border)',
                          }}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={handleGeminiAutoEnhance}
                      disabled={aiBusy !== null}
                      className="w-full py-2 px-3 rounded-xl text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                      style={{background: 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))'}}
                    >
                      {aiBusy === 'enhance'
                        ? t('Optimizando luz y color...', 'Optimizing light and color...')
                        : t('Aplicar Mejora Automática', 'Apply Auto Enhance')}
                    </button>
                    {enhanceResult?.summary && (
                      <p className="text-[11px]" style={{color: 'var(--studio-text-muted)'}}>
                        {enhanceResult.summary}
                      </p>
                    )}
                  </div>

                  {/* 2. Image Analysis */}
                  <div className="p-3 rounded-xl border space-y-2" style={{borderColor: 'var(--studio-border)', backgroundColor: 'var(--studio-elevated)'}}>
                    <div className="text-xs font-bold">{t('Análisis Técnico de Imagen', 'Technical Image Analysis')}</div>
                    <button
                      onClick={handleGeminiAnalyze}
                      disabled={aiBusy !== null}
                      className="w-full py-2 px-3 rounded-xl border text-xs font-semibold disabled:opacity-50 cursor-pointer hover:bg-white/10"
                      style={{borderColor: 'var(--studio-border)'}}
                    >
                      {aiBusy === 'analyze'
                        ? t('Analizando fotografía...', 'Analyzing photograph...')
                        : t('Analizar Imagen con Gemini', 'Analyze Image with Gemini')}
                    </button>
                    {analysisResult && (
                      <div className="space-y-1.5 text-[11px] pt-1">
                        <div className="font-semibold text-sky-300">{analysisResult.sceneType}</div>
                        <div className="flex gap-3 font-mono-num">
                          <span>{t('Exposición', 'Exposure')}: {analysisResult.exposureScore}/10</span>
                          <span>{t('Nitidez', 'Sharpness')}: {analysisResult.sharpnessScore}/10</span>
                        </div>
                        <p style={{color: 'var(--studio-text-muted)'}}>{analysisResult.lighting}</p>
                        <p style={{color: 'var(--studio-text-muted)'}}>{analysisResult.colorBalance}</p>
                        {analysisResult.recommendations.length > 0 && (
                          <ul className="list-disc pl-4 space-y-0.5" style={{color: 'var(--studio-text-muted)'}}>
                            {analysisResult.recommendations.map((rec, idx) => (
                              <li key={idx}>{rec}</li>
                            ))}
                          </ul>
                        )}
                        <button
                          onClick={() => {
                            updateAdj(analysisResult.suggestedAdjustments, true);
                            notify(t('Ajustes sugeridos aplicados', 'Suggested adjustments applied'));
                          }}
                          className="w-full mt-1 py-1.5 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer hover:bg-white/10"
                          style={{borderColor: 'var(--studio-accent)'}}
                        >
                          {t('Aplicar Ajustes Sugeridos', 'Apply Suggested Adjustments')}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* 3. Smart Retouch */}
                  <div className="p-3 rounded-xl border space-y-2" style={{borderColor: 'var(--studio-border)', backgroundColor: 'var(--studio-elevated)'}}>
                    <div className="text-xs font-bold">{t('Retoque Inteligente y Textura', 'Smart Retouch & Texture')}</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([
                        ['subtle', t('Sutil', 'Subtle')],
                        ['natural', t('Natural', 'Natural')],
                        ['studio', t('Estudio', 'Studio')],
                      ] as const).map(([id, lbl]) => (
                        <button
                          key={id}
                          onClick={() => setRetouchIntensity(id)}
                          className="py-1.5 px-2 rounded-lg border text-[11px] font-medium cursor-pointer"
                          style={{
                            backgroundColor: retouchIntensity === id ? 'var(--studio-accent)' : 'transparent',
                            borderColor: 'var(--studio-border)',
                          }}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={handleGeminiRetouch}
                      disabled={aiBusy !== null}
                      className="w-full py-2 px-3 rounded-xl border text-xs font-semibold disabled:opacity-50 cursor-pointer hover:bg-white/10"
                      style={{borderColor: 'var(--studio-accent-2)'}}
                    >
                      {aiBusy === 'retouch'
                        ? t('Evaluando rostro y textura...', 'Evaluating skin and texture...')
                        : t('Ejecutar Retoque Inteligente', 'Run Smart Retouch')}
                    </button>
                    {retouchResult && (
                      <div className="space-y-1 text-[11px]">
                        <div className="font-semibold">
                          {retouchResult.portraitDetected
                            ? t('Retrato detectado · Separación de frecuencias calibrada', 'Portrait detected · Frequency separation calibrated')
                            : t('Sin rostro principal · Limpieza tonal y ruido aplicada', 'No primary face · Tonal & noise polish applied')}
                        </div>
                        <p style={{color: 'var(--studio-text-muted)'}}>{retouchResult.assessment}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'revelado' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">{t('Revelado Profesional', 'Pro Develop')}</h3>
                {aiHealth?.available && (
                  <button
                    onClick={handleGeminiAutoEnhance}
                    disabled={aiBusy !== null}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white disabled:opacity-50 cursor-pointer"
                    style={{background: 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))'}}
                  >
                    {aiBusy === 'enhance' ? t('Procesando...', 'Working...') : t('Auto Gemini', 'Gemini Auto')}
                  </button>
                )}
              </div>
              <SliderRow label={t('Exposición', 'Exposure')} value={adj.exposure} onChange={(v) => updateAdj({exposure: v})} />
              <SliderRow label={t('Brillo', 'Brightness')} value={adj.brightness} onChange={(v) => updateAdj({brightness: v})} />
              <SliderRow label={t('Contraste', 'Contrast')} value={adj.contrast} onChange={(v) => updateAdj({contrast: v})} />
              <SliderRow label={t('Altas Luces', 'Highlights')} value={adj.highlights} onChange={(v) => updateAdj({highlights: v})} />
              <SliderRow label={t('Sombras', 'Shadows')} value={adj.shadows} onChange={(v) => updateAdj({shadows: v})} />
              <SliderRow label={t('Blancos', 'Whites')} value={adj.whites} onChange={(v) => updateAdj({whites: v})} />
              <SliderRow label={t('Negros', 'Blacks')} value={adj.blacks} onChange={(v) => updateAdj({blacks: v})} />
              <SliderRow label={t('Temperatura', 'Temperature')} value={adj.temperature} onChange={(v) => updateAdj({temperature: v})} />
              <SliderRow label={t('Matiz', 'Tint')} value={adj.tint} onChange={(v) => updateAdj({tint: v})} />
              <SliderRow label={t('Intensidad', 'Vibrance')} value={adj.vibrance} onChange={(v) => updateAdj({vibrance: v})} />
              <SliderRow label={t('Saturación', 'Saturation')} value={adj.saturation} onChange={(v) => updateAdj({saturation: v})} />
              <SliderRow label={t('Claridad', 'Clarity')} min={0} max={100} value={adj.clarity} onChange={(v) => updateAdj({clarity: v})} />
              <SliderRow label={t('Borrar Neblina', 'Dehaze')} min={0} max={100} value={adj.dehaze} onChange={(v) => updateAdj({dehaze: v})} />
              <SliderRow label={t('Desvanecimiento', 'Fade')} min={0} max={100} value={adj.fade} onChange={(v) => updateAdj({fade: v})} />
              <SliderRow label={t('Viñeta', 'Vignette')} min={0} max={100} value={adj.vignette} onChange={(v) => updateAdj({vignette: v})} />
              <SliderRow label={t('Grano Fílmico', 'Film Grain')} min={0} max={100} value={adj.grain} onChange={(v) => updateAdj({grain: v})} />
            </div>
          )}

          {tab === 'retoque' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">{t('Retoque Facial Natural', 'Natural Face Retouch')}</h3>
                {aiHealth?.available && (
                  <button
                    onClick={handleGeminiRetouch}
                    disabled={aiBusy !== null}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white disabled:opacity-50 cursor-pointer"
                    style={{backgroundColor: 'var(--studio-accent)'}}
                  >
                    {aiBusy === 'retouch' ? t('Calibrando...', 'Tuning...') : t('Retoque Gemini', 'Gemini Retouch')}
                  </button>
                )}
              </div>
              <SliderRow label={t('Suavizado de Piel', 'Skin Smoothing')} min={0} max={100} value={adj.skinSmooth} onChange={(v) => updateAdj({skinSmooth: v})} />
              <SliderRow label={t('Luminosidad Facial', 'Face Glow')} min={0} max={100} value={adj.skinGlow} onChange={(v) => updateAdj({skinGlow: v})} />
              <div className="pt-2 border-t space-y-2" style={{borderColor: 'var(--studio-border)'}}>
                <div className="text-xs font-semibold">{t('Pinceles Interactivos sobre la Foto', 'Interactive Retouch Brushes')}</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setBrushTool(brushTool === 'smooth' ? 'none' : 'smooth')}
                    className="py-2 px-3 rounded-xl border text-xs font-medium cursor-pointer"
                    style={{
                      backgroundColor: brushTool === 'smooth' ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                      borderColor: 'var(--studio-border)',
                    }}
                  >
                    {t('Pincel Piel Suave', 'Soft Skin Brush')}
                  </button>
                  <button
                    onClick={() => setBrushTool(brushTool === 'heal' ? 'none' : 'heal')}
                    className="py-2 px-3 rounded-xl border text-xs font-medium cursor-pointer"
                    style={{
                      backgroundColor: brushTool === 'heal' ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                      borderColor: 'var(--studio-border)',
                    }}
                  >
                    {t('Quitar Ojeras/Manchas', 'Spot & Under-Eye')}
                  </button>
                </div>
                <SliderRow label={t('Tamaño del Pincel', 'Brush Size')} min={6} max={80} value={brushSize} onChange={setBrushSize} />
              </div>
            </div>
          )}

          {tab === 'frecuencias' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">{t('Separación de Frecuencias', 'Frequency Separation')}</h3>
                <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={adj.freqSepEnabled}
                    onChange={(e) => updateAdj({freqSepEnabled: e.target.checked})}
                  />
                  <span>{adj.freqSepEnabled ? t('Activa', 'On') : t('Activar', 'Enable')}</span>
                </label>
              </div>
              <p className="text-[11px]" style={{color: 'var(--studio-text-muted)'}}>
                {t(
                  'Divide la foto en Baja Frecuencia (color y luz) y Alta Frecuencia (poros y textura) para retocar sin perder detalle natural.',
                  'Splits the photo into Low Frequency (tone/color) and High Frequency (pores/texture) for pro skin retouching.'
                )}
              </p>

              <div className="grid grid-cols-3 gap-1.5">
                {([
                  ['composite', t('Resultado', 'Combined')],
                  ['low', t('Baja (Color)', 'Low (Tone)')],
                  ['high', t('Alta (Textura)', 'High (Texture)')],
                ] as const).map(([mode, lbl]) => (
                  <button
                    key={mode}
                    onClick={() => updateAdj({freqSepEnabled: true, freqViewMode: mode})}
                    className="py-2 px-2 rounded-xl border text-[11px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: adj.freqViewMode === mode && adj.freqSepEnabled ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                      borderColor: 'var(--studio-border)',
                    }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <SliderRow
                label={t('Radio de Separación (px)', 'Separation Radius (px)')}
                min={2}
                max={28}
                value={adj.freqRadius}
                onChange={(v) => updateAdj({freqSepEnabled: true, freqRadius: v})}
              />
              <SliderRow
                label={t('Suavizado Baja Frecuencia (Color)', 'Low Freq Tone Smoothing')}
                min={0}
                max={100}
                value={adj.freqLowSmooth}
                onChange={(v) => updateAdj({freqSepEnabled: true, freqLowSmooth: v})}
              />
              <SliderRow
                label={t('Detalle Alta Frecuencia (Poros %)', 'High Freq Texture Detail %')}
                min={0}
                max={200}
                value={adj.freqHighDetail}
                onChange={(v) => updateAdj({freqSepEnabled: true, freqHighDetail: v})}
              />

              <div className="pt-2 border-t space-y-2" style={{borderColor: 'var(--studio-border)'}}>
                <div className="text-xs font-semibold">
                  {t('Pinceles de Separación de Frecuencias', 'Frequency Separation Brushes')}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setBrushTool(brushTool === 'freqTone' ? 'none' : 'freqTone')}
                    className="py-2 px-2.5 rounded-xl border text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: brushTool === 'freqTone' ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                      borderColor: 'var(--studio-border)',
                    }}
                  >
                    {t('Pincel Tono (Baja)', 'Tone Brush (Low)')}
                  </button>
                  <button
                    onClick={() => {
                      setCloneSource(null);
                      setBrushTool(brushTool === 'freqTexture' ? 'none' : 'freqTexture');
                    }}
                    className="py-2 px-2.5 rounded-xl border text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: brushTool === 'freqTexture' ? 'var(--studio-accent-2)' : 'var(--studio-elevated)',
                      borderColor: 'var(--studio-border)',
                    }}
                  >
                    {t('Pincel Textura (Alta)', 'Texture Stamp (High)')}
                  </button>
                </div>
                <SliderRow label={t('Tamaño del Pincel', 'Brush Size')} min={6} max={80} value={brushSize} onChange={setBrushSize} />
                {brushTool === 'freqTone' && (
                  <p className="text-[11px]" style={{color: 'var(--studio-accent-3)'}}>
                    {t('Pinta sobre sombras o manchas de color: unifica el tono conservando intactos los poros.', 'Paint over blotches: smooths tone while keeping pores intact.')}
                  </p>
                )}
                {brushTool === 'freqTexture' && (
                  <p className="text-[11px]" style={{color: 'var(--studio-accent-2)'}}>
                    {cloneSource
                      ? t(`Textura muestreada en (${cloneSource.x}, ${cloneSource.y}). Pinta para transferir textura limpia sin cambiar el color.`, `Texture sampled at (${cloneSource.x}, ${cloneSource.y}). Paint to clone texture only.`)
                      : t('1) Toca una zona de piel limpia para muestrear textura. 2) Pinta sobre imperfecciones.', '1) Tap clean skin to sample texture. 2) Paint over blemishes.')}
                  </p>
                )}
              </div>
            </div>
          )}

          {tab === 'maquillaje' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold">{t('Maquillaje Digital', 'Digital Makeup')}</h3>
              <div className="flex items-center justify-between text-xs">
                <span>{t('Tono de Labios', 'Lip Color')}</span>
                <input
                  type="color"
                  value={adj.lipColor}
                  onChange={(e) => updateAdj({lipColor: e.target.value})}
                  className="w-10 h-7 rounded cursor-pointer bg-transparent"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setBrushTool(brushTool === 'lip' ? 'none' : 'lip')}
                  className="py-2.5 px-3 rounded-xl border text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: brushTool === 'lip' ? 'var(--studio-accent-2)' : 'var(--studio-elevated)',
                    borderColor: 'var(--studio-border)',
                  }}
                >
                  {t('Pintar Labios', 'Lipstick Brush')}
                </button>
                <button
                  onClick={() => setBrushTool(brushTool === 'blush' ? 'none' : 'blush')}
                  className="py-2.5 px-3 rounded-xl border text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: brushTool === 'blush' ? 'var(--studio-accent-2)' : 'var(--studio-elevated)',
                    borderColor: 'var(--studio-border)',
                  }}
                >
                  {t('Rubor Mejillas', 'Cheek Blush')}
                </button>
              </div>
              <SliderRow label={t('Tamaño de Pincel', 'Brush Size')} min={6} max={80} value={brushSize} onChange={setBrushSize} />
            </div>
          )}

          {tab === 'ojos' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold">{t('Mejora de Ojos y Sonrisa', 'Eyes & Smile Enhancement')}</h3>
              <p className="text-xs" style={{color: 'var(--studio-text-muted)'}}>
                {t('Activa el pincel aclarador y desliza sobre el iris o los dientes en la foto.', 'Activate the whitening brush and paint over eyes or teeth.')}
              </p>
              <button
                onClick={() => setBrushTool(brushTool === 'whiten' ? 'none' : 'whiten')}
                className="w-full py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{
                  background: brushTool === 'whiten' ? 'var(--studio-accent-2)' : 'var(--studio-accent)',
                }}
              >
                {brushTool === 'whiten'
                  ? t('Pincel Activo (Pintar en Foto)', 'Brush Active (Paint on Photo)')
                  : t('Activar Pincel Ojos y Dientes', 'Activate Eyes & Teeth Brush')}
              </button>
              <SliderRow label={t('Tamaño del Pincel', 'Brush Size')} min={6} max={60} value={brushSize} onChange={setBrushSize} />
              <SliderRow label={t('Nitidez de Detalle', 'Detail Crispness')} min={0} max={100} value={adj.sharpness} onChange={(v) => updateAdj({sharpness: v})} />
            </div>
          )}

          {tab === 'curvas' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold">{t('Curvas RGB Profesionales', 'Pro RGB Curves')}</h3>
              <div className="grid grid-cols-4 gap-1.5">
                {(['master', 'red', 'green', 'blue'] as const).map((ch) => (
                  <button
                    key={ch}
                    onClick={() => setActiveCurveCh(ch)}
                    className="py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer"
                    style={{
                      backgroundColor: activeCurveCh === ch ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                    }}
                  >
                    {ch === 'master' ? 'RGB' : ch}
                  </button>
                ))}
              </div>
              <div className="p-3 rounded-xl border" style={{backgroundColor: 'var(--studio-sidebar)', borderColor: 'var(--studio-border)'}}>
                <svg viewBox="0 0 255 255" className="w-full aspect-square border border-white/10 rounded-lg">
                  <line x1="0" y1="255" x2="255" y2="0" stroke="rgba(255,255,255,0.2)" strokeDasharray="4" />
                  <polyline
                    fill="none"
                    stroke={
                      activeCurveCh === 'red'
                        ? '#f43f5e'
                        : activeCurveCh === 'green'
                          ? '#10b981'
                          : activeCurveCh === 'blue'
                            ? '#38bdf8'
                            : '#f8fafc'
                    }
                    strokeWidth="3"
                    points={adj.curves[activeCurveCh].map(([x, y]) => `${x},${255 - y}`).join(' ')}
                  />
                </svg>
                <div className="grid grid-cols-3 gap-2 mt-3">
                  <button
                    onClick={() =>
                      updateAdj({
                        curves: {
                          ...adj.curves,
                          [activeCurveCh]: [[0, 0], [64, 48], [128, 128], [192, 210], [255, 255]],
                        },
                      })
                    }
                    className="py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer"
                    style={{borderColor: 'var(--studio-border)'}}
                  >
                    Curva S
                  </button>
                  <button
                    onClick={() =>
                      updateAdj({
                        curves: {
                          ...adj.curves,
                          [activeCurveCh]: [[0, 22], [128, 134], [255, 240]],
                        },
                      })
                    }
                    className="py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer"
                    style={{borderColor: 'var(--studio-border)'}}
                  >
                    Mate Cine
                  </button>
                  <button
                    onClick={() =>
                      updateAdj({
                        curves: {
                          ...adj.curves,
                          [activeCurveCh]: [[0, 0], [128, 128], [255, 255]],
                        },
                      })
                    }
                    className="py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer"
                    style={{borderColor: 'var(--studio-border)'}}
                  >
                    Lineal
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'hsl' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold">{t('Mezclador HSL (8 Canales)', 'HSL Color Mixer')}</h3>
              {(['red', 'orange', 'yellow', 'green', 'aqua', 'blue', 'purple', 'magenta'] as const).map((band) => (
                <div key={band} className="p-2.5 rounded-xl border space-y-1.5" style={{borderColor: 'var(--studio-border)', backgroundColor: 'var(--studio-elevated)'}}>
                  <div className="text-xs font-bold capitalize">{band}</div>
                  <SliderRow
                    label="Hue"
                    min={-60}
                    max={60}
                    value={adj.hueShift[band] || 0}
                    onChange={(v) => updateAdj({hueShift: {...adj.hueShift, [band]: v}})}
                  />
                  <SliderRow
                    label="Sat"
                    min={-100}
                    max={100}
                    value={adj.satShift[band] || 0}
                    onChange={(v) => updateAdj({satShift: {...adj.satShift, [band]: v}})}
                  />
                  <SliderRow
                    label="Lum"
                    min={-100}
                    max={100}
                    value={adj.lumShift[band] || 0}
                    onChange={(v) => updateAdj({lumShift: {...adj.lumShift, [band]: v}})}
                  />
                </div>
              ))}
            </div>
          )}

          {tab === 'filtros' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold">{t('Filtros y LUTs Cinematográficos', 'Cinematic Filters & LUTs')}</h3>
              <div className="grid grid-cols-2 gap-2">
                {PHOTO_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => updateAdj({...DEFAULT_PHOTO_ADJUSTMENTS, ...p.patch, presetId: p.id})}
                    className="p-2.5 rounded-xl border text-left text-xs font-semibold hover:brightness-110 cursor-pointer"
                    style={{
                      backgroundColor: adj.presetId === p.id ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                      borderColor: 'var(--studio-border)',
                    }}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'tonos' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold">{t('Blanco y Negro / Tono Dividido', 'B&W / Split Toning')}</h3>
              <label className="flex items-center justify-between text-xs p-2.5 rounded-xl border cursor-pointer" style={{borderColor: 'var(--studio-border)'}}>
                <span>{t('Activar Blanco y Negro Pro', 'Enable Pro B&W')}</span>
                <input
                  type="checkbox"
                  checked={adj.bwEnabled}
                  onChange={(e) => updateAdj({bwEnabled: e.target.checked})}
                />
              </label>
              {adj.bwEnabled && (
                <>
                  <SliderRow label="Canal Rojo" min={0} max={100} value={adj.bwRed} onChange={(v) => updateAdj({bwRed: v})} />
                  <SliderRow label="Canal Verde" min={0} max={100} value={adj.bwGreen} onChange={(v) => updateAdj({bwGreen: v})} />
                  <SliderRow label="Canal Azul" min={0} max={100} value={adj.bwBlue} onChange={(v) => updateAdj({bwBlue: v})} />
                </>
              )}
              <SliderRow label="Tono Luces (Hue)" min={0} max={360} value={adj.splitHighlightHue} onChange={(v) => updateAdj({splitHighlightHue: v})} />
              <SliderRow label="Saturación Luces" min={0} max={100} value={adj.splitHighlightSat} onChange={(v) => updateAdj({splitHighlightSat: v})} />
              <SliderRow label="Tono Sombras (Hue)" min={0} max={360} value={adj.splitShadowHue} onChange={(v) => updateAdj({splitShadowHue: v})} />
              <SliderRow label="Saturación Sombras" min={0} max={100} value={adj.splitShadowSat} onChange={(v) => updateAdj({splitShadowSat: v})} />
            </div>
          )}

          {tab === 'mascaras' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold">{t('Máscaras Selectivas', 'Selective Masks')}</h3>
              <div className="grid grid-cols-3 gap-2">
                {(['none', 'radial', 'linear'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => updateAdj({maskType: m})}
                    className="py-2 rounded-xl border text-xs font-semibold capitalize cursor-pointer"
                    style={{
                      backgroundColor: adj.maskType === m ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                      borderColor: 'var(--studio-border)',
                    }}
                  >
                    {m === 'none' ? 'Sin máscara' : m}
                  </button>
                ))}
              </div>
              <SliderRow label={t('Pluma / Suavizado', 'Feather')} min={5} max={100} value={adj.maskFeather} onChange={(v) => updateAdj({maskFeather: v})} />
              <label className="flex items-center justify-between text-xs p-2.5 rounded-xl border cursor-pointer" style={{borderColor: 'var(--studio-border)'}}>
                <span>{t('Invertir Máscara', 'Invert Mask')}</span>
                <input
                  type="checkbox"
                  checked={adj.maskInvert}
                  onChange={(e) => updateAdj({maskInvert: e.target.checked})}
                />
              </label>
            </div>
          )}

          {tab === 'fondos' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold">{t('Recorte y Fondos IA', 'AI Background Studio')}</h3>
              <div className="grid grid-cols-2 gap-2">
                {([
                  ['original', 'Original'],
                  ['transparent', 'Sin Fondo (PNG)'],
                  ['solid', 'Color Sólido'],
                  ['gradient', 'Degradado'],
                  ['blur', 'Desenfoque Bokeh'],
                ] as const).map(([mode, label]) => (
                  <button
                    key={mode}
                    onClick={() => updateAdj({bgMode: mode})}
                    className="py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: adj.bgMode === mode ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                      borderColor: 'var(--studio-border)',
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between text-xs">
                <span>{t('Color de Fondo', 'Background Color')}</span>
                <input
                  type="color"
                  value={adj.bgColor}
                  onChange={(e) => updateAdj({bgColor: e.target.value})}
                  className="w-10 h-7 bg-transparent cursor-pointer"
                />
              </div>
              <SliderRow label={t('Tolerancia de Recorte', 'Cutout Threshold')} min={5} max={90} value={adj.bgThreshold} onChange={(v) => updateAdj({bgThreshold: v})} />
            </div>
          )}

          {tab === 'eliminar' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold">{t('Pincel Eliminador y Clonación', 'Healing & Clone Stamp')}</h3>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setBrushTool(brushTool === 'heal' ? 'none' : 'heal')}
                  className="py-2.5 rounded-xl border text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: brushTool === 'heal' ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                    borderColor: 'var(--studio-border)',
                  }}
                >
                  {t('Pincel Eliminador', 'Spot Heal')}
                </button>
                <button
                  onClick={() => {
                    setCloneSource(null);
                    setBrushTool(brushTool === 'clone' ? 'none' : 'clone');
                  }}
                  className="py-2.5 rounded-xl border text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: brushTool === 'clone' ? 'var(--studio-accent-2)' : 'var(--studio-elevated)',
                    borderColor: 'var(--studio-border)',
                  }}
                >
                  {t('Clonar (Tampón)', 'Clone Stamp')}
                </button>
              </div>
              <SliderRow label={t('Tamaño de Pincel', 'Brush Size')} min={6} max={80} value={brushSize} onChange={setBrushSize} />
              <p className="text-[11px]" style={{color: 'var(--studio-text-muted)'}}>
                {brushTool === 'clone'
                  ? cloneSource
                    ? t(`Origen fijado en (${cloneSource.x}, ${cloneSource.y}). Pinta para clonar.`, `Source at (${cloneSource.x}, ${cloneSource.y}).`)
                    : t('Toca una zona de la foto para definir el origen de clonación.', 'Tap photo to set clone source.')
                  : t('Pinta directamente sobre objetos o manchas para difuminar y limpiar.', 'Paint over unwanted spots directly on canvas.')}
              </p>
            </div>
          )}

          {tab === 'restaurar' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold">{t('Restauración, HDR y Escalado 4x', 'Restore, HDR & 4x Upscale')}</h3>
              <SliderRow label={t('Fusión HDR', 'HDR Boost')} min={0} max={100} value={adj.hdrBoost} onChange={(v) => updateAdj({hdrBoost: v})} />
              <SliderRow label={t('Reducción de Ruido', 'Denoise')} min={0} max={100} value={adj.denoise} onChange={(v) => updateAdj({denoise: v})} />
              <SliderRow label={t('Nitidez Extra', 'Extra Sharpness')} min={0} max={100} value={adj.sharpness} onChange={(v) => updateAdj({sharpness: v})} />
              <div className="pt-2">
                <div className="text-xs font-semibold mb-1.5">{t('Factor de Ampliación', 'Upscale Factor')}</div>
                <div className="grid grid-cols-3 gap-2">
                  {([1, 2, 4] as const).map((sc) => (
                    <button
                      key={sc}
                      onClick={() => setExportScale(sc)}
                      className="py-2 rounded-xl border text-xs font-bold cursor-pointer"
                      style={{
                        backgroundColor: exportScale === sc ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                        borderColor: 'var(--studio-border)',
                      }}
                    >
                      {sc}x {sc === 4 ? 'Ultra HD' : ''}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'transformar' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold">{t('Transformar y Perspectiva', 'Transform & Perspective')}</h3>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => updateAdj({rotation: (adj.rotation + 90) % 360})}
                  className="py-2 rounded-xl border text-xs flex items-center justify-center gap-1 cursor-pointer"
                  style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}
                >
                  <RotateCw className="w-3.5 h-3.5" /> 90°
                </button>
                <button
                  onClick={() => updateAdj({flipH: !adj.flipH})}
                  className="py-2 rounded-xl border text-xs flex items-center justify-center gap-1 cursor-pointer"
                  style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}
                >
                  <FlipHorizontal className="w-3.5 h-3.5" /> H
                </button>
                <button
                  onClick={() => updateAdj({flipV: !adj.flipV})}
                  className="py-2 rounded-xl border text-xs flex items-center justify-center gap-1 cursor-pointer"
                  style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}
                >
                  <FlipVertical className="w-3.5 h-3.5" /> V
                </button>
              </div>
              <SliderRow label={t('Rotación Fina (°)', 'Fine Angle')} min={-45} max={45} value={adj.rotation} onChange={(v) => updateAdj({rotation: v})} />
              <SliderRow label={t('Perspectiva H', 'Perspective X')} min={-40} max={40} value={adj.perspectiveX} onChange={(v) => updateAdj({perspectiveX: v})} />
              <SliderRow label={t('Perspectiva V', 'Perspective Y')} min={-40} max={40} value={adj.perspectiveY} onChange={(v) => updateAdj({perspectiveY: v})} />
            </div>
          )}

          {tab === 'capas' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">{t('Capas y Composición', 'Layers & Blend')}</h3>
                <button
                  onClick={() => layerInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
                  style={{backgroundColor: 'var(--studio-accent)'}}
                >
                  + {t('Añadir Capa', 'Add Layer')}
                </button>
                <input ref={layerInputRef} type="file" accept="image/*" onChange={handleAddExtraLayer} className="hidden" />
              </div>
              <div className="space-y-2">
                {extraLayers.length === 0 && (
                  <p className="text-xs" style={{color: 'var(--studio-text-muted)'}}>
                    {t('Agrega imágenes superpuestas con modos de fusión (Pantalla, Multiplicar, Superponer).', 'Add image overlays with blend modes.')}
                  </p>
                )}
                {extraLayers.map((l) => (
                  <div key={l.id} className="p-2.5 rounded-xl border space-y-2" style={{borderColor: 'var(--studio-border)', backgroundColor: 'var(--studio-elevated)'}}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold truncate">{l.name}</span>
                      <button
                        onClick={() => setExtraLayers((p) => p.filter((x) => x.id !== l.id))}
                        className="text-rose-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <select
                      value={l.blendMode}
                      onChange={(e) =>
                        setExtraLayers((p) =>
                          p.map((x) => (x.id === l.id ? {...x, blendMode: e.target.value as GlobalCompositeOperation} : x))
                        )
                      }
                      className="w-full px-2 py-1 rounded-lg text-xs border bg-black/30"
                      style={{borderColor: 'var(--studio-border)'}}
                    >
                      <option value="source-over">Normal</option>
                      <option value="screen">Pantalla (Screen)</option>
                      <option value="multiply">Multiplicar (Multiply)</option>
                      <option value="overlay">Superponer (Overlay)</option>
                      <option value="soft-light">Luz Suave</option>
                    </select>
                    <SliderRow
                      label={t('Opacidad', 'Opacity')}
                      min={0}
                      max={100}
                      value={l.opacity}
                      onChange={(v) =>
                        setExtraLayers((p) => p.map((x) => (x.id === l.id ? {...x, opacity: v} : x)))
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'texto' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold">{t('Texto y Tipografía', 'Text & Typography')}</h3>
              <input
                type="text"
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border bg-black/20 text-xs"
                style={{borderColor: 'var(--studio-border)'}}
              />
              <div className="flex items-center justify-between text-xs">
                <span>{t('Color de texto', 'Text color')}</span>
                <input type="color" value={newTextColor} onChange={(e) => setNewTextColor(e.target.value)} />
              </div>
              <SliderRow label={t('Tamaño', 'Size')} min={18} max={120} value={newTextSize} onChange={setNewTextSize} />
              <button
                onClick={() =>
                  setTextLayers((p) => [
                    ...p,
                    {
                      id: `txt-${Date.now()}`,
                      text: newText,
                      x: 50,
                      y: 50,
                      size: newTextSize,
                      color: newTextColor,
                      font: 'Plus Jakarta Sans, sans-serif',
                      stroke: '#000000',
                      opacity: 100,
                    },
                  ])
                }
                className="w-full py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{backgroundColor: 'var(--studio-accent)'}}
              >
                + {t('Insertar Texto', 'Insert Text')}
              </button>
              {textLayers.map((tl) => (
                <div key={tl.id} className="p-2 rounded-xl border space-y-1.5" style={{borderColor: 'var(--studio-border)'}}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-semibold">{tl.text}</span>
                    <button onClick={() => setTextLayers((p) => p.filter((x) => x.id !== tl.id))} className="text-rose-400">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <SliderRow
                    label="X %"
                    min={5}
                    max={95}
                    value={tl.x}
                    onChange={(v) => setTextLayers((p) => p.map((x) => (x.id === tl.id ? {...x, x: v} : x)))}
                  />
                  <SliderRow
                    label="Y %"
                    min={5}
                    max={95}
                    value={tl.y}
                    onChange={(v) => setTextLayers((p) => p.map((x) => (x.id === tl.id ? {...x, y: v} : x)))}
                  />
                </div>
              ))}
            </div>
          )}

          {tab === 'optica' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold">{t('Simetría y Efectos Ópticos', 'Symmetry & Optics')}</h3>
              <div className="grid grid-cols-2 gap-2">
                {(['none', 'horizontal', 'vertical', 'quad'] as const).map((sym) => (
                  <button
                    key={sym}
                    onClick={() => updateAdj({symmetry: sym})}
                    className="py-2 rounded-xl border text-xs font-semibold capitalize cursor-pointer"
                    style={{
                      backgroundColor: adj.symmetry === sym ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                      borderColor: 'var(--studio-border)',
                    }}
                  >
                    {sym === 'none' ? 'Normal' : sym}
                  </button>
                ))}
              </div>
              <SliderRow label={t('Desenfoque Óptico', 'Optical Blur')} min={0} max={100} value={adj.opticsBlur} onChange={(v) => updateAdj({opticsBlur: v})} />
              <SliderRow label={t('Aberración Cromática', 'Chromatic Aberration')} min={0} max={100} value={adj.chromaticAberration} onChange={(v) => updateAdj({chromaticAberration: v})} />
              <SliderRow label={t('Destello de Lente (Flare)', 'Lens Flare')} min={0} max={100} value={adj.lensFlare} onChange={(v) => updateAdj({lensFlare: v})} />
            </div>
          )}

          {tab === 'exportar' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold">{t('Exportación Profesional Sin Marca de Agua', 'Pro Watermark-Free Export')}</h3>
              <div className="grid grid-cols-4 gap-2">
                {(['jpg', 'png', 'webp', 'bmp'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    onClick={() => setExportFormat(fmt)}
                    className="py-2 rounded-xl border text-xs font-bold uppercase cursor-pointer"
                    style={{
                      backgroundColor: exportFormat === fmt ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                      borderColor: 'var(--studio-border)',
                    }}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
              <SliderRow label={t('Calidad %', 'Quality %')} min={50} max={100} value={exportQuality} onChange={setExportQuality} />
              <div className="grid grid-cols-3 gap-2">
                {([1, 2, 4] as const).map((sc) => (
                  <button
                    key={sc}
                    onClick={() => setExportScale(sc)}
                    className="py-2 rounded-xl border text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: exportScale === sc ? 'var(--studio-accent-2)' : 'var(--studio-elevated)',
                      borderColor: 'var(--studio-border)',
                    }}
                  >
                    {sc}x {sc === 4 ? '4K' : ''}
                  </button>
                ))}
              </div>
              <button
                onClick={() => handleExport(false)}
                className="w-full py-3 rounded-xl text-xs font-bold text-white cursor-pointer"
                style={{background: 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))'}}
              >
                {t('Descargar Archivo Final', 'Download Final File')}
              </button>
              <button
                onClick={() => handleExport(true)}
                className="w-full py-2.5 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{borderColor: 'var(--studio-border)'}}
              >
                {t('Guardar en Biblioteca', 'Save to Library')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
