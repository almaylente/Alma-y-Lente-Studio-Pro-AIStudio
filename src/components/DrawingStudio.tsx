import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Download,
  Eraser,
  Eye,
  Film,
  FlipHorizontal2,
  Grid,
  Layers,
  Paintbrush,
  Pause,
  Play,
  Plus,
  Redo2,
  Save,
  Trash2,
  Undo2,
} from 'lucide-react';
import {useStudio} from '../context/StudioContext';

type BrushId =
  | 'pencil'
  | 'ink'
  | 'marker'
  | 'watercolor'
  | 'oil'
  | 'airbrush'
  | 'charcoal'
  | 'pastel'
  | 'neon'
  | 'spray'
  | 'calligraphy'
  | 'pixel'
  | 'crayon'
  | 'smudge'
  | 'bucket'
  | 'eraser';

type SymmetryMode = 'none' | 'horizontal' | 'vertical' | 'quad' | 'mandala8';
type GuideMode = 'none' | 'thirds' | 'isometric' | 'persp1' | 'persp2' | 'manga';

interface DrawLayer {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  canvas: HTMLCanvasElement;
}

const BRUSHES: Array<{id: BrushId; label: string}> = [
  {id: 'pencil', label: 'Lápiz Grafito'},
  {id: 'ink', label: 'Pluma Tinta'},
  {id: 'marker', label: 'Marcador'},
  {id: 'watercolor', label: 'Acuarela'},
  {id: 'oil', label: 'Óleo'},
  {id: 'airbrush', label: 'Aerógrafo'},
  {id: 'charcoal', label: 'Carboncillo'},
  {id: 'pastel', label: 'Pastel Suave'},
  {id: 'neon', label: 'Neón Brillo'},
  {id: 'spray', label: 'Spray'},
  {id: 'calligraphy', label: 'Caligrafía'},
  {id: 'pixel', label: 'Pixel Art'},
  {id: 'crayon', label: 'Crayón Textura'},
  {id: 'smudge', label: 'Difuminar'},
  {id: 'bucket', label: 'Cubeta Relleno'},
  {id: 'eraser', label: 'Borrador'},
];

const CANVAS_W = 960;
const CANVAS_H = 640;

function createBlankLayer(name: string): DrawLayer {
  const c = document.createElement('canvas');
  c.width = CANVAS_W;
  c.height = CANVAS_H;
  return {id: `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name, visible: true, opacity: 100, canvas: c};
}

export const DrawingStudio: React.FC = () => {
  const {drawingToolHint, setDrawingToolHint, addToLibrary, t, notify} = useStudio();

  const [title, setTitle] = useState('Ilustración Alma y Lente');
  const [brush, setBrush] = useState<BrushId>('ink');
  const [color, setColor] = useState('#c084fc');
  const [size, setSize] = useState(14);
  const [opacity, setOpacity] = useState(95);
  const [symmetry, setSymmetry] = useState<SymmetryMode>('none');
  const [guide, setGuide] = useState<GuideMode>('none');
  const [bgColor, setBgColor] = useState('#140d26');

  const [layers, setLayers] = useState<DrawLayer[]>(() => [createBlankLayer('Capa 1')]);
  const [activeLayerIdx, setActiveLayerIdx] = useState(0);
  const [undoSnapshots, setUndoSnapshots] = useState<ImageData[]>([]);
  const [redoSnapshots, setRedoSnapshots] = useState<ImageData[]>([]);

  // Frame-by-frame Animation
  const [frames, setFrames] = useState<string[]>([]);
  const [activeFrameIdx, setActiveFrameIdx] = useState(0);
  const [onionSkin, setOnionSkin] = useState(true);
  const [animPlaying, setAnimPlaying] = useState(false);
  const [animFps, setAnimFps] = useState(8);

  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{x: number; y: number} | null>(null);

  useEffect(() => {
    if (drawingToolHint === 'simetria') setSymmetry('mandala8');
    if (drawingToolHint === 'animacion' && frames.length === 0) {
      setFrames([displayCanvasRef.current?.toDataURL() || '']);
    }
    if (drawingToolHint) setDrawingToolHint(null);
  }, [drawingToolHint, frames.length, setDrawingToolHint]);

  const compositeView = useCallback(() => {
    const disp = displayCanvasRef.current;
    if (!disp) return;
    const ctx = disp.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Onion skin previous frame
    if (onionSkin && activeFrameIdx > 0 && frames[activeFrameIdx - 1]) {
      const prevImg = new Image();
      prevImg.src = frames[activeFrameIdx - 1];
      if (prevImg.complete) {
        ctx.save();
        ctx.globalAlpha = 0.25;
        ctx.drawImage(prevImg, 0, 0, CANVAS_W, CANVAS_H);
        ctx.restore();
      }
    }

    for (const l of layers) {
      if (!l.visible) continue;
      ctx.save();
      ctx.globalAlpha = l.opacity / 100;
      ctx.drawImage(l.canvas, 0, 0);
      ctx.restore();
    }

    // Symmetry & Perspective Guides (non-destructive overlay on view)
    ctx.save();
    ctx.strokeStyle = 'rgba(236, 72, 153, 0.35)';
    ctx.lineWidth = 1;
    if (symmetry === 'horizontal' || symmetry === 'quad') {
      ctx.beginPath(); ctx.moveTo(CANVAS_W / 2, 0); ctx.lineTo(CANVAS_W / 2, CANVAS_H); ctx.stroke();
    }
    if (symmetry === 'vertical' || symmetry === 'quad') {
      ctx.beginPath(); ctx.moveTo(0, CANVAS_H / 2); ctx.lineTo(CANVAS_W, CANVAS_H / 2); ctx.stroke();
    }
    if (symmetry === 'mandala8') {
      for (let k = 0; k < 4; k++) {
        const ang = (k * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(CANVAS_W / 2 - Math.cos(ang) * 600, CANVAS_H / 2 - Math.sin(ang) * 600);
        ctx.lineTo(CANVAS_W / 2 + Math.cos(ang) * 600, CANVAS_H / 2 + Math.sin(ang) * 600);
        ctx.stroke();
      }
    }

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    if (guide === 'thirds') {
      [1, 2].forEach((i) => {
        ctx.beginPath(); ctx.moveTo((CANVAS_W * i) / 3, 0); ctx.lineTo((CANVAS_W * i) / 3, CANVAS_H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, (CANVAS_H * i) / 3); ctx.lineTo(CANVAS_W, (CANVAS_H * i) / 3); ctx.stroke();
      });
    } else if (guide === 'persp1') {
      for (let a = 0; a < 16; a++) {
        const ang = (a * Math.PI) / 8;
        ctx.beginPath();
        ctx.moveTo(CANVAS_W / 2, CANVAS_H / 2);
        ctx.lineTo(CANVAS_W / 2 + Math.cos(ang) * 700, CANVAS_H / 2 + Math.sin(ang) * 700);
        ctx.stroke();
      }
    } else if (guide === 'persp2') {
      [0, CANVAS_W].forEach((vx) => {
        for (let r = -4; r <= 4; r++) {
          ctx.beginPath(); ctx.moveTo(vx, CANVAS_H / 2); ctx.lineTo(CANVAS_W / 2, CANVAS_H / 2 + r * 95); ctx.stroke();
        }
      });
    } else if (guide === 'isometric') {
      for (let x = -CANVAS_H; x < CANVAS_W + CANVAS_H; x += 48) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + CANVAS_H * 0.6, CANVAS_H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - CANVAS_H * 0.6, CANVAS_H); ctx.stroke();
      }
    } else if (guide === 'manga') {
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffffff';
      ctx.strokeRect(24, 24, CANVAS_W - 48, CANVAS_H / 2 - 36);
      ctx.strokeRect(24, CANVAS_H / 2 + 12, (CANVAS_W - 60) / 2, CANVAS_H / 2 - 36);
      ctx.strokeRect(CANVAS_W / 2 + 6, CANVAS_H / 2 + 12, (CANVAS_W - 60) / 2, CANVAS_H / 2 - 36);
    }
    ctx.restore();
  }, [activeFrameIdx, bgColor, frames, guide, layers, onionSkin, symmetry]);

  useEffect(() => {
    compositeView();
  }, [compositeView]);

  // Animation playback loop
  useEffect(() => {
    if (!animPlaying || frames.length < 2) return;
    const id = setInterval(() => {
      setActiveFrameIdx((i) => {
        const next = (i + 1) % frames.length;
        const l = layers[0];
        const ctx = l?.canvas.getContext('2d');
        if (ctx && frames[next]) {
          const img = new Image();
          img.onload = () => {
            ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
            ctx.drawImage(img, 0, 0);
            compositeView();
          };
          img.src = frames[next];
        }
        return next;
      });
    }, 1000 / animFps);
    return () => clearInterval(id);
  }, [animFps, animPlaying, compositeView, frames, layers]);

  const getSymmetryPoints = (x: number, y: number): Array<{x: number; y: number}> => {
    const pts = [{x, y}];
    const cx = CANVAS_W / 2;
    const cy = CANVAS_H / 2;
    if (symmetry === 'horizontal' || symmetry === 'quad') pts.push({x: CANVAS_W - x, y});
    if (symmetry === 'vertical' || symmetry === 'quad') pts.push({x, y: CANVAS_H - y});
    if (symmetry === 'quad') pts.push({x: CANVAS_W - x, y: CANVAS_H - y});
    if (symmetry === 'mandala8') {
      const dx = x - cx;
      const dy = y - cy;
      const r = Math.sqrt(dx * dx + dy * dy);
      const baseA = Math.atan2(dy, dx);
      for (let k = 1; k < 8; k++) {
        const a = baseA + (k * Math.PI) / 4;
        pts.push({x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r});
      }
    }
    return pts;
  };

  const paintStroke = (x1: number, y1: number, x2: number, y2: number) => {
    const layer = layers[activeLayerIdx];
    if (!layer) return;
    const ctx = layer.canvas.getContext('2d', {willReadFrequently: true});
    if (!ctx) return;

    if (brush === 'bucket') {
      ctx.save();
      ctx.fillStyle = color;
      ctx.globalAlpha = opacity / 100;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.restore();
      compositeView();
      return;
    }

    const p1s = getSymmetryPoints(x1, y1);
    const p2s = getSymmetryPoints(x2, y2);

    ctx.save();
    ctx.globalAlpha = brush === 'watercolor' ? (opacity / 100) * 0.25 : opacity / 100;
    ctx.lineCap = brush === 'pixel' || brush === 'calligraphy' ? 'square' : 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.fillStyle = color;

    if (brush === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
    } else if (brush === 'neon') {
      ctx.shadowColor = color;
      ctx.shadowBlur = size * 1.4;
    } else if (brush === 'airbrush' || brush === 'pastel') {
      ctx.shadowColor = color;
      ctx.shadowBlur = size * 0.8;
      ctx.globalAlpha *= 0.45;
    }

    p1s.forEach((a, idx) => {
      const b = p2s[idx];
      if (brush === 'spray' || brush === 'charcoal' || brush === 'crayon') {
        const dots = brush === 'spray' ? 22 : 12;
        for (let i = 0; i < dots; i++) {
          const rx = (Math.random() - 0.5) * size * 1.8;
          const ry = (Math.random() - 0.5) * size * 1.8;
          ctx.fillRect(b.x + rx, b.y + ry, brush === 'spray' ? 2 : 3, brush === 'spray' ? 2 : 3);
        }
      } else if (brush === 'pixel') {
        const snapX = Math.floor(b.x / size) * size;
        const snapY = Math.floor(b.y / size) * size;
        ctx.fillRect(snapX, snapY, size, size);
      } else if (brush === 'smudge') {
        ctx.filter = 'blur(4px)';
        ctx.drawImage(layer.canvas, a.x - size, a.y - size, size * 2, size * 2, b.x - size, b.y - size, size * 2, size * 2);
      } else {
        ctx.lineWidth = brush === 'calligraphy' ? size * 0.45 : brush === 'oil' ? size * 1.3 : size;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    });
    ctx.restore();
    compositeView();
  };

  const getCoords = (clientX: number, clientY: number) => {
    const disp = displayCanvasRef.current;
    if (!disp) return {x: 0, y: 0};
    const rect = disp.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const pushSnapshot = () => {
    const layer = layers[activeLayerIdx];
    const ctx = layer?.canvas.getContext('2d', {willReadFrequently: true});
    if (!ctx) return;
    setUndoSnapshots((u) => [...u.slice(-19), ctx.getImageData(0, 0, CANVAS_W, CANVAS_H)]);
    setRedoSnapshots([]);
  };

  const handleUndo = () => {
    const layer = layers[activeLayerIdx];
    const ctx = layer?.canvas.getContext('2d', {willReadFrequently: true});
    if (!ctx || undoSnapshots.length === 0) return;
    setRedoSnapshots((r) => [...r, ctx.getImageData(0, 0, CANVAS_W, CANVAS_H)]);
    const prev = undoSnapshots[undoSnapshots.length - 1];
    ctx.putImageData(prev, 0, 0);
    setUndoSnapshots((u) => u.slice(0, -1));
    compositeView();
  };

  const handleRedo = () => {
    const layer = layers[activeLayerIdx];
    const ctx = layer?.canvas.getContext('2d', {willReadFrequently: true});
    if (!ctx || redoSnapshots.length === 0) return;
    setUndoSnapshots((u) => [...u, ctx.getImageData(0, 0, CANVAS_W, CANVAS_H)]);
    const next = redoSnapshots[redoSnapshots.length - 1];
    ctx.putImageData(next, 0, 0);
    setRedoSnapshots((r) => r.slice(0, -1));
    compositeView();
  };

  const renderCleanExportUrl = (format: 'png' | 'jpeg') => {
    const out = document.createElement('canvas');
    out.width = CANVAS_W;
    out.height = CANVAS_H;
    const ctx = out.getContext('2d');
    if (!ctx) return '';
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    for (const l of layers) {
      if (!l.visible) continue;
      ctx.save();
      ctx.globalAlpha = l.opacity / 100;
      ctx.drawImage(l.canvas, 0, 0);
      ctx.restore();
    }
    return out.toDataURL(format === 'png' ? 'image/png' : 'image/jpeg', 0.95);
  };

  const handleSaveToLibrary = async () => {
    const url = renderCleanExportUrl('png');
    await addToLibrary({
      id: `draw-${Date.now()}`,
      title,
      kind: 'drawing',
      dataUrl: url,
      thumbnailUrl: url,
      width: CANVAS_W,
      height: CANVAS_H,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      folder: 'Ilustraciones',
      favorite: false,
    });
    notify(t('Ilustración guardada en Biblioteca', 'Artwork saved to Library'));
  };

  const handleCaptureFrame = () => {
    const url = renderCleanExportUrl('png');
    setFrames((f) => {
      const next = [...f];
      next[activeFrameIdx] = url;
      return next;
    });
    notify(t(`Fotograma ${activeFrameIdx + 1} capturado`, `Frame ${activeFrameIdx + 1} captured`));
  };

  const handleAddAnimFrame = () => {
    const url = renderCleanExportUrl('png');
    const updated = [...frames];
    updated[activeFrameIdx] = url;
    updated.push('');
    setFrames(updated);
    setActiveFrameIdx(updated.length - 1);
    const ctx = layers[0]?.canvas.getContext('2d');
    ctx?.clearRect(0, 0, CANVAS_W, CANVAS_H);
    compositeView();
  };

  return (
    <div className="space-y-3">
      {/* Top Toolbar */}
      <div className="rounded-2xl border p-3 flex flex-wrap items-center justify-between gap-2" style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}>
        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="px-3 py-1.5 rounded-xl border bg-transparent text-sm font-bold w-44 sm:w-52 outline-none"
            style={{borderColor: 'var(--studio-border)'}}
          />
          <button onClick={handleUndo} disabled={undoSnapshots.length === 0} className="min-h-[36px] min-w-[36px] rounded-xl border flex items-center justify-center disabled:opacity-40 cursor-pointer" style={{borderColor: 'var(--studio-border)'}}>
            <Undo2 className="w-4 h-4" />
          </button>
          <button onClick={handleRedo} disabled={redoSnapshots.length === 0} className="min-h-[36px] min-w-[36px] rounded-xl border flex items-center justify-center disabled:opacity-40 cursor-pointer" style={{borderColor: 'var(--studio-border)'}}>
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              pushSnapshot();
              const ctx = layers[activeLayerIdx]?.canvas.getContext('2d');
              ctx?.clearRect(0, 0, CANVAS_W, CANVAS_H);
              compositeView();
            }}
            className="px-3 py-1.5 rounded-xl border text-xs font-medium text-rose-400 cursor-pointer"
            style={{borderColor: 'var(--studio-border)'}}
          >
            {t('Limpiar Capa', 'Clear Layer')}
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={handleSaveToLibrary} className="min-h-[36px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer" style={{borderColor: 'var(--studio-border)'}}>
            <Save className="w-3.5 h-3.5" />
            <span>{t('Guardar', 'Save')}</span>
          </button>
          <button
            onClick={() => {
              const a = document.createElement('a');
              a.href = renderCleanExportUrl('png');
              a.download = `${title.replace(/\s+/g, '-').toLowerCase()}.png`;
              a.click();
              notify(t('Ilustración exportada en PNG', 'Artwork exported as PNG'));
            }}
            className="min-h-[36px] px-4 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
            style={{background: 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))'}}
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('Exportar PNG', 'Export PNG')}</span>
          </button>
        </div>
      </div>

      {/* Main Canvas + Studio Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left: 16 Brushes Palette */}
        <div className="lg:col-span-3 rounded-2xl border p-3 space-y-3 max-h-[600px] overflow-y-auto" style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold flex items-center gap-1.5"><Paintbrush className="w-3.5 h-3.5" /> {t('16 Pinceles Pro', '16 Pro Brushes')}</span>
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-8 h-7 rounded cursor-pointer bg-transparent" />
          </div>

          {/* Swatches */}
          <div className="flex flex-wrap gap-1.5">
            {['#ffffff', '#f43f5e', '#ec4899', '#a855f7', '#3b82f6', '#22d3ee', '#10b981', '#f59e0b', '#000000'].map((sw) => (
              <button
                key={sw}
                onClick={() => setColor(sw)}
                className="w-6 h-6 rounded-full border cursor-pointer"
                style={{backgroundColor: sw, borderColor: color === sw ? '#ffffff' : 'rgba(255,255,255,0.2)'}}
              />
            ))}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {BRUSHES.map((b) => (
              <button
                key={b.id}
                onClick={() => setBrush(b.id)}
                className="p-2 rounded-xl border text-[11px] font-semibold text-left truncate cursor-pointer"
                style={{
                  backgroundColor: brush === b.id ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                  borderColor: 'var(--studio-border)',
                  color: brush === b.id ? '#ffffff' : 'var(--studio-text)',
                }}
              >
                {b.label}
              </button>
            ))}
          </div>

          <div className="space-y-2 pt-1 text-xs">
            <div>
              <div className="flex justify-between"><span>{t('Tamaño', 'Size')}</span><span className="font-mono-num">{size}px</span></div>
              <input type="range" min={2} max={72} value={size} onChange={(e) => setSize(Number(e.target.value))} className="w-full studio-slider" />
            </div>
            <div>
              <div className="flex justify-between"><span>{t('Opacidad', 'Opacity')}</span><span className="font-mono-num">{opacity}%</span></div>
              <input type="range" min={5} max={100} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="w-full studio-slider" />
            </div>
          </div>
        </div>

        {/* Center: Interactive Canvas */}
        <div className="lg:col-span-6 rounded-2xl border p-3 flex flex-col items-center justify-center" style={{backgroundColor: 'var(--studio-sidebar)', borderColor: 'var(--studio-border)'}}>
          <canvas
            ref={displayCanvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            onPointerDown={(e) => {
              pushSnapshot();
              drawingRef.current = true;
              const pt = getCoords(e.clientX, e.clientY);
              lastPtRef.current = pt;
              paintStroke(pt.x, pt.y, pt.x + 0.1, pt.y + 0.1);
            }}
            onPointerMove={(e) => {
              if (!drawingRef.current || !lastPtRef.current) return;
              const pt = getCoords(e.clientX, e.clientY);
              paintStroke(lastPtRef.current.x, lastPtRef.current.y, pt.x, pt.y);
              lastPtRef.current = pt;
            }}
            onPointerUp={() => {
              drawingRef.current = false;
              lastPtRef.current = null;
            }}
            onPointerLeave={() => {
              drawingRef.current = false;
              lastPtRef.current = null;
            }}
            className="w-full max-w-full rounded-xl shadow-2xl border cursor-crosshair"
            style={{borderColor: 'var(--studio-border)', touchAction: 'none'}}
          />
        </div>

        {/* Right: Symmetry, Perspective Guides, Layers & Animation */}
        <div className="lg:col-span-3 rounded-2xl border p-3 space-y-3 max-h-[600px] overflow-y-auto text-xs" style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}>
          <div>
            <div className="font-bold mb-1.5 flex items-center gap-1.5"><FlipHorizontal2 className="w-3.5 h-3.5" /> {t('Simetría', 'Symmetry')}</div>
            <div className="grid grid-cols-2 gap-1.5">
              {([
                ['none', 'Normal'],
                ['horizontal', 'Espejo H'],
                ['vertical', 'Espejo V'],
                ['quad', '4 Cuadrantes'],
                ['mandala8', 'Mandala 8x'],
              ] as const).map(([id, lbl]) => (
                <button
                  key={id}
                  onClick={() => setSymmetry(id)}
                  className="py-1.5 px-2 rounded-xl border font-semibold cursor-pointer"
                  style={{
                    backgroundColor: symmetry === id ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                    borderColor: 'var(--studio-border)',
                  }}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="font-bold mb-1.5 flex items-center gap-1.5"><Grid className="w-3.5 h-3.5" /> {t('Perspectiva y Cómic', 'Perspective & Comic')}</div>
            <select
              value={guide}
              onChange={(e) => setGuide(e.target.value as GuideMode)}
              className="w-full px-2.5 py-2 rounded-xl border bg-black/30"
              style={{borderColor: 'var(--studio-border)'}}
            >
              <option value="none">Sin Guías</option>
              <option value="thirds">Regla de Tercios</option>
              <option value="persp1">Perspectiva 1 Punto</option>
              <option value="persp2">Perspectiva 2 Puntos</option>
              <option value="isometric">Cuadrícula Isométrica</option>
              <option value="manga">Viñetas Cómic / Manga</option>
            </select>
          </div>

          <div className="flex items-center justify-between">
            <span className="font-bold">{t('Color de Fondo', 'Paper Color')}</span>
            <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} />
          </div>

          {/* Layers Manager */}
          <div className="pt-2 border-t space-y-2" style={{borderColor: 'var(--studio-border)'}}>
            <div className="flex items-center justify-between">
              <span className="font-bold flex items-center gap-1.5"><Layers className="w-3.5 h-3.5" /> {t('Capas', 'Layers')}</span>
              <button
                onClick={() => {
                  const nl = createBlankLayer(`Capa ${layers.length + 1}`);
                  setLayers((p) => [...p, nl]);
                  setActiveLayerIdx(layers.length);
                }}
                className="px-2 py-1 rounded-lg text-white font-semibold cursor-pointer"
                style={{backgroundColor: 'var(--studio-accent)'}}
              >
                <Plus className="w-3 h-3 inline" />
              </button>
            </div>
            {layers.map((l, idx) => (
              <div
                key={l.id}
                onClick={() => setActiveLayerIdx(idx)}
                className="p-2 rounded-xl border flex items-center justify-between cursor-pointer"
                style={{
                  backgroundColor: activeLayerIdx === idx ? 'var(--studio-elevated)' : 'transparent',
                  borderColor: activeLayerIdx === idx ? 'var(--studio-accent)' : 'var(--studio-border)',
                }}
              >
                <span className="font-semibold truncate">{l.name}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setLayers((p) => p.map((x, i) => (i === idx ? {...x, visible: !x.visible} : x)));
                    }}
                  >
                    <Eye className={`w-3.5 h-3.5 ${!l.visible ? 'opacity-30' : ''}`} />
                  </button>
                  {layers.length > 1 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setLayers((p) => p.filter((_, i) => i !== idx));
                        setActiveLayerIdx(0);
                      }}
                      className="text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Frame-by-frame Animation */}
          <div className="pt-2 border-t space-y-2" style={{borderColor: 'var(--studio-border)'}}>
            <div className="flex items-center justify-between">
              <span className="font-bold flex items-center gap-1.5"><Film className="w-3.5 h-3.5" /> {t('Animación', 'Animation')}</span>
              <div className="flex items-center gap-1">
                <button onClick={handleCaptureFrame} className="px-2 py-1 rounded-lg border cursor-pointer" style={{borderColor: 'var(--studio-border)'}}>
                  {t('Fijar', 'Snap')}
                </button>
                <button onClick={handleAddAnimFrame} className="px-2 py-1 rounded-lg text-white cursor-pointer" style={{backgroundColor: 'var(--studio-accent-2)'}}>
                  + {t('Cuadro', 'Frame')}
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={onionSkin} onChange={(e) => setOnionSkin(e.target.checked)} />
                <span>{t('Papel Cebolla', 'Onion Skin')}</span>
              </label>
              <button
                onClick={() => setAnimPlaying((p) => !p)}
                disabled={frames.length < 2}
                className="px-2.5 py-1 rounded-lg text-white disabled:opacity-40 cursor-pointer flex items-center gap-1"
                style={{backgroundColor: 'var(--studio-accent)'}}
              >
                {animPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{frames.length} fps:{animFps}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
