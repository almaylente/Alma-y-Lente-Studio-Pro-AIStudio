import React, {useEffect, useRef, useState} from 'react';
import JSZip from 'jszip';
import {
  ClipboardPaste,
  Columns2,
  Download,
  FolderArchive,
  Grid,
  Heart,
  ImagePlus,
  Layers,
  Pencil,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import {useStudio} from '../context/StudioContext';
import {LibraryItem, STUDIO_ASSETS} from '../types/studio';
import {deleteKVProject, getAllKVProjects} from '../utils/storage';
import {VideoProject} from '../utils/videoEngine';

type LibTab = 'all' | 'collage' | 'compare';

interface CollageSlot {
  x: number;
  y: number;
  w: number;
  h: number;
}

const COLLAGE_LAYOUTS: Record<string, {name: string; slots: CollageSlot[]}> = {
  '2x1': {
    name: 'Dúo Vertical',
    slots: [
      {x: 0, y: 0, w: 0.5, h: 1},
      {x: 0.5, y: 0, w: 0.5, h: 1},
    ],
  },
  '1x2': {
    name: 'Dúo Horizontal',
    slots: [
      {x: 0, y: 0, w: 1, h: 0.5},
      {x: 0, y: 0.5, w: 1, h: 0.5},
    ],
  },
  '2x2': {
    name: 'Cuadrícula 2×2',
    slots: [
      {x: 0, y: 0, w: 0.5, h: 0.5},
      {x: 0.5, y: 0, w: 0.5, h: 0.5},
      {x: 0, y: 0.5, w: 0.5, h: 0.5},
      {x: 0.5, y: 0.5, w: 0.5, h: 0.5},
    ],
  },
  'mosaic3': {
    name: 'Mosaico 3 Fotos',
    slots: [
      {x: 0, y: 0, w: 0.55, h: 1},
      {x: 0.55, y: 0, w: 0.45, h: 0.5},
      {x: 0.55, y: 0.5, w: 0.45, h: 0.5},
    ],
  },
  '3x2': {
    name: 'Galería 6 Fotos',
    slots: [
      {x: 0, y: 0, w: 0.333, h: 0.5},
      {x: 0.333, y: 0, w: 0.333, h: 0.5},
      {x: 0.666, y: 0, w: 0.334, h: 0.5},
      {x: 0, y: 0.5, w: 0.333, h: 0.5},
      {x: 0.333, y: 0.5, w: 0.333, h: 0.5},
      {x: 0.666, y: 0.5, w: 0.334, h: 0.5},
    ],
  },
};

export const LibraryCollage: React.FC = () => {
  const {
    library,
    addToLibrary,
    removeFromLibrary,
    openInPhotoEditor,
    copiedAdjustments,
    libraryTabHint,
    setLibraryTabHint,
    t,
    notify,
  } = useStudio();

  const [tab, setTab] = useState<LibTab>('all');
  const [filterKind, setFilterKind] = useState<'all' | 'photo' | 'video' | 'drawing' | 'collage' | 'fav'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [videoProjects, setVideoProjects] = useState<VideoProject[]>([]);

  const loadVideoProjects = async () => {
    const all = await getAllKVProjects();
    setVideoProjects(
      all
        .filter((x) => x.id.startsWith('video-'))
        .map((x) => x.payload as VideoProject)
        .sort((a, b) => b.updatedAt - a.updatedAt)
    );
  };

  useEffect(() => {
    loadVideoProjects();
  }, []);

  // Compare Photos State
  const [compareA, setCompareA] = useState<string>(library[0]?.dataUrl || STUDIO_ASSETS.portraitSample);
  const [compareB, setCompareB] = useState<string>(library[1]?.dataUrl || STUDIO_ASSETS.natureSample);
  const [compareSplit, setCompareSplit] = useState(50);

  // Collage Maker State
  const [layoutId, setLayoutId] = useState<string>('2x2');
  const [collageImages, setCollageImages] = useState<string[]>([
    STUDIO_ASSETS.natureSample,
    STUDIO_ASSETS.portraitSample,
    STUDIO_ASSETS.videoCinema,
    STUDIO_ASSETS.animeSample,
  ]);
  const [collageGap, setCollageGap] = useState(14);
  const [collageRadius, setCollageRadius] = useState(18);
  const [collageBg, setCollageBg] = useState('#140d28');
  const [collageTitle, setCollageTitle] = useState('Mi Collage Creativo');

  const collageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (libraryTabHint) {
      setTab(libraryTabHint);
      setLibraryTabHint(null);
    }
  }, [libraryTabHint, setLibraryTabHint]);

  // Render Collage Canvas live
  useEffect(() => {
    if (tab !== 'collage' || !collageCanvasRef.current) return;
    const canvas = collageCanvasRef.current;
    const W = 1080;
    const H = 1080;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = collageBg;
    ctx.fillRect(0, 0, W, H);

    const layout = COLLAGE_LAYOUTS[layoutId] || COLLAGE_LAYOUTS['2x2'];
    layout.slots.forEach((slot, idx) => {
      const src = collageImages[idx % collageImages.length];
      if (!src) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const sx = slot.x * W + collageGap;
        const sy = slot.y * H + collageGap;
        const sw = slot.w * W - collageGap * 2;
        const sh = slot.h * H - collageGap * 2;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(sx, sy, sw, sh, collageRadius);
        ctx.clip();
        const cover = Math.max(sw / img.naturalWidth, sh / img.naturalHeight);
        const dw = img.naturalWidth * cover;
        const dh = img.naturalHeight * cover;
        ctx.drawImage(img, sx + (sw - dw) / 2, sy + (sh - dh) / 2, dw, dh);
        ctx.restore();
      };
      img.src = src;
    });
  }, [tab, layoutId, collageImages, collageGap, collageRadius, collageBg]);

  const filteredItems = library.filter((item) => {
    if (filterKind === 'fav') return item.favorite;
    if (filterKind === 'all') return true;
    return item.kind === filterKind;
  });

  const handleImportFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result);
        if (file.type.startsWith('video/')) {
          const vid = document.createElement('video');
          vid.src = dataUrl;
          vid.muted = true;
          vid.onloadeddata = () => {
            vid.currentTime = Math.min(0.5, vid.duration || 0);
          };
          vid.onseeked = async () => {
            const c = document.createElement('canvas');
            c.width = Math.min(640, vid.videoWidth || 640);
            c.height = Math.min(360, vid.videoHeight || 360);
            c.getContext('2d')?.drawImage(vid, 0, 0, c.width, c.height);
            const thumb = c.toDataURL('image/jpeg', 0.8);
            await addToLibrary({
              id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              title: file.name.replace(/\.[^.]+$/, ''),
              kind: 'video',
              dataUrl,
              thumbnailUrl: thumb,
              width: vid.videoWidth || 1280,
              height: vid.videoHeight || 720,
              createdAt: Date.now(),
              updatedAt: Date.now(),
              folder: 'Videos',
              favorite: false,
            });
          };
          return;
        }
        const img = new Image();
        img.onload = async () => {
          await addToLibrary({
            id: `lib-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: file.name.replace(/\.[^.]+$/, ''),
            kind: 'photo',
            dataUrl,
            thumbnailUrl: dataUrl,
            width: img.naturalWidth,
            height: img.naturalHeight,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            folder: 'Importados',
            favorite: false,
          });
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
    notify(t('Archivos agregados a la Biblioteca', 'Files added to Library'));
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    for (const id of selectedIds) {
      await removeFromLibrary(id);
    }
    setSelectedIds([]);
    notify(t(`${count} elemento(s) eliminado(s)`, `${count} item(s) deleted`));
  };

  const handleBatchZipExport = async () => {
    const targets = selectedIds.length > 0 ? library.filter((x) => selectedIds.includes(x.id)) : library;
    if (targets.length === 0) return;
    const zip = new JSZip();
    for (const item of targets) {
      try {
        const res = await fetch(item.dataUrl);
        const blob = await res.blob();
        zip.file(`${item.title.replace(/\s+/g, '_')}.jpg`, blob);
      } catch {
        // skip
      }
    }
    const content = await zip.generateAsync({type: 'blob'});
    const url = URL.createObjectURL(content);
    const a = document.createElement('a');
    a.href = url;
    a.download = `alma-y-lente-lote-${targets.length}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    notify(t(`ZIP exportado con ${targets.length} archivos`, `ZIP exported with ${targets.length} files`));
  };

  const handleSaveCollage = async (download: boolean) => {
    const canvas = collageCanvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    if (download) {
      const a = document.createElement('a');
      a.href = url;
      a.download = `${collageTitle.replace(/\s+/g, '-').toLowerCase()}.png`;
      a.click();
      notify(t('Collage exportado en PNG sin marca de agua', 'Collage exported as PNG'));
    } else {
      await addToLibrary({
        id: `col-${Date.now()}`,
        title: collageTitle,
        kind: 'collage',
        dataUrl: url,
        thumbnailUrl: url,
        width: 1080,
        height: 1080,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        folder: 'Collages',
        favorite: false,
      });
      notify(t('Collage guardado en Biblioteca', 'Collage saved to Library'));
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Tabs */}
      <div className="rounded-2xl border p-3 flex flex-wrap items-center justify-between gap-2" style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}>
        <div className="flex items-center gap-1.5">
          {([
            ['all', t('Gestor de Archivos', 'Media Library'), Layers],
            ['collage', t('Creador de Collages', 'Collage Maker'), Grid],
            ['compare', t('Comparar Fotos', 'Compare Photos'), Columns2],
          ] as const).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              style={{
                background: tab === id ? 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))' : 'var(--studio-elevated)',
                color: tab === id ? '#ffffff' : 'var(--studio-text)',
              }}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => importRef.current?.click()}
            className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            style={{borderColor: 'var(--studio-border)'}}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{t('Importar Fotos/Videos', 'Import Photos/Videos')}</span>
          </button>
          <input ref={importRef} type="file" multiple accept="image/*,video/*" onChange={handleImportFiles} className="hidden" />
          {selectedIds.length > 0 && (
            <button
              onClick={handleDeleteSelected}
              className="min-h-[38px] px-3 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t(`Eliminar (${selectedIds.length})`, `Delete (${selectedIds.length})`)}</span>
            </button>
          )}
          <button
            onClick={handleBatchZipExport}
            className="min-h-[38px] px-3 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
            style={{backgroundColor: 'var(--studio-accent)'}}
          >
            <FolderArchive className="w-3.5 h-3.5" />
            <span>{t('Exportar Lote ZIP', 'Batch ZIP')}</span>
          </button>
        </div>
      </div>

      {/* Tab 1: Media Library */}
      {tab === 'all' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {([
                ['all', t('Todos', 'All')],
                ['photo', t('Fotos', 'Photos')],
                ['video', t('Videos', 'Videos')],
                ['drawing', t('Dibujos', 'Drawings')],
                ['collage', 'Collages'],
                ['fav', t('Favoritos', 'Favorites')],
              ] as const).map(([fk, lbl]) => (
                <button
                  key={fk}
                  onClick={() => setFilterKind(fk)}
                  className="px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer"
                  style={{
                    backgroundColor: filterKind === fk ? 'var(--studio-accent)' : 'var(--studio-card)',
                    borderColor: 'var(--studio-border)',
                  }}
                >
                  {lbl}
                </button>
              ))}
            </div>
            {filteredItems.length > 0 && (
              <button
                onClick={() =>
                  setSelectedIds(
                    selectedIds.length === filteredItems.length
                      ? []
                      : filteredItems.map((x) => x.id)
                  )
                }
                className="px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer"
                style={{borderColor: 'var(--studio-border)', backgroundColor: 'var(--studio-card)'}}
              >
                {selectedIds.length === filteredItems.length
                  ? t('Deseleccionar todo', 'Deselect all')
                  : t('Seleccionar todo', 'Select all')}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {filteredItems.map((item) => {
              const isSel = selectedIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border overflow-hidden flex flex-col"
                  style={{
                    backgroundColor: 'var(--studio-card)',
                    borderColor: isSel ? 'var(--studio-accent)' : 'var(--studio-border)',
                  }}
                >
                  <div className="relative aspect-[4/3] bg-black/30 group">
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <button
                      onClick={() =>
                        setSelectedIds((p) => (p.includes(item.id) ? p.filter((x) => x !== item.id) : [...p, item.id]))
                      }
                      className="absolute top-2 left-2 px-2 py-1 rounded-lg text-[10px] font-bold bg-black/60 text-white border border-white/20 cursor-pointer"
                    >
                      {isSel ? '✓ Sel.' : 'Lote'}
                    </button>
                    <button
                      onClick={() => addToLibrary({...item, favorite: !item.favorite})}
                      className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/60 text-white cursor-pointer"
                    >
                      <Star className={`w-3.5 h-3.5 ${item.favorite ? 'text-amber-400 fill-amber-400' : ''}`} />
                    </button>
                  </div>
                  <div className="p-3 space-y-2">
                    <div className="text-xs font-bold truncate">{item.title}</div>
                    <div className="text-[11px] flex items-center justify-between" style={{color: 'var(--studio-text-muted)'}}>
                      <span className="capitalize">{item.kind} · {item.folder}</span>
                      <span className="font-mono-num">{item.width}×{item.height}</span>
                    </div>
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        onClick={() => openInPhotoEditor(item)}
                        className="flex-1 py-1.5 rounded-xl text-[11px] font-semibold text-white flex items-center justify-center gap-1 cursor-pointer"
                        style={{backgroundColor: 'var(--studio-accent)'}}
                      >
                        <Pencil className="w-3 h-3" /> {t('Editar', 'Edit')}
                      </button>
                      {copiedAdjustments && (
                        <button
                          onClick={() => {
                            addToLibrary({...item, adjustments: copiedAdjustments, updatedAt: Date.now()});
                            notify(t('Ajustes pegados en la foto', 'Adjustments pasted onto photo'));
                          }}
                          className="p-1.5 rounded-xl border text-[11px] cursor-pointer"
                          style={{borderColor: 'var(--studio-border)'}}
                          title={t('Pegar ajustes', 'Paste adjustments')}
                        >
                          <ClipboardPaste className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={async () => {
                          await removeFromLibrary(item.id);
                          setSelectedIds((p) => p.filter((x) => x !== item.id));
                          notify(
                            item.kind === 'video'
                              ? t('Video eliminado', 'Video deleted')
                              : t('Foto eliminada', 'Photo deleted')
                          );
                        }}
                        className="px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold text-rose-400 hover:bg-rose-500/15 flex items-center gap-1 cursor-pointer"
                        style={{borderColor: 'var(--studio-border)'}}
                        title={t('Eliminar', 'Delete')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t('Eliminar', 'Delete')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredItems.length === 0 && (
            <div className="rounded-2xl border p-8 text-center text-xs" style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)', color: 'var(--studio-text-muted)'}}>
              {t('No hay fotos o videos en esta categoría. Puedes importar archivos desde el botón superior.', 'No photos or videos in this category yet.')}
            </div>
          )}

          {(filterKind === 'all' || filterKind === 'video') && videoProjects.length > 0 && (
            <div className="rounded-2xl border p-4 space-y-3" style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}>
              <h3 className="text-sm font-bold">{t('Proyectos de Video Guardados', 'Saved Video Projects')}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {videoProjects.map((vp) => (
                  <div
                    key={vp.id}
                    className="p-3 rounded-xl border flex items-center justify-between gap-2"
                    style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{vp.name}</div>
                      <div className="text-[11px]" style={{color: 'var(--studio-text-muted)'}}>
                        {vp.aspectRatio} · {vp.resolution} · {vp.clips.length} clips
                      </div>
                    </div>
                    <button
                      onClick={async () => {
                        await deleteKVProject(`video-${vp.id}`);
                        await loadVideoProjects();
                        notify(t('Proyecto de video eliminado', 'Video project deleted'));
                      }}
                      className="px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold text-rose-400 hover:bg-rose-500/15 flex items-center gap-1 shrink-0 cursor-pointer"
                      style={{borderColor: 'var(--studio-border)'}}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('Eliminar', 'Delete')}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Collage Maker */}
      {tab === 'collage' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-2xl border p-4 flex items-center justify-center" style={{backgroundColor: 'var(--studio-sidebar)', borderColor: 'var(--studio-border)'}}>
            <canvas ref={collageCanvasRef} className="w-full max-w-[520px] aspect-square rounded-2xl shadow-2xl" />
          </div>
          <div className="lg:col-span-5 rounded-2xl border p-4 space-y-4 text-xs" style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}>
            <input
              type="text"
              value={collageTitle}
              onChange={(e) => setCollageTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border bg-black/20 text-sm font-bold"
              style={{borderColor: 'var(--studio-border)'}}
            />
            <div>
              <div className="font-bold mb-2">{t('Plantilla de Collage', 'Collage Layout')}</div>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(COLLAGE_LAYOUTS).map(([id, cfg]) => (
                  <button
                    key={id}
                    onClick={() => setLayoutId(id)}
                    className="p-2 rounded-xl border font-semibold cursor-pointer"
                    style={{
                      backgroundColor: layoutId === id ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                      borderColor: 'var(--studio-border)',
                    }}
                  >
                    {cfg.name}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="flex justify-between mb-1"><span>{t('Espaciado', 'Gap')}</span><span className="font-mono-num">{collageGap}px</span></div>
              <input type="range" min={0} max={40} value={collageGap} onChange={(e) => setCollageGap(Number(e.target.value))} className="w-full studio-slider" />
            </div>
            <div>
              <div className="flex justify-between mb-1"><span>{t('Bordes Redondeados', 'Corner Radius')}</span><span className="font-mono-num">{collageRadius}px</span></div>
              <input type="range" min={0} max={60} value={collageRadius} onChange={(e) => setCollageRadius(Number(e.target.value))} className="w-full studio-slider" />
            </div>
            <div className="flex items-center justify-between">
              <span className="font-bold">{t('Color de Marco', 'Frame Color')}</span>
              <input type="color" value={collageBg} onChange={(e) => setCollageBg(e.target.value)} />
            </div>
            <div>
              <div className="font-bold mb-2">{t('Elegir Fotos de Biblioteca', 'Pick Photos from Library')}</div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {library.slice(0, 8).map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setCollageImages((p) => [item.dataUrl, ...p.slice(0, 5)])}
                    className="w-14 h-14 rounded-xl overflow-hidden shrink-0 border hover:scale-105 transition-transform cursor-pointer"
                    style={{borderColor: 'var(--studio-border)'}}
                  >
                    <img src={item.thumbnailUrl} alt={item.title} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button onClick={() => handleSaveCollage(false)} className="flex-1 py-2.5 rounded-xl border font-semibold cursor-pointer" style={{borderColor: 'var(--studio-border)'}}>
                {t('Guardar', 'Save')}
              </button>
              <button onClick={() => handleSaveCollage(true)} className="flex-1 py-2.5 rounded-xl font-bold text-white cursor-pointer" style={{background: 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))'}}>
                {t('Exportar PNG', 'Export PNG')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Before / After Compare */}
      {tab === 'compare' && (
        <div className="rounded-2xl border p-4 space-y-4" style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <select value={compareA} onChange={(e) => setCompareA(e.target.value)} className="px-3 py-2 rounded-xl border bg-black/30" style={{borderColor: 'var(--studio-border)'}}>
              {library.map((it) => <option key={it.id} value={it.dataUrl}>Izquierda: {it.title}</option>)}
            </select>
            <select value={compareB} onChange={(e) => setCompareB(e.target.value)} className="px-3 py-2 rounded-xl border bg-black/30" style={{borderColor: 'var(--studio-border)'}}>
              {library.map((it) => <option key={it.id} value={it.dataUrl}>Derecha: {it.title}</option>)}
            </select>
          </div>
          <div className="relative max-w-3xl mx-auto aspect-[16/10] rounded-2xl overflow-hidden border" style={{borderColor: 'var(--studio-border)'}}>
            <img src={compareB} alt="Derecha" className="absolute inset-0 w-full h-full object-cover" />
            <div className="absolute inset-0 overflow-hidden" style={{width: `${compareSplit}%`}}>
              <img src={compareA} alt="Izquierda" className="w-full h-full object-cover max-w-none" style={{width: '100%'}} />
            </div>
            <div className="absolute top-0 bottom-0 w-0.5 bg-white shadow" style={{left: `${compareSplit}%`}} />
          </div>
          <div className="max-w-md mx-auto flex items-center gap-3 text-xs">
            <span>A</span>
            <input type="range" min={0} max={100} value={compareSplit} onChange={(e) => setCompareSplit(Number(e.target.value))} className="flex-1 studio-slider" />
            <span>B</span>
          </div>
        </div>
      )}
    </div>
  );
};
