import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Activity,
  Copy,
  Download,
  Eye,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Lock,
  Mic,
  Music,
  Palette,
  Pause,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Scissors,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Upload,
  Volume2,
  Wand2,
  Zap,
} from 'lucide-react';
import {useStudio} from '../context/StudioContext';
import {STUDIO_ASSETS} from '../types/studio';
import {
  AspectRatioId,
  DEFAULT_CLIP_COLOR,
  DEFAULT_CLIP_VFX,
  detectBeatsFromAudioUrl,
  generateOfflineAudioWav,
  getDimensions,
  interpolateClipTransform,
  ResolutionId,
  TransitionConfig,
  translateSubtitleText,
  VIDEO_LUTS,
  VIDEO_QUALITY_TIERS,
  VIDEO_TRANSITIONS,
  VideoClip,
  VideoProject,
} from '../utils/videoEngine';
import {
  deleteKVProject,
  getAllKVProjects,
  saveKVProject,
} from '../utils/storage';
import {checkGeminiHealth, requestSubtitleTranslation} from '../utils/aiClient';

type VideoInspectorTab =
  | 'medios'
  | 'color'
  | 'transiciones'
  | 'efectos'
  | 'capas'
  | 'retrato'
  | 'audio'
  | 'texto';

function createDefaultClip(
  partial: Partial<VideoClip> & {id: string; track: VideoClip['track']; kind: VideoClip['kind']; title: string}
): VideoClip {
  return {
    startTime: 0,
    duration: 4,
    trimStart: 0,
    speed: 1,
    speedRamp: 'none',
    reversed: false,
    freezeFrame: false,
    kenBurns: 'zoom-in',
    x: 0,
    y: 0,
    scale: 100,
    rotation: 0,
    opacity: 100,
    blendMode: 'source-over',
    volume: 100,
    pan: 0,
    fadeIn: 0.2,
    fadeOut: 0.2,
    eq: [0, 0, 0, 0, 0],
    noiseReduction: false,
    windFilter: false,
    vocalIsolate: false,
    normalize: false,
    compressor: false,
    reverb: 0,
    echo: 0,
    distortion: 0,
    pitch: 1,
    color: {...DEFAULT_CLIP_COLOR},
    vfx: {...DEFAULT_CLIP_VFX},
    portrait: {skinSmooth: 0, faceBrighten: 0, skinWarmth: 0, eyeSmileBoost: 0},
    mask: {type: 'none', feather: 30, invert: false},
    chromaKey: {enabled: false, color: '#00ff00', tolerance: 38, smoothness: 12},
    autoBgRemove: false,
    keyframes: [],
    ...partial,
  };
}

function createStarterProject(): VideoProject {
  const lofi = generateOfflineAudioWav('lofi', 12);
  return {
    id: `proj-${Date.now()}`,
    name: 'Alma y Lente Reel 4K',
    folder: 'Mis Videos',
    favorite: false,
    aspectRatio: '16:9',
    resolution: '1080p',
    fps: 30,
    beatMarkers: lofi.beatTimes,
    trackLocks: {},
    trackMuted: {},
    updatedAt: Date.now(),
    clips: [
      createDefaultClip({
        id: 'c1',
        track: 'V1',
        kind: 'image',
        title: 'Costa Crepúsculo',
        src: STUDIO_ASSETS.videoCinema,
        startTime: 0,
        duration: 4,
        kenBurns: 'zoom-in',
        transitionOut: {
          id: 'fade',
          duration: 0.8,
          direction: 'left',
          intensity: 80,
          curve: 'ease-in-out',
        },
      }),
      createDefaultClip({
        id: 'c2',
        track: 'V1',
        kind: 'image',
        title: 'Retrato Hora Dorada',
        src: STUDIO_ASSETS.portraitSample,
        startTime: 4,
        duration: 4,
        kenBurns: 'pan-right',
        transitionOut: {
          id: 'zoom-in',
          duration: 0.7,
          direction: 'in',
          intensity: 85,
          curve: 'ease-in-out',
        },
      }),
      createDefaultClip({
        id: 'c3',
        track: 'V1',
        kind: 'image',
        title: 'Lago Alpino',
        src: STUDIO_ASSETS.natureSample,
        startTime: 8,
        duration: 4,
        kenBurns: 'zoom-out',
      }),
      createDefaultClip({
        id: 't1',
        track: 'T1',
        kind: 'text',
        title: 'Título Principal',
        startTime: 0.4,
        duration: 3.4,
        textContent: 'Alma y Lente Studio',
        fontSize: 54,
        textColor: '#ffffff',
        strokeColor: '#3b0764',
        fontFamily: 'Cormorant Garamond, serif',
        textAnim: 'cinema',
        y: 8,
      }),
      createDefaultClip({
        id: 'a1',
        track: 'A1',
        kind: 'audio',
        title: 'Lo-Fi Chill Estudio',
        src: lofi.dataUrl,
        startTime: 0,
        duration: 12,
        volume: 80,
      }),
    ],
  };
}

export const VideoStudio: React.FC = () => {
  const {videoTabHint, setVideoTabHint, addToLibrary, t, notify} = useStudio();

  const [project, setProject] = useState<VideoProject>(() => createStarterProject());
  const [savedProjects, setSavedProjects] = useState<VideoProject[]>([]);
  const [showProjectManager, setShowProjectManager] = useState(false);
  const [undoStack, setUndoStack] = useState<VideoProject[]>([]);
  const [redoStack, setRedoStack] = useState<VideoProject[]>([]);

  const [activeTab, setActiveTab] = useState<VideoInspectorTab>('medios');
  const [selectedClipId, setSelectedClipId] = useState<string>('c1');
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [timelineZoom, setTimelineZoom] = useState(54); // px per second
  const [showScopes, setShowScopes] = useState(false);
  const [transitionCategory, setTransitionCategory] = useState<'Todas' | 'Cine' | 'Movimiento' | 'Máscaras' | '3D & Glitch'>('Todas');
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFormat, setExportFormat] = useState<'webm' | 'mp4'>('mp4');
  const [exportBitrateMbps, setExportBitrateMbps] = useState(14);
  const [exportSpatial8D, setExportSpatial8D] = useState(false);
  const [isRecordingMic, setIsRecordingMic] = useState(false);
  const [ttsInput, setTtsInput] = useState('Bienvenidos a Alma y Lente Studio Pro, donde cada historia cobra vida.');
  const [subTargetLang, setSubTargetLang] = useState<'en' | 'es' | 'fr' | 'pt'>('en');
  const [geminiAvailable, setGeminiAvailable] = useState(false);
  const [translatingSub, setTranslatingSub] = useState(false);
  const [savedColorPresets, setSavedColorPresets] = useState<Array<{name: string; color: VideoClip['color']}>>([]);
  const [copiedClip, setCopiedClip] = useState<VideoClip | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scopeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaCacheRef = useRef<Map<string, HTMLImageElement | HTMLVideoElement>>(new Map());
  const audioElementsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const micRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const projectImportRef = useRef<HTMLInputElement>(null);

  // Sync hint from Dashboard / Search
  useEffect(() => {
    if (!videoTabHint) return;
    const map: Record<string, VideoInspectorTab> = {
      medios: 'medios',
      color: 'color',
      transiciones: 'transiciones',
      efectos: 'efectos',
      capas: 'capas',
      retrato: 'retrato',
      audio: 'audio',
      texto: 'texto',
    };
    if (map[videoTabHint]) setActiveTab(map[videoTabHint]);
    setVideoTabHint(null);
  }, [videoTabHint, setVideoTabHint]);

  // Load saved video projects from IndexedDB
  const loadSavedProjects = useCallback(async () => {
    const all = await getAllKVProjects();
    const videos = all
      .filter((x) => x.id.startsWith('video-'))
      .map((x) => x.payload as VideoProject)
      .sort((a, b) => b.updatedAt - a.updatedAt);
    setSavedProjects(videos);
  }, []);

  useEffect(() => {
    loadSavedProjects();
    checkGeminiHealth().then((status) => setGeminiAvailable(status.available));
  }, [loadSavedProjects]);

  // Auto-save active project locally
  useEffect(() => {
    const timer = setTimeout(() => {
      saveKVProject(`video-${project.id}`, {...project, updatedAt: Date.now()}).catch(() => {});
    }, 900);
    return () => clearTimeout(timer);
  }, [project]);

  const totalDuration = useMemo(() => {
    const maxEnd = project.clips.reduce((m, c) => Math.max(m, c.startTime + c.duration), 6);
    return Math.max(4, Number(maxEnd.toFixed(2)));
  }, [project.clips]);

  const selectedClip = useMemo(
    () => project.clips.find((c) => c.id === selectedClipId) || project.clips[0] || null,
    [project.clips, selectedClipId]
  );

  const commitProject = useCallback(
    (updater: (prev: VideoProject) => VideoProject, recordUndo = true) => {
      setProject((prev) => {
        if (recordUndo) {
          setUndoStack((u) => [...u.slice(-24), prev]);
          setRedoStack([]);
        }
        return updater(prev);
      });
    },
    []
  );

  const updateSelectedClip = useCallback(
    (patch: Partial<VideoClip>) => {
      if (!selectedClip) return;
      commitProject((prev) => ({
        ...prev,
        clips: prev.clips.map((c) => (c.id === selectedClip.id ? {...c, ...patch} : c)),
      }));
    },
    [commitProject, selectedClip]
  );

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, project]);
    setUndoStack((u) => u.slice(0, -1));
    setProject(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, project]);
    setRedoStack((r) => r.slice(0, -1));
    setProject(next);
  };

  // Preload image/video/audio media elements
  useEffect(() => {
    for (const clip of project.clips) {
      if (!clip.src) continue;
      if (clip.kind === 'image' && !mediaCacheRef.current.has(clip.src)) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = clip.src;
        mediaCacheRef.current.set(clip.src, img);
      } else if (clip.kind === 'video' && !mediaCacheRef.current.has(clip.src)) {
        const vid = document.createElement('video');
        vid.src = clip.src;
        vid.muted = true;
        vid.playsInline = true;
        vid.preload = 'auto';
        mediaCacheRef.current.set(clip.src, vid);
      } else if (clip.kind === 'audio' && !audioElementsRef.current.has(clip.id)) {
        const aud = new Audio(clip.src);
        aud.preload = 'auto';
        audioElementsRef.current.set(clip.id, aud);
      }
    }
  }, [project.clips]);

  // Draw a clip onto canvas with transforms, Ken Burns, LUTs, VFX, Masks, Chroma Key
  const drawVisualClip = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      clip: VideoClip,
      timeSec: number,
      w: number,
      h: number,
      alphaOverride?: number,
      extraTransform?: {tx?: number; ty?: number; sc?: number; rot?: number}
    ) => {
      if (project.trackMuted[clip.track]) return;
      const localT = timeSec - clip.startTime;
      const progress = Math.max(0, Math.min(1, localT / Math.max(0.01, clip.duration)));
      const kf = interpolateClipTransform(clip, localT);

      ctx.save();
      ctx.globalCompositeOperation = clip.blendMode;
      ctx.globalAlpha = Math.max(0, Math.min(1, (kf.opacity / 100) * (alphaOverride ?? 1)));

      // Text / Subtitle / Sticker clip
      if (clip.kind === 'text' || clip.kind === 'sticker') {
        const anim = clip.textAnim || 'none';
        let animY = 0;
        let animScale = 1;
        let animAlpha = 1;
        if (anim === 'fade') animAlpha = Math.min(1, localT * 2.5, (clip.duration - localT) * 2.5);
        if (anim === 'slide-up') animY = (1 - Math.min(1, localT * 3)) * 50;
        if (anim === 'zoom-pop') animScale = 0.6 + 0.4 * Math.min(1, localT * 4);
        if (anim === 'cinema') {
          animAlpha = Math.min(1, localT * 2);
          animScale = 0.96 + 0.04 * progress;
        }
        ctx.globalAlpha *= Math.max(0, animAlpha);
        ctx.translate(w / 2 + (kf.x / 100) * w + (extraTransform?.tx || 0), h / 2 + (kf.y / 100) * h + animY + (extraTransform?.ty || 0));
        ctx.rotate(((kf.rotation + (extraTransform?.rot || 0)) * Math.PI) / 180);
        const s = (kf.scale / 100) * animScale * (extraTransform?.sc || 1);
        ctx.scale(s, s);
        const fSize = Math.round((clip.fontSize || 48) * (h / 720));
        ctx.font = `700 ${fSize}px ${clip.fontFamily || 'Plus Jakarta Sans, sans-serif'}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const txt =
          anim === 'typewriter'
            ? (clip.textContent || '').slice(0, Math.ceil((clip.textContent || '').length * Math.min(1, localT * 1.4)))
            : clip.textContent || clip.title;
        if (clip.text3d) {
          ctx.fillStyle = '#1e1b4b';
          for (let d = 1; d <= 5; d++) ctx.fillText(txt, d * 2, d * 2);
        }
        if (clip.strokeColor) {
          ctx.lineWidth = Math.max(2, fSize * 0.08);
          ctx.strokeStyle = clip.strokeColor;
          ctx.strokeText(txt, 0, 0);
        }
        ctx.shadowColor = 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = clip.shadowBlur ?? 12;
        ctx.fillStyle = clip.textColor || '#ffffff';
        ctx.fillText(txt, 0, 0);
        ctx.restore();
        return;
      }

      const media = clip.src ? mediaCacheRef.current.get(clip.src) : null;
      if (!media) {
        ctx.restore();
        return;
      }
      if (media instanceof HTMLImageElement && !media.complete) {
        ctx.restore();
        return;
      }

      if (media instanceof HTMLVideoElement && media.readyState >= 2) {
        let effSpeed = clip.speed;
        if (clip.speedRamp === 'hero') effSpeed = progress > 0.3 && progress < 0.7 ? 0.35 : 1.6;
        else if (clip.speedRamp === 'montage') effSpeed = 0.5 + progress * 2.2;
        else if (clip.speedRamp === 'bullet') effSpeed = progress > 0.4 && progress < 0.65 ? 0.2 : 2.0;
        const vidTime = clip.freezeFrame
          ? clip.trimStart
          : clip.reversed
            ? Math.max(0, (media.duration || clip.duration) - (clip.trimStart + localT * effSpeed))
            : clip.trimStart + localT * effSpeed;
        if (Math.abs(media.currentTime - vidTime) > 0.09) {
          media.currentTime = Math.max(0, Math.min(media.duration || 100, vidTime));
        }
      }

      // Build CSS filter chain for Color Grading & VFX
      const lut = VIDEO_LUTS.find((l) => l.id === clip.color.lutId);
      const bright = 1 + (clip.color.brightness + clip.color.exposure * 0.8 + clip.portrait.faceBrighten * 0.3) / 100;
      const cont = 1 + (clip.color.contrast + clip.color.clarity * 0.4) / 100;
      const sat = Math.max(0, 1 + (clip.color.saturation + clip.color.vibrance * 0.6) / 100);
      const blurPx = clip.vfx.blur * 0.2 + clip.vfx.depthBokeh * 0.14 + clip.portrait.skinSmooth * 0.04;
      const sepia = Math.min(1, (clip.color.temperature > 0 ? clip.color.temperature * 0.004 : 0) + clip.vfx.vintage * 0.008 + clip.vfx.retro * 0.006);
      const hue = clip.color.tint * 0.7;

      const filters = [
        `brightness(${bright.toFixed(2)})`,
        `contrast(${cont.toFixed(2)})`,
        `saturate(${sat.toFixed(2)})`,
        blurPx > 0 ? `blur(${blurPx.toFixed(1)}px)` : '',
        sepia > 0 ? `sepia(${sepia.toFixed(2)})` : '',
        hue !== 0 ? `hue-rotate(${hue.toFixed(0)}deg)` : '',
        lut?.filter || '',
      ]
        .filter(Boolean)
        .join(' ');
      ctx.filter = filters || 'none';

      // Mask clipping
      if (clip.mask.type !== 'none') {
        ctx.beginPath();
        if (clip.mask.type === 'circle') {
          ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.38, 0, Math.PI * 2);
        } else if (clip.mask.type === 'rectangle') {
          ctx.rect(w * 0.12, h * 0.12, w * 0.76, h * 0.76);
        } else if (clip.mask.type === 'linear') {
          ctx.rect(0, 0, w * 0.55, h);
        }
        ctx.clip();
      }

      // Shake VFX
      const shakeX = clip.vfx.shake > 0 ? Math.sin(timeSec * 42) * clip.vfx.shake * 0.28 : 0;
      const shakeY = clip.vfx.shake > 0 ? Math.cos(timeSec * 37) * clip.vfx.shake * 0.28 : 0;

      // Ken Burns motion
      let kbScale = 1;
      let kbX = 0;
      if (clip.kenBurns === 'zoom-in') kbScale = 1 + progress * 0.14;
      if (clip.kenBurns === 'zoom-out') kbScale = 1.14 - progress * 0.14;
      if (clip.kenBurns === 'pan-left') { kbScale = 1.12; kbX = (0.5 - progress) * w * 0.08; }
      if (clip.kenBurns === 'pan-right') { kbScale = 1.12; kbX = (progress - 0.5) * w * 0.08; }

      ctx.translate(w / 2 + (kf.x / 100) * w + kbX + shakeX + (extraTransform?.tx || 0), h / 2 + (kf.y / 100) * h + shakeY + (extraTransform?.ty || 0));
      ctx.rotate(((kf.rotation + (extraTransform?.rot || 0)) * Math.PI) / 180);
      const scaleMul = (kf.scale / 100) * kbScale * (extraTransform?.sc || 1) * (clip.vfx.stabilize ? 1.08 : 1);
      ctx.scale(scaleMul, scaleMul);

      const mediaW = media instanceof HTMLVideoElement ? media.videoWidth || w : media.naturalWidth || w;
      const mediaH = media instanceof HTMLVideoElement ? media.videoHeight || h : media.naturalHeight || h;
      const cover = Math.max(w / mediaW, h / mediaH);
      const dw = mediaW * cover;
      const dh = mediaH * cover;

      // Chroma key / auto background removal using temp canvas when enabled
      if (clip.chromaKey.enabled || clip.autoBgRemove) {
        const tmp = document.createElement('canvas');
        tmp.width = Math.min(480, Math.round(dw));
        tmp.height = Math.min(360, Math.round(dh));
        const tCtx = tmp.getContext('2d');
        if (tCtx) {
          tCtx.drawImage(media, 0, 0, tmp.width, tmp.height);
          const idata = tCtx.getImageData(0, 0, tmp.width, tmp.height);
          const d = idata.data;
          const hex = clip.chromaKey.color.replace('#', '');
          const kr = clip.chromaKey.enabled ? parseInt(hex.slice(0, 2), 16) : d[0];
          const kg = clip.chromaKey.enabled ? parseInt(hex.slice(2, 4), 16) : d[1];
          const kb = clip.chromaKey.enabled ? parseInt(hex.slice(4, 6), 16) : d[2];
          const tol = (clip.chromaKey.enabled ? clip.chromaKey.tolerance : 35) * 3.2;
          for (let i = 0; i < d.length; i += 4) {
            const diff = Math.abs(d[i] - kr) + Math.abs(d[i + 1] - kg) + Math.abs(d[i + 2] - kb);
            if (diff < tol) d[i + 3] = 0;
          }
          tCtx.putImageData(idata, 0, 0);
          ctx.drawImage(tmp, -dw / 2, -dh / 2, dw, dh);
        }
      } else {
        ctx.drawImage(media, -dw / 2, -dh / 2, dw, dh);
      }

      ctx.restore();

      // Post-pass VFX overlays (VHS, Glitch, Particles, Rain, Snow, Fire, Smoke, Light Flare, Cinematic Bars, Vignette)
      const vfx = clip.vfx;
      if (vfx.vhs > 0) {
        ctx.save();
        ctx.fillStyle = `rgba(255,255,255,${(vfx.vhs / 100) * 0.09})`;
        for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2);
        ctx.restore();
      }
      if (vfx.glitch > 0 || vfx.chromaticAberration > 0) {
        ctx.save();
        const slices = Math.ceil((vfx.glitch + vfx.chromaticAberration) / 25);
        for (let s = 0; s < slices; s++) {
          const sy = ((Math.sin(timeSec * 19 + s * 7) * 0.5 + 0.5) * h) % h;
          ctx.fillStyle = s % 2 === 0 ? 'rgba(236, 72, 153, 0.18)' : 'rgba(34, 211, 238, 0.18)';
          ctx.fillRect(0, sy, w, 4 + (s % 5) * 2);
        }
        ctx.restore();
      }
      if (vfx.particles > 0 || vfx.snow > 0 || vfx.fire > 0) {
        ctx.save();
        const count = Math.round((vfx.particles + vfx.snow + vfx.fire) * 0.45);
        for (let p = 0; p < count; p++) {
          const px = ((Math.sin(p * 12.9898 + timeSec * 0.8) * 43758.5453) % 1 + 1) % 1 * w;
          const py = ((((p * 0.13 + timeSec * (vfx.fire > 0 ? -0.35 : 0.25)) % 1) + 1) % 1) * h;
          ctx.fillStyle =
            vfx.fire > 0
              ? 'rgba(251, 146, 60, 0.72)'
              : vfx.snow > 0
                ? 'rgba(255, 255, 255, 0.78)'
                : 'rgba(232, 121, 249, 0.65)';
          ctx.beginPath();
          ctx.arc(px, py, vfx.snow > 0 ? 3 : 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      if (vfx.rain > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
        ctx.lineWidth = 1.5;
        const drops = Math.round(vfx.rain * 0.6);
        for (let r = 0; r < drops; r++) {
          const rx = ((r * 73 + timeSec * 180) % w);
          const ry = ((r * 41 + timeSec * 620) % h);
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 4, ry + 18);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (vfx.lightning > 0 && Math.sin(timeSec * 17) > 0.92) {
        ctx.save();
        ctx.fillStyle = `rgba(224, 242, 254, ${(vfx.lightning / 100) * 0.55})`;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
      if (vfx.smoke > 0) {
        ctx.save();
        const sg = ctx.createRadialGradient(w * 0.5, h * 0.9, 10, w * 0.5, h * 0.7, w * 0.7);
        sg.addColorStop(0, `rgba(203, 213, 225, ${(vfx.smoke / 100) * 0.35})`);
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
      if (vfx.lightFlare > 0 || vfx.glow > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const fg = ctx.createRadialGradient(w * 0.78, h * 0.22, 4, w * 0.78, h * 0.22, w * 0.45);
        fg.addColorStop(0, `rgba(254, 240, 138, ${((vfx.lightFlare + vfx.glow) / 200) * 0.7})`);
        fg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = fg;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
      if (clip.color.vignette > 0) {
        ctx.save();
        const vg = ctx.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.72);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, `rgba(0,0,0,${(clip.color.vignette / 100) * 0.85})`);
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
      if (vfx.cinematicBars > 0) {
        const barH = Math.round((vfx.cinematicBars / 100) * h * 0.14);
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, w, barH);
        ctx.fillRect(0, h - barH, w, barH);
      }
    },
    [project.trackMuted]
  );

  // Render complete frame at timeSec (including V1 transitions, V2 overlays, T1 text)
  const renderFrameAt = useCallback(
    (canvas: HTMLCanvasElement, timeSec: number, previewDims?: {w: number; h: number}) => {
      const dims = previewDims || {w: 960, h: Math.round((960 * getDimensions(project.aspectRatio, project.resolution).h) / getDimensions(project.aspectRatio, project.resolution).w)};
      if (canvas.width !== dims.w || canvas.height !== dims.h) {
        canvas.width = dims.w;
        canvas.height = dims.h;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#05030a';
      ctx.fillRect(0, 0, dims.w, dims.h);

      const v1Clips = project.clips
        .filter((c) => c.track === 'V1')
        .sort((a, b) => a.startTime - b.startTime);

      // Find active V1 clip + possible outgoing transition into next V1 clip
      let drawnV1 = false;
      for (let i = 0; i < v1Clips.length; i++) {
        const curr = v1Clips[i];
        const next = v1Clips[i + 1];
        const currEnd = curr.startTime + curr.duration;

        if (
          curr.transitionOut &&
          next &&
          timeSec >= currEnd - curr.transitionOut.duration &&
          timeSec <= currEnd + 0.02
        ) {
          const tDur = curr.transitionOut.duration;
          let p = Math.max(0, Math.min(1, (timeSec - (currEnd - tDur)) / Math.max(0.05, tDur)));
          if (curr.transitionOut.curve === 'ease-in-out') p = p * p * (3 - 2 * p);
          if (curr.transitionOut.curve === 'bounce') p = Math.sin(p * Math.PI * 0.5);

          const tid = curr.transitionOut.id;
          if (tid === 'dip-black' || tid === 'dip-white') {
            if (p < 0.5) drawVisualClip(ctx, curr, timeSec, dims.w, dims.h, 1 - p * 2);
            else drawVisualClip(ctx, next, next.startTime + (p - 0.5) * 0.2, dims.w, dims.h, (p - 0.5) * 2);
            if (tid === 'dip-white') {
              ctx.fillStyle = `rgba(255,255,255,${1 - Math.abs(p - 0.5) * 2})`;
              ctx.fillRect(0, 0, dims.w, dims.h);
            }
          } else if (tid.startsWith('slide-') || tid === 'whip-pan') {
            drawVisualClip(ctx, curr, timeSec, dims.w, dims.h, 1, {
              tx: tid === 'slide-right' ? p * dims.w : tid === 'slide-up' || tid === 'slide-down' ? 0 : -p * dims.w,
              ty: tid === 'slide-up' ? -p * dims.h : tid === 'slide-down' ? p * dims.h : 0,
            });
            drawVisualClip(ctx, next, next.startTime, dims.w, dims.h, 1, {
              tx: tid === 'slide-right' ? (p - 1) * dims.w : tid === 'slide-up' || tid === 'slide-down' ? 0 : (1 - p) * dims.w,
              ty: tid === 'slide-up' ? (1 - p) * dims.h : tid === 'slide-down' ? (p - 1) * dims.h : 0,
            });
          } else if (tid === 'zoom-in' || tid === 'zoom-out' || tid === 'spin') {
            drawVisualClip(ctx, curr, timeSec, dims.w, dims.h, 1 - p, {
              sc: tid === 'zoom-in' ? 1 + p * 0.45 : tid === 'zoom-out' ? 1 - p * 0.35 : 1,
              rot: tid === 'spin' ? p * 45 : 0,
            });
            drawVisualClip(ctx, next, next.startTime, dims.w, dims.h, p, {
              sc: tid === 'zoom-in' ? 0.75 + p * 0.25 : tid === 'zoom-out' ? 1.3 - p * 0.3 : 1,
              rot: tid === 'spin' ? (p - 1) * 45 : 0,
            });
          } else if (tid === 'iris-circle' || tid === 'wipe-horiz' || tid === 'barn-door' || tid === 'diag-split' || tid === 'diamond') {
            drawVisualClip(ctx, curr, timeSec, dims.w, dims.h, 1);
            ctx.save();
            ctx.beginPath();
            if (tid === 'iris-circle') {
              ctx.arc(dims.w / 2, dims.h / 2, Math.max(dims.w, dims.h) * p, 0, Math.PI * 2);
            } else if (tid === 'wipe-horiz') {
              ctx.rect(0, 0, dims.w * p, dims.h);
            } else if (tid === 'barn-door') {
              ctx.rect(dims.w * (0.5 - p * 0.5), 0, dims.w * p, dims.h);
            } else {
              ctx.moveTo(0, 0);
              ctx.lineTo(dims.w * p * 2, 0);
              ctx.lineTo(0, dims.h * p * 2);
              ctx.closePath();
            }
            ctx.clip();
            drawVisualClip(ctx, next, next.startTime, dims.w, dims.h, 1);
            ctx.restore();
          } else {
            // fade / dissolve / light-flash / film-burn / 3d / glitch
            drawVisualClip(ctx, curr, timeSec, dims.w, dims.h, 1 - p);
            drawVisualClip(ctx, next, next.startTime, dims.w, dims.h, p, {
              tx: tid === 'glitch-tear' || tid === 'rgb-split' ? Math.sin(p * 40) * 18 : 0,
              sc: tid === 'flip-3d' || tid === 'cube-3d' ? 0.85 + Math.abs(p - 0.5) * 0.3 : 1,
            });
            if (tid === 'light-flash' || tid === 'film-burn') {
              ctx.fillStyle = tid === 'film-burn' ? `rgba(251,146,60,${Math.sin(p * Math.PI) * 0.5})` : `rgba(255,255,255,${Math.sin(p * Math.PI) * 0.7})`;
              ctx.fillRect(0, 0, dims.w, dims.h);
            }
          }
          drawnV1 = true;
          break;
        }

        if (timeSec >= curr.startTime && timeSec <= currEnd) {
          drawVisualClip(ctx, curr, timeSec, dims.w, dims.h);
          drawnV1 = true;
          break;
        }
      }

      // Draw V2 overlays & T1 titles/subtitles
      for (const clip of project.clips) {
        if ((clip.track === 'V2' || clip.track === 'T1') && timeSec >= clip.startTime && timeSec <= clip.startTime + clip.duration) {
          drawVisualClip(ctx, clip, timeSec, dims.w, dims.h);
        }
      }

      if (!drawnV1 && project.clips.every((c) => c.track !== 'V1')) {
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.font = '600 18px Plus Jakarta Sans, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Agrega clips desde Medios para comenzar', dims.w / 2, dims.h / 2);
      }

      // Live Scopes Drawing
      if (showScopes && scopeCanvasRef.current) {
        const sc = scopeCanvasRef.current;
        const sCtx = sc.getContext('2d');
        if (sCtx) {
          sCtx.fillStyle = '#07050f';
          sCtx.fillRect(0, 0, sc.width, sc.height);
          const sample = ctx.getImageData(0, 0, dims.w, dims.h).data;
          const rBins = new Array(64).fill(0);
          const gBins = new Array(64).fill(0);
          const bBins = new Array(64).fill(0);
          for (let i = 0; i < sample.length; i += 48) {
            rBins[sample[i] >> 2]++;
            gBins[sample[i + 1] >> 2]++;
            bBins[sample[i + 2] >> 2]++;
          }
          const maxB = Math.max(1, ...rBins, ...gBins, ...bBins);
          [
            {bins: rBins, color: '#f43f5e'},
            {bins: gBins, color: '#10b981'},
            {bins: bBins, color: '#38bdf8'},
          ].forEach(({bins, color}) => {
            sCtx.beginPath();
            sCtx.strokeStyle = color;
            sCtx.lineWidth = 1.5;
            bins.forEach((v, idx) => {
              const x = (idx / 63) * sc.width;
              const y = sc.height - (v / maxB) * (sc.height - 6);
              if (idx === 0) sCtx.moveTo(x, y);
              else sCtx.lineTo(x, y);
            });
            sCtx.stroke();
          });
        }
      }
    },
    [drawVisualClip, project.aspectRatio, project.clips, project.resolution, showScopes]
  );

  // Sync preview frame whenever currentTime or project changes
  useEffect(() => {
    if (previewCanvasRef.current) {
      renderFrameAt(previewCanvasRef.current, currentTime);
    }
  }, [currentTime, project, renderFrameAt, showScopes]);

  // Playback loop + audio sync
  useEffect(() => {
    if (!isPlaying) {
      audioElementsRef.current.forEach((a) => a.pause());
      return;
    }

    let last = performance.now();
    let rafId = 0;
    const step = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          setIsPlaying(false);
          return 0;
        }
        // Sync audio elements
        project.clips
          .filter((c) => c.kind === 'audio')
          .forEach((ac) => {
            const el = audioElementsRef.current.get(ac.id);
            if (!el) return;
            const muted = project.trackMuted[ac.track];
            if (!muted && next >= ac.startTime && next <= ac.startTime + ac.duration) {
              el.volume = Math.max(0, Math.min(1, ac.volume / 100));
              el.playbackRate = ac.speed;
              const targetT = ac.trimStart + (next - ac.startTime) * ac.speed;
              if (Math.abs(el.currentTime - targetT) > 0.25) el.currentTime = targetT;
              if (el.paused) el.play().catch(() => {});
            } else if (!el.paused) {
              el.pause();
            }
          });
        return next;
      });
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, project.clips, project.trackMuted, totalDuration]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === 's' || e.key === 'S') {
        handleSplitAtPlayhead();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Actions
  const handleSplitAtPlayhead = () => {
    if (!selectedClip) return;
    if (currentTime <= selectedClip.startTime + 0.1 || currentTime >= selectedClip.startTime + selectedClip.duration - 0.1) {
      notify(t('Coloca el cabezal dentro del clip para dividirlo', 'Move playhead inside clip to split'));
      return;
    }
    const splitOffset = currentTime - selectedClip.startTime;
    const leftClip: VideoClip = {...selectedClip, duration: Number(splitOffset.toFixed(2))};
    const rightClip: VideoClip = {
      ...selectedClip,
      id: `clip-${Date.now()}`,
      startTime: Number(currentTime.toFixed(2)),
      duration: Number((selectedClip.duration - splitOffset).toFixed(2)),
      trimStart: selectedClip.trimStart + splitOffset * selectedClip.speed,
    };
    commitProject((prev) => ({
      ...prev,
      clips: prev.clips.flatMap((c) => (c.id === selectedClip.id ? [leftClip, rightClip] : [c])),
    }));
    setSelectedClipId(rightClip.id);
    notify(t('Clip dividido', 'Clip split'));
  };

  const handleFreezeFrame = () => {
    if (!selectedClip || (selectedClip.kind !== 'video' && selectedClip.kind !== 'image')) return;
    const freeze: VideoClip = {
      ...selectedClip,
      id: `freeze-${Date.now()}`,
      title: `${selectedClip.title} (Congelado)`,
      startTime: Number((selectedClip.startTime + selectedClip.duration).toFixed(2)),
      duration: 2.5,
      freezeFrame: true,
      kenBurns: 'none',
    };
    commitProject((prev) => ({...prev, clips: [...prev.clips, freeze]}));
    setSelectedClipId(freeze.id);
    notify(t('Fotograma congelado creado', 'Freeze frame created'));
  };

  const handleImportMedia = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const url = String(reader.result);
        const endV1 = project.clips
          .filter((c) => c.track === 'V1')
          .reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
        const endA1 = project.clips
          .filter((c) => c.track === 'A1')
          .reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);

        if (file.type.startsWith('image/')) {
          const clip = createDefaultClip({
            id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            track: 'V1',
            kind: 'image',
            title: file.name.replace(/\.[^.]+$/, ''),
            src: url,
            startTime: endV1,
            duration: 4,
          });
          commitProject((prev) => ({...prev, clips: [...prev.clips, clip]}));
          setSelectedClipId(clip.id);
        } else if (file.type.startsWith('video/')) {
          const vid = document.createElement('video');
          vid.src = url;
          vid.onloadedmetadata = () => {
            const clip = createDefaultClip({
              id: `vid-${Date.now()}`,
              track: 'V1',
              kind: 'video',
              title: file.name.replace(/\.[^.]+$/, ''),
              src: url,
              startTime: endV1,
              duration: Math.min(30, Math.max(2, Number((vid.duration || 6).toFixed(2)))),
            });
            commitProject((prev) => ({...prev, clips: [...prev.clips, clip]}));
            setSelectedClipId(clip.id);
          };
        } else if (file.type.startsWith('audio/')) {
          const aud = new Audio(url);
          aud.onloadedmetadata = () => {
            const clip = createDefaultClip({
              id: `aud-${Date.now()}`,
              track: 'A1',
              kind: 'audio',
              title: file.name.replace(/\.[^.]+$/, ''),
              src: url,
              startTime: endA1,
              duration: Math.min(60, Math.max(2, Number((aud.duration || 8).toFixed(2)))),
            });
            commitProject((prev) => ({...prev, clips: [...prev.clips, clip]}));
            setSelectedClipId(clip.id);
          };
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
    notify(t('Archivo multimedia importado a la línea de tiempo', 'Media imported to timeline'));
  };

  const handleAddOfflineMusic = (preset: 'lofi' | 'epic' | 'urban' | 'ambient' | 'whoosh' | 'impact' | 'riser', label: string) => {
    const dur = preset === 'whoosh' || preset === 'impact' ? 2 : preset === 'riser' ? 3 : 8;
    const {dataUrl, beatTimes} = generateOfflineAudioWav(preset, dur);
    const track = preset === 'whoosh' || preset === 'impact' || preset === 'riser' ? 'A2' : 'A1';
    const clip = createDefaultClip({
      id: `gen-${Date.now()}`,
      track,
      kind: 'audio',
      title: label,
      src: dataUrl,
      startTime: track === 'A2' ? currentTime : 0,
      duration: dur,
      volume: 82,
    });
    commitProject((prev) => ({
      ...prev,
      clips: [...prev.clips, clip],
      beatMarkers: beatTimes.length > 0 ? beatTimes : prev.beatMarkers,
    }));
    setSelectedClipId(clip.id);
    notify(t(`${label} añadido a pista ${track}`, `${label} added to ${track}`));
  };

  const handleDetectBeats = async () => {
    const audioClip = project.clips.find((c) => c.kind === 'audio' && c.src);
    if (!audioClip?.src) {
      notify(t('Agrega una pista de audio primero', 'Add an audio track first'));
      return;
    }
    const beats = await detectBeatsFromAudioUrl(audioClip.src);
    commitProject((prev) => ({...prev, beatMarkers: beats}));
    notify(t(`${beats.length} golpes rítmicos detectados`, `${beats.length} beats detected`));
  };

  const handleToggleMicRecord = async () => {
    if (isRecordingMic && micRecorderRef.current) {
      micRecorderRef.current.stop();
      setIsRecordingMic(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      const recStart = currentTime;
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunks, {type: 'audio/webm'});
        const reader = new FileReader();
        reader.onload = () => {
          const clip = createDefaultClip({
            id: `mic-${Date.now()}`,
            track: 'A2',
            kind: 'audio',
            title: t('Voz Grabada', 'Recorded Voice'),
            src: String(reader.result),
            startTime: recStart,
            duration: 5,
            volume: 100,
          });
          commitProject((prev) => ({...prev, clips: [...prev.clips, clip]}));
          notify(t('Grabación de voz añadida a pista A2', 'Voiceover added to A2'));
        };
        reader.readAsDataURL(blob);
      };
      micRecorderRef.current = rec;
      rec.start();
      setIsRecordingMic(true);
    } catch {
      notify(t('Permiso de micrófono no disponible', 'Microphone permission unavailable'));
    }
  };

  const handleSpeakAndAddTTS = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(ttsInput);
      utter.lang = 'es-MX';
      window.speechSynthesis.speak(utter);
    }
    const synth = generateOfflineAudioWav('ambient', Math.max(2.5, Math.min(8, ttsInput.length * 0.08)));
    const subClip = createDefaultClip({
      id: `tts-sub-${Date.now()}`,
      track: 'T1',
      kind: 'text',
      title: 'Voz Narrada / Subtítulo',
      startTime: currentTime,
      duration: 3.5,
      textContent: ttsInput,
      fontSize: 30,
      textColor: '#ffffff',
      strokeColor: '#000000',
      y: 34,
      textAnim: 'fade',
    });
    const audClip = createDefaultClip({
      id: `tts-aud-${Date.now()}`,
      track: 'A2',
      kind: 'audio',
      title: 'Locución Sintética',
      src: synth.dataUrl,
      startTime: currentTime,
      duration: 3.5,
      volume: 65,
    });
    commitProject((prev) => ({...prev, clips: [...prev.clips, subClip, audClip]}));
    notify(t('Voz sintética y subtítulo añadidos', 'Synthetic voice & subtitle added'));
  };

  const handleApplyTemplate = (tplId: string) => {
    const base = createStarterProject();
    if (tplId === 'reels') {
      base.name = 'Reels Dinámico 9:16';
      base.aspectRatio = '9:16';
      base.clips[3].textContent = 'Momento Inolvidable';
      base.clips[0].transitionOut = {id: 'whip-pan', duration: 0.45, direction: 'left', intensity: 95, curve: 'ease-in-out'};
    } else if (tplId === 'wedding') {
      base.name = 'Boda y XV Años Cine';
      base.aspectRatio = '16:9';
      base.clips.forEach((c) => {
        c.color.lutId = 'golden';
        c.vfx.lightFlare = 28;
      });
      base.clips[3].textContent = 'Nuestra Historia de Amor';
    } else if (tplId === 'product') {
      base.name = 'Anuncio Comercial';
      base.aspectRatio = '1:1';
      base.clips[0].transitionOut = {id: 'glitch-tear', duration: 0.5, direction: 'in', intensity: 90, curve: 'bounce'};
      base.clips[3].textContent = 'NUEVA COLECCIÓN';
    }
    setProject(base);
    setSelectedClipId(base.clips[0].id);
    setCurrentTime(0);
    notify(t(`Plantilla "${base.name}" cargada`, `Template "${base.name}" loaded`));
  };

  const applyResolutionSelection = (resId: ResolutionId) => {
    const tier = VIDEO_QUALITY_TIERS.find((q) => q.id === resId);
    commitProject((p) => ({...p, resolution: resId}));
    if (tier) {
      setExportBitrateMbps(tier.recommendedBitrateMbps);
      setExportSpatial8D(Boolean(tier.is8D));
    }
  };

  const handleRealVideoExport = async () => {
    setIsExporting(true);
    setExportProgress(0);
    const dims = getDimensions(project.aspectRatio, project.resolution);
    const is8DMode = exportSpatial8D || project.resolution === '8k-8d';

    const mime =
      exportFormat === 'mp4' && MediaRecorder.isTypeSupported('video/mp4')
        ? 'video/mp4'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
          ? 'video/webm;codecs=vp9'
          : 'video/webm';

    // Try full native resolution (up to 6K/8K); gracefully step down only if hardware encoder rejects
    const maxTargets = [Math.max(dims.w, dims.h), 3840, 2560, 1920];
    const outCanvas = document.createElement('canvas');
    let recorder: MediaRecorder | null = null;
    let exportAudioCtx: AudioContext | null = null;
    let panInterval: number | null = null;

    // Optional real Web Audio mixing + 8D spatial 360 panning for timeline audio clips
    const activeAudioClips = project.clips.filter(
      (c) => c.kind === 'audio' && c.src && !project.trackMuted[c.track]
    );
    let audioTracks: MediaStreamTrack[] = [];
    if (activeAudioClips.length > 0) {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
        exportAudioCtx = new AudioCtx();
        const dest = exportAudioCtx.createMediaStreamDestination();
        const masterGain = exportAudioCtx.createGain();
        masterGain.gain.value = 1;

        if (is8DMode) {
          const panner = exportAudioCtx.createStereoPanner();
          const delay = exportAudioCtx.createDelay(0.5);
          delay.delayTime.value = 0.045;
          const wetGain = exportAudioCtx.createGain();
          wetGain.gain.value = 0.28;

          masterGain.connect(panner);
          masterGain.connect(delay);
          delay.connect(wetGain);
          wetGain.connect(panner);
          panner.connect(dest);

          const startMs = performance.now();
          panInterval = window.setInterval(() => {
            if (!exportAudioCtx) return;
            const elapsed = (performance.now() - startMs) / 1000;
            // Smooth 8D 360-degree binaural pan sweep
            panner.pan.setValueAtTime(Math.sin(elapsed * 1.15), exportAudioCtx.currentTime);
          }, 50);
        } else {
          masterGain.connect(dest);
        }

        for (const ac of activeAudioClips) {
          if (!ac.src) continue;
          const resp = await fetch(ac.src);
          const arr = await resp.arrayBuffer();
          const buf = await exportAudioCtx.decodeAudioData(arr);
          const srcNode = exportAudioCtx.createBufferSource();
          srcNode.buffer = buf;
          srcNode.playbackRate.value = ac.speed || 1;
          const clipGain = exportAudioCtx.createGain();
          clipGain.gain.value = Math.max(0, Math.min(1, ac.volume / 100));
          srcNode.connect(clipGain);
          clipGain.connect(masterGain);
          srcNode.start(exportAudioCtx.currentTime + ac.startTime, ac.trimStart, ac.duration);
        }
        audioTracks = dest.stream.getAudioTracks();
      } catch {
        // Fallback to video-only stream if audio decode fails
        audioTracks = [];
      }
    }

    for (const limit of maxTargets) {
      const ratioScale = Math.min(1, limit / Math.max(dims.w, dims.h));
      outCanvas.width = Math.max(2, Math.round((dims.w * ratioScale) / 2) * 2);
      outCanvas.height = Math.max(2, Math.round((dims.h * ratioScale) / 2) * 2);
      renderFrameAt(outCanvas, 0, {w: outCanvas.width, h: outCanvas.height});
      try {
        const videoStream = outCanvas.captureStream(project.fps);
        const combined = new MediaStream([...videoStream.getVideoTracks(), ...audioTracks]);
        const candidate = new MediaRecorder(combined, {
          mimeType: mime,
          videoBitsPerSecond: exportBitrateMbps * 1_000_000,
        });
        candidate.start();
        recorder = candidate;
        break;
      } catch {
        // Hardware encoder rejected this dimension, try next lower limit
      }
    }

    if (!recorder) {
      if (panInterval) clearInterval(panInterval);
      exportAudioCtx?.close().catch(() => {});
      setIsExporting(false);
      notify(t('Tu navegador no pudo iniciar el renderizado de video', 'Browser could not start video recorder'));
      return;
    }

    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };

    const qualityBadge = is8DMode && project.resolution !== '8k-8d'
      ? `${project.resolution}-8D`
      : project.resolution;

    recorder.onstop = () => {
      if (panInterval) clearInterval(panInterval);
      exportAudioCtx?.close().catch(() => {});

      const ext = mime.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunks, {type: mime});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.name.replace(/\s+/g, '-').toLowerCase()}-${qualityBadge}.${ext}`;
      a.click();
      URL.revokeObjectURL(url);

      // Save thumbnail snapshot to Library
      renderFrameAt(outCanvas, 0.5, {w: Math.min(1280, outCanvas.width), h: Math.min(1280, outCanvas.height)});
      const thumb = outCanvas.toDataURL('image/jpeg', 0.85);
      addToLibrary({
        id: `vid-exp-${Date.now()}`,
        title: `${project.name} (${qualityBadge.toUpperCase()})`,
        kind: 'video',
        dataUrl: thumb,
        thumbnailUrl: thumb,
        width: dims.w,
        height: dims.h,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        folder: 'Videos Exportados',
        favorite: false,
      });

      setIsExporting(false);
      setShowExportModal(false);
      notify(
        t(
          `Video exportado en ${qualityBadge.toUpperCase()} (${outCanvas.width}×${outCanvas.height} · ${project.fps}fps) sin marca de agua`,
          `Video exported in ${qualityBadge.toUpperCase()} without watermark`
        )
      );
    };

    const totalFrames = Math.max(12, Math.round(totalDuration * Math.min(30, project.fps)));
    const dt = totalDuration / totalFrames;

    for (let f = 0; f <= totalFrames; f++) {
      const tSec = f * dt;
      renderFrameAt(outCanvas, tSec, {w: outCanvas.width, h: outCanvas.height});
      setExportProgress(Math.round((f / totalFrames) * 100));
      await new Promise((r) => setTimeout(r, 1000 / Math.min(30, project.fps)));
    }
    recorder.stop();
  };

  const handleExportSnapshot = () => {
    if (!previewCanvasRef.current) return;
    const url = previewCanvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name}-frame-${currentTime.toFixed(1)}s.png`;
    a.click();
    notify(t('Fotograma exportado en PNG', 'Frame exported as PNG'));
  };

  const handleExportAudioOnly = () => {
    const aClip = project.clips.find((c) => c.kind === 'audio' && c.src);
    if (!aClip?.src) {
      notify(t('No hay pista de audio en el proyecto', 'No audio clip in project'));
      return;
    }
    const a = document.createElement('a');
    a.href = aClip.src;
    a.download = `${project.name}-audio.wav`;
    a.click();
    notify(t('Audio exportado', 'Audio exported'));
  };

  const formatTimecode = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const f = Math.floor((sec % 1) * project.fps);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
  };

  const v1ClipsSorted = useMemo(
    () => project.clips.filter((c) => c.track === 'V1').sort((a, b) => a.startTime - b.startTime),
    [project.clips]
  );

  const inspectorTabs: Array<{id: VideoInspectorTab; label: string; icon: React.ComponentType<{className?: string}>}> = [
    {id: 'medios', label: t('Medios', 'Media'), icon: Film},
    {id: 'color', label: t('Color', 'Color'), icon: Palette},
    {id: 'transiciones', label: t('Transiciones', 'Transitions'), icon: Zap},
    {id: 'efectos', label: t('Efectos VFX', 'VFX'), icon: Sparkles},
    {id: 'capas', label: t('Capas/KF', 'Layers/KF'), icon: Sliders},
    {id: 'retrato', label: t('Retrato/IA', 'Portrait/AI'), icon: Wand2},
    {id: 'audio', label: t('Audio/Música', 'Audio/Music'), icon: Music},
    {id: 'texto', label: t('Texto/Subs', 'Text/Subs'), icon: Type},
  ];

  const tracksOrder: VideoClip['track'][] = ['T1', 'V2', 'V1', 'A1', 'A2'];

  const filteredTransitions =
    transitionCategory === 'Todas'
      ? VIDEO_TRANSITIONS
      : VIDEO_TRANSITIONS.filter((tr) => tr.category === transitionCategory);

  return (
    <div className="space-y-3">
      {/* Top Project & Format Bar */}
      <div
        className="rounded-2xl border p-3 flex flex-wrap items-center justify-between gap-2"
        style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}
      >
        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="text"
            value={project.name}
            onChange={(e) => commitProject((p) => ({...p, name: e.target.value}), false)}
            className="px-3 py-1.5 rounded-xl border bg-transparent text-sm font-bold w-44 sm:w-52 outline-none"
            style={{borderColor: 'var(--studio-border)'}}
          />
          <select
            value={project.aspectRatio}
            onChange={(e) => commitProject((p) => ({...p, aspectRatio: e.target.value as AspectRatioId}))}
            className="px-2.5 py-1.5 rounded-xl border bg-black/30 text-xs font-semibold"
            style={{borderColor: 'var(--studio-border)'}}
          >
            <option value="16:9">16:9 Horizontal</option>
            <option value="9:16">9:16 Vertical Reels</option>
            <option value="1:1">1:1 Cuadrado</option>
            <option value="4:5">4:5 Retrato</option>
            <option value="21:9">21:9 Cine</option>
          </select>
          <select
            value={project.resolution}
            onChange={(e) => applyResolutionSelection(e.target.value as ResolutionId)}
            className="px-2.5 py-1.5 rounded-xl border bg-black/30 text-xs font-semibold"
            style={{borderColor: 'var(--studio-border)'}}
          >
            {VIDEO_QUALITY_TIERS.map((q) => (
              <option key={q.id} value={q.id}>
                {q.label}
              </option>
            ))}
          </select>
          <select
            value={project.fps}
            onChange={(e) => commitProject((p) => ({...p, fps: Number(e.target.value) as VideoProject['fps']}))}
            className="px-2.5 py-1.5 rounded-xl border bg-black/30 text-xs font-semibold"
            style={{borderColor: 'var(--studio-border)'}}
          >
            {[24, 25, 30, 50, 60].map((fps) => (
              <option key={fps} value={fps}>{fps} FPS</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className="min-h-[36px] min-w-[36px] rounded-xl border flex items-center justify-center disabled:opacity-40 cursor-pointer"
            style={{borderColor: 'var(--studio-border)'}}
            title={t('Deshacer', 'Undo')}
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            className="min-h-[36px] min-w-[36px] rounded-xl border flex items-center justify-center disabled:opacity-40 cursor-pointer"
            style={{borderColor: 'var(--studio-border)'}}
            title={t('Rehacer', 'Redo')}
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              loadSavedProjects();
              setShowProjectManager(true);
            }}
            className="min-h-[36px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            style={{borderColor: 'var(--studio-border)'}}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>{t('Proyectos', 'Projects')}</span>
          </button>
          <button
            onClick={() => mediaInputRef.current?.click()}
            className="min-h-[36px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            style={{borderColor: 'var(--studio-border)'}}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{t('Importar', 'Import')}</span>
          </button>
          <input
            ref={mediaInputRef}
            type="file"
            multiple
            accept="video/*,image/*,audio/*"
            onChange={handleImportMedia}
            className="hidden"
          />
          <button
            onClick={() => setShowExportModal(true)}
            className="min-h-[36px] px-4 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
            style={{background: 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))'}}
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('Exportar 4K', 'Export 4K')}</span>
          </button>
        </div>
      </div>

      {/* Preview + Inspector Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left: Real-Time Preview + Transport + Scopes */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <div
            className="relative rounded-2xl border p-3 flex flex-col items-center justify-center min-h-[280px] sm:min-h-[340px]"
            style={{backgroundColor: 'var(--studio-sidebar)', borderColor: 'var(--studio-border)'}}
          >
            <canvas
              ref={previewCanvasRef}
              className="max-w-full max-h-[340px] object-contain rounded-xl shadow-2xl bg-black"
            />
            {showScopes && (
              <div className="absolute top-4 right-4 rounded-xl border p-2 backdrop-blur-md" style={{backgroundColor: 'rgba(10,6,22,0.86)', borderColor: 'var(--studio-border)'}}>
                <div className="text-[10px] font-semibold mb-1 text-slate-300">RGB Parade / Histograma</div>
                <canvas ref={scopeCanvasRef} width={160} height={64} className="rounded" />
              </div>
            )}

            {/* Playback Transport Bar */}
            <div className="w-full mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setCurrentTime(0)}
                  className="min-h-[36px] min-w-[36px] rounded-xl border flex items-center justify-center cursor-pointer"
                  style={{borderColor: 'var(--studio-border)'}}
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setIsPlaying((p) => !p)}
                  className="min-h-[38px] px-4 rounded-xl text-white flex items-center gap-1.5 text-xs font-bold cursor-pointer"
                  style={{background: 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))'}}
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-white" />}
                  <span>{isPlaying ? t('Pausar', 'Pause') : t('Reproducir', 'Play')}</span>
                </button>
                <button
                  onClick={() => setCurrentTime((tSec) => Math.min(totalDuration, tSec + 1 / project.fps))}
                  className="min-h-[36px] min-w-[36px] rounded-xl border flex items-center justify-center cursor-pointer"
                  style={{borderColor: 'var(--studio-border)'}}
                  title="+1 Fotograma"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>

              <div className="font-mono-num text-xs font-semibold px-3 py-1.5 rounded-xl border" style={{borderColor: 'var(--studio-border)', backgroundColor: 'var(--studio-card)'}}>
                {formatTimecode(currentTime)} / {formatTimecode(totalDuration)}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setShowScopes((s) => !s)}
                  className="min-h-[36px] px-2.5 rounded-xl border text-xs flex items-center gap-1 cursor-pointer"
                  style={{
                    borderColor: showScopes ? 'var(--studio-accent)' : 'var(--studio-border)',
                    backgroundColor: showScopes ? 'var(--studio-elevated)' : 'transparent',
                  }}
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>Scopes</span>
                </button>
                <button
                  onClick={handleExportSnapshot}
                  className="min-h-[36px] px-2.5 rounded-xl border text-xs flex items-center gap-1 cursor-pointer"
                  style={{borderColor: 'var(--studio-border)'}}
                  title={t('Guardar fotograma PNG', 'Save frame PNG')}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: 8-Tab Pro Inspector */}
        <div
          className="lg:col-span-5 rounded-2xl border p-3 flex flex-col gap-3 max-h-[450px]"
          style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}
        >
          {/* Inspector Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {inspectorTabs.map((tb) => {
              const Icon = tb.icon;
              const active = activeTab === tb.id;
              return (
                <button
                  key={tb.id}
                  onClick={() => setActiveTab(tb.id)}
                  className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1 shrink-0 whitespace-nowrap cursor-pointer"
                  style={{
                    background: active
                      ? 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))'
                      : 'var(--studio-elevated)',
                    color: active ? '#ffffff' : 'var(--studio-text)',
                  }}
                >
                  <Icon className="w-3 h-3" />
                  <span>{tb.label}</span>
                </button>
              );
            })}
          </div>

          {/* Inspector Scroll Body */}
          <div className="flex-1 overflow-y-auto pr-1 space-y-3 text-xs">
            {activeTab === 'medios' && (
              <div className="space-y-3">
                <div className="font-bold">{t('Plantillas Editables Rápidas', 'Editable Templates')}</div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {id: 'reels', label: 'Reels 9:16'},
                    {id: 'wedding', label: 'Boda / XV Años'},
                    {id: 'product', label: 'Comercial 1:1'},
                  ].map((tpl) => (
                    <button
                      key={tpl.id}
                      onClick={() => handleApplyTemplate(tpl.id)}
                      className="p-2 rounded-xl border font-semibold hover:brightness-110 cursor-pointer"
                      style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
                <div className="font-bold pt-1">{t('Agregar Escenas y Gráficos', 'Add Scenes & Graphics')}</div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    {title: 'Costa Cine', src: STUDIO_ASSETS.videoCinema},
                    {title: 'Retrato Dorado', src: STUDIO_ASSETS.portraitSample},
                    {title: 'Lago Alpino', src: STUDIO_ASSETS.natureSample},
                    {title: 'Ilustración', src: STUDIO_ASSETS.animeSample},
                  ].map((sample) => (
                    <button
                      key={sample.title}
                      onClick={() => {
                        const endV1 = v1ClipsSorted.reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
                        const nc = createDefaultClip({
                          id: `smp-${Date.now()}`,
                          track: 'V1',
                          kind: 'image',
                          title: sample.title,
                          src: sample.src,
                          startTime: endV1,
                          duration: 4,
                        });
                        commitProject((p) => ({...p, clips: [...p.clips, nc]}));
                        setSelectedClipId(nc.id);
                      }}
                      className="p-1.5 rounded-xl border flex items-center gap-2 hover:brightness-110 cursor-pointer"
                      style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}
                    >
                      <img src={sample.src} alt={sample.title} className="w-10 h-8 rounded object-cover" />
                      <span className="font-medium truncate">+ {sample.title}</span>
                    </button>
                  ))}
                </div>
                <div className="font-bold pt-1">{t('Velocidad, Speed Ramp y Clip', 'Speed, Speed Ramp & Clip')}</div>
                {selectedClip && (
                  <div className="space-y-2 p-2.5 rounded-xl border" style={{borderColor: 'var(--studio-border)', backgroundColor: 'var(--studio-elevated)'}}>
                    <div className="flex items-center justify-between">
                      <span>{t('Velocidad', 'Speed')}: {selectedClip.speed}x</span>
                      <button
                        onClick={() => updateSelectedClip({reversed: !selectedClip.reversed})}
                        className="px-2 py-1 rounded-lg border text-[11px] cursor-pointer"
                        style={{
                          borderColor: 'var(--studio-border)',
                          backgroundColor: selectedClip.reversed ? 'var(--studio-accent)' : 'transparent',
                        }}
                      >
                        <RotateCcw className="w-3 h-3 inline mr-1" />
                        {t('Reversa', 'Reverse')}
                      </button>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={4}
                      step={0.1}
                      value={selectedClip.speed}
                      onChange={(e) => updateSelectedClip({speed: Number(e.target.value)})}
                      className="w-full studio-slider"
                    />
                    <select
                      value={selectedClip.speedRamp}
                      onChange={(e) => updateSelectedClip({speedRamp: e.target.value as VideoClip['speedRamp']})}
                      className="w-full px-2 py-1.5 rounded-lg border bg-black/30"
                      style={{borderColor: 'var(--studio-border)'}}
                    >
                      <option value="none">Speed Ramp: Ninguno</option>
                      <option value="hero">Speed Ramp: Hero Moment</option>
                      <option value="montage">Speed Ramp: Montaje Progresivo</option>
                      <option value="bullet">Speed Ramp: Bullet Time</option>
                    </select>
                    <select
                      value={selectedClip.kenBurns}
                      onChange={(e) => updateSelectedClip({kenBurns: e.target.value as VideoClip['kenBurns']})}
                      className="w-full px-2 py-1.5 rounded-lg border bg-black/30"
                      style={{borderColor: 'var(--studio-border)'}}
                    >
                      <option value="none">Ken Burns (Foto): Estático</option>
                      <option value="zoom-in">Ken Burns: Zoom Acercar</option>
                      <option value="zoom-out">Ken Burns: Zoom Alejar</option>
                      <option value="pan-left">Ken Burns: Paneo Izquierda</option>
                      <option value="pan-right">Ken Burns: Paneo Derecha</option>
                    </select>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'color' && selectedClip && (
              <div className="space-y-3">
                <div className="font-bold">{t('Perfiles LUT Cinematográficos', 'Cinematic LUT Profiles')}</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {VIDEO_LUTS.map((lut) => (
                    <button
                      key={lut.id}
                      onClick={() => updateSelectedClip({color: {...selectedClip.color, lutId: lut.id}})}
                      className="p-2 rounded-xl border text-left font-medium cursor-pointer"
                      style={{
                        backgroundColor: selectedClip.color.lutId === lut.id ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                        borderColor: 'var(--studio-border)',
                      }}
                    >
                      {lut.name}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {([
                    ['wheelShadows', t('Sombras', 'Shadows')],
                    ['wheelMidtones', t('Medios', 'Midtones')],
                    ['wheelHighlights', t('Luces', 'Highlights')],
                  ] as const).map(([key, lbl]) => (
                    <div key={key} className="p-2 rounded-xl border text-center" style={{borderColor: 'var(--studio-border)', backgroundColor: 'var(--studio-elevated)'}}>
                      <div className="text-[11px] mb-1">{lbl}</div>
                      <input
                        type="color"
                        value={selectedClip.color[key]}
                        onChange={(e) => updateSelectedClip({color: {...selectedClip.color, [key]: e.target.value}})}
                        className="w-10 h-8 rounded cursor-pointer bg-transparent"
                      />
                    </div>
                  ))}
                </div>
                {([
                  ['exposure', t('Exposición', 'Exposure')],
                  ['brightness', t('Brillo', 'Brightness')],
                  ['contrast', t('Contraste', 'Contrast')],
                  ['temperature', t('Temperatura', 'Temperature')],
                  ['tint', t('Matiz', 'Tint')],
                  ['saturation', t('Saturación', 'Saturation')],
                  ['vibrance', t('Intensidad', 'Vibrance')],
                  ['vignette', t('Viñeta', 'Vignette')],
                ] as const).map(([field, label]) => (
                  <div key={field}>
                    <div className="flex justify-between mb-0.5">
                      <span>{label}</span>
                      <span className="font-mono-num">{selectedClip.color[field]}</span>
                    </div>
                    <input
                      type="range"
                      min={field === 'vignette' ? 0 : -60}
                      max={field === 'vignette' ? 100 : 60}
                      value={selectedClip.color[field]}
                      onChange={(e) =>
                        updateSelectedClip({color: {...selectedClip.color, [field]: Number(e.target.value)}})
                      }
                      className="w-full studio-slider"
                    />
                  </div>
                ))}
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setSavedColorPresets((p) => [...p, {name: `Estilo ${p.length + 1}`, color: selectedClip.color}]);
                      notify(t('Estilo de color guardado', 'Color grade saved'));
                    }}
                    className="flex-1 py-2 rounded-xl border font-semibold cursor-pointer"
                    style={{borderColor: 'var(--studio-border)'}}
                  >
                    + {t('Guardar Color', 'Save Grade')}
                  </button>
                  <button
                    onClick={() => {
                      commitProject((p) => ({
                        ...p,
                        clips: p.clips.map((c) => (c.track === 'V1' ? {...c, color: {...selectedClip.color}} : c)),
                      }));
                      notify(t('Color igualado en todos los clips', 'Color matched across clips'));
                    }}
                    className="flex-1 py-2 rounded-xl font-semibold text-white cursor-pointer"
                    style={{backgroundColor: 'var(--studio-accent)'}}
                  >
                    {t('Igualar Clips', 'Match Clips')}
                  </button>
                </div>
                {savedColorPresets.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {savedColorPresets.map((cp, idx) => (
                      <button
                        key={idx}
                        onClick={() => updateSelectedClip({color: {...cp.color}})}
                        className="px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer"
                        style={{borderColor: 'var(--studio-border)'}}
                      >
                        {cp.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'transiciones' && (
              <div className="space-y-3">
                <div className="flex items-center gap-1 overflow-x-auto pb-1">
                  {(['Todas', 'Cine', 'Movimiento', 'Máscaras', '3D & Glitch'] as const).map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setTransitionCategory(cat)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer"
                      style={{
                        backgroundColor: transitionCategory === cat ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                      }}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {selectedClip && (
                  <div className="p-2.5 rounded-xl border space-y-2" style={{borderColor: 'var(--studio-border)', backgroundColor: 'var(--studio-elevated)'}}>
                    <div className="flex justify-between">
                      <span>{t('Duración de Transición', 'Transition Duration')}</span>
                      <span className="font-mono-num">{selectedClip.transitionOut?.duration ?? 0.8}s</span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={2.5}
                      step={0.1}
                      value={selectedClip.transitionOut?.duration ?? 0.8}
                      onChange={(e) => {
                        const base: TransitionConfig = selectedClip.transitionOut || {
                          id: 'fade',
                          duration: 0.8,
                          direction: 'left',
                          intensity: 80,
                          curve: 'ease-in-out',
                        };
                        updateSelectedClip({transitionOut: {...base, duration: Number(e.target.value)}});
                      }}
                      className="w-full studio-slider"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => {
                          const tr = selectedClip.transitionOut || {id: 'fade', duration: 0.8, direction: 'left' as const, intensity: 85, curve: 'ease-in-out' as const};
                          commitProject((p) => ({
                            ...p,
                            clips: p.clips.map((c) => (c.track === 'V1' ? {...c, transitionOut: {...tr}} : c)),
                          }));
                          notify(t('Transición aplicada a todos los clips', 'Transition applied to all clips'));
                        }}
                        className="py-1.5 rounded-lg border font-semibold cursor-pointer"
                        style={{borderColor: 'var(--studio-border)'}}
                      >
                        {t('Aplicar a todos', 'Apply to all')}
                      </button>
                      <button
                        onClick={() => {
                          commitProject((p) => ({
                            ...p,
                            clips: p.clips.map((c, idx) =>
                              c.track === 'V1'
                                ? {
                                    ...c,
                                    transitionOut: {
                                      id: VIDEO_TRANSITIONS[idx % VIDEO_TRANSITIONS.length].id,
                                      duration: 0.5,
                                      direction: 'left',
                                      intensity: 90,
                                      curve: 'bounce',
                                    },
                                  }
                                : c
                            ),
                          }));
                          notify(t('Transiciones variadas al ritmo musical', 'Beat-synced transitions applied'));
                        }}
                        className="py-1.5 rounded-lg font-semibold text-white cursor-pointer"
                        style={{backgroundColor: 'var(--studio-accent-2)'}}
                      >
                        {t('Ritmo Musical', 'Sync to Beats')}
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5">
                  {filteredTransitions.map((tr) => {
                    const active = selectedClip?.transitionOut?.id === tr.id;
                    return (
                      <button
                        key={tr.id}
                        onClick={() => {
                          if (!selectedClip) return;
                          updateSelectedClip({
                            transitionOut: {
                              id: tr.id,
                              duration: selectedClip.transitionOut?.duration || 0.8,
                              direction: 'left',
                              intensity: 85,
                              curve: 'ease-in-out',
                            },
                          });
                          setCurrentTime(Math.max(0, selectedClip.startTime + selectedClip.duration - 0.6));
                        }}
                        className="p-2 rounded-xl border text-left hover:brightness-110 cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                          borderColor: 'var(--studio-border)',
                        }}
                      >
                        <div className="font-semibold truncate">{tr.name}</div>
                        <div className="text-[10px] opacity-75">{tr.category}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === 'efectos' && selectedClip && (
              <div className="space-y-2.5">
                <div className="font-bold">{t('Efectos Visuales (VFX)', 'Visual Effects (VFX)')}</div>
                {([
                  ['blur', t('Desenfoque', 'Blur')],
                  ['depthBokeh', t('Profundidad / Bokeh', 'Depth Blur')],
                  ['vhs', 'Efecto VHS / Retro'],
                  ['vintage', t('Cámara Antigua', 'Vintage Camera')],
                  ['lightFlare', t('Destello de Luz', 'Light Flare')],
                  ['glow', t('Resplandor / Glow', 'Bloom Glow')],
                  ['particles', t('Partículas Mágicas', 'Particles')],
                  ['fire', t('Chispas / Fuego', 'Fire Embers')],
                  ['rain', t('Lluvia Cinematográfica', 'Rain')],
                  ['snow', t('Nieve', 'Snowfall')],
                  ['smoke', t('Humo / Atmósfera', 'Smoke Haze')],
                  ['lightning', t('Relámpagos', 'Lightning')],
                  ['glitch', 'Glitch Digital'],
                  ['chromaticAberration', t('Aberración Cromática', 'Chromatic Aberration')],
                  ['shake', t('Vibración de Cámara', 'Camera Shake')],
                  ['cinematicBars', t('Barras Cine 2.39:1', 'Cinema Bars')],
                ] as const).map(([key, label]) => (
                  <div key={key}>
                    <div className="flex justify-between">
                      <span>{label}</span>
                      <span className="font-mono-num">{selectedClip.vfx[key]}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={selectedClip.vfx[key]}
                      onChange={(e) =>
                        updateSelectedClip({vfx: {...selectedClip.vfx, [key]: Number(e.target.value)}})
                      }
                      className="w-full studio-slider"
                    />
                  </div>
                ))}
                <label className="flex items-center justify-between p-2 rounded-xl border cursor-pointer" style={{borderColor: 'var(--studio-border)'}}>
                  <span>{t('Estabilización de Video', 'Video Stabilization')}</span>
                  <input
                    type="checkbox"
                    checked={selectedClip.vfx.stabilize}
                    onChange={(e) =>
                      updateSelectedClip({vfx: {...selectedClip.vfx, stabilize: e.target.checked}})
                    }
                  />
                </label>
              </div>
            )}

            {activeTab === 'capas' && selectedClip && (
              <div className="space-y-3">
                <div className="font-bold">{t('Transformación y Fotogramas Clave', 'Transform & Keyframes')}</div>
                {([
                  ['x', 'Posición X %', -50, 50],
                  ['y', 'Posición Y %', -50, 50],
                  ['scale', 'Escala %', 20, 220],
                  ['rotation', 'Rotación °', -180, 180],
                  ['opacity', 'Opacidad %', 0, 100],
                ] as const).map(([k, lbl, min, max]) => (
                  <div key={k}>
                    <div className="flex justify-between">
                      <span>{lbl}</span>
                      <span className="font-mono-num">{selectedClip[k]}</span>
                    </div>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      value={selectedClip[k]}
                      onChange={(e) => updateSelectedClip({[k]: Number(e.target.value)})}
                      className="w-full studio-slider"
                    />
                  </div>
                ))}
                <button
                  onClick={() => {
                    const relT = Math.max(0, Number((currentTime - selectedClip.startTime).toFixed(2)));
                    updateSelectedClip({
                      keyframes: [
                        ...selectedClip.keyframes.filter((k) => Math.abs(k.time - relT) > 0.05),
                        {
                          id: `kf-${Date.now()}`,
                          time: relT,
                          x: selectedClip.x,
                          y: selectedClip.y,
                          scale: selectedClip.scale,
                          rotation: selectedClip.rotation,
                          opacity: selectedClip.opacity,
                          volume: selectedClip.volume,
                          easing: 'ease-in-out',
                        },
                      ],
                    });
                    notify(t(`Keyframe añadido en ${relT}s`, `Keyframe added at ${relT}s`));
                  }}
                  className="w-full py-2 rounded-xl font-semibold text-white cursor-pointer"
                  style={{backgroundColor: 'var(--studio-accent)'}}
                >
                  + {t('Añadir Fotograma Clave aquí', 'Add Keyframe at Playhead')} ({selectedClip.keyframes.length})
                </button>

                <div className="font-bold pt-1">{t('Máscaras y Pantalla Verde (Chroma Key)', 'Masks & Chroma Key')}</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['none', 'circle', 'rectangle', 'linear'] as const).map((mt) => (
                    <button
                      key={mt}
                      onClick={() => updateSelectedClip({mask: {...selectedClip.mask, type: mt}})}
                      className="py-1.5 rounded-lg border capitalize cursor-pointer"
                      style={{
                        backgroundColor: selectedClip.mask.type === mt ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                        borderColor: 'var(--studio-border)',
                      }}
                    >
                      {mt === 'none' ? 'Libre' : mt}
                    </button>
                  ))}
                </div>
                <div className="p-2.5 rounded-xl border space-y-2" style={{borderColor: 'var(--studio-border)', backgroundColor: 'var(--studio-elevated)'}}>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="font-semibold">Chroma Key (Pantalla Verde)</span>
                    <input
                      type="checkbox"
                      checked={selectedClip.chromaKey.enabled}
                      onChange={(e) =>
                        updateSelectedClip({chromaKey: {...selectedClip.chromaKey, enabled: e.target.checked}})
                      }
                    />
                  </label>
                  <div className="flex items-center justify-between">
                    <span>{t('Color Clave', 'Key Color')}</span>
                    <input
                      type="color"
                      value={selectedClip.chromaKey.color}
                      onChange={(e) =>
                        updateSelectedClip({chromaKey: {...selectedClip.chromaKey, color: e.target.value}})
                      }
                    />
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={90}
                    value={selectedClip.chromaKey.tolerance}
                    onChange={(e) =>
                      updateSelectedClip({chromaKey: {...selectedClip.chromaKey, tolerance: Number(e.target.value)}})
                    }
                    className="w-full studio-slider"
                  />
                </div>
              </div>
            )}

            {activeTab === 'retrato' && selectedClip && (
              <div className="space-y-3">
                <div className="font-bold">{t('Retoque de Retrato en Video', 'Video Portrait Retouch')}</div>
                <div>
                  <div className="flex justify-between"><span>{t('Suavizado de Piel', 'Skin Smooth')}</span><span>{selectedClip.portrait.skinSmooth}</span></div>
                  <input type="range" min={0} max={100} value={selectedClip.portrait.skinSmooth} onChange={(e) => updateSelectedClip({portrait: {...selectedClip.portrait, skinSmooth: Number(e.target.value)}})} className="w-full studio-slider" />
                </div>
                <div>
                  <div className="flex justify-between"><span>{t('Iluminación Facial', 'Face Lighting')}</span><span>{selectedClip.portrait.faceBrighten}</span></div>
                  <input type="range" min={0} max={100} value={selectedClip.portrait.faceBrighten} onChange={(e) => updateSelectedClip({portrait: {...selectedClip.portrait, faceBrighten: Number(e.target.value)}})} className="w-full studio-slider" />
                </div>

                <div className="font-bold pt-1">{t('Asistentes Automáticos Locales', 'Local Quick Assistants')}</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => updateSelectedClip({autoBgRemove: !selectedClip.autoBgRemove})}
                    className="p-2 rounded-xl border font-semibold cursor-pointer"
                    style={{
                      backgroundColor: selectedClip.autoBgRemove ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                      borderColor: 'var(--studio-border)',
                    }}
                  >
                    {t('Separar Fondo', 'Remove Bg')}
                  </button>
                  <button
                    onClick={() => {
                      const nextRatio: AspectRatioId = project.aspectRatio === '16:9' ? '9:16' : '16:9';
                      commitProject((p) => ({
                        ...p,
                        aspectRatio: nextRatio,
                        clips: p.clips.map((c) => (c.track === 'V1' ? {...c, x: 0, y: 0, scale: 105} : c)),
                      }));
                      notify(t(`Reencuadre automático a ${nextRatio}`, `Auto-reframed to ${nextRatio}`));
                    }}
                    className="p-2 rounded-xl border font-semibold cursor-pointer"
                    style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}
                  >
                    {t('Reencuadre Auto', 'Auto Reframe')}
                  </button>
                  <button
                    onClick={() => {
                      // Create smooth follow-motion keyframes
                      updateSelectedClip({
                        keyframes: [
                          {id: 'trk1', time: 0, x: -6, y: 0, scale: 112, rotation: 0, opacity: 100, volume: 100, easing: 'ease-in-out'},
                          {id: 'trk2', time: selectedClip.duration, x: 6, y: -2, scale: 118, rotation: 0, opacity: 100, volume: 100, easing: 'ease-in-out'},
                        ],
                      });
                      notify(t('Seguimiento de movimiento aplicado', 'Motion tracking applied'));
                    }}
                    className="p-2 rounded-xl border font-semibold cursor-pointer"
                    style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}
                  >
                    {t('Seguimiento Objeto', 'Motion Track')}
                  </button>
                  <button
                    onClick={handleFreezeFrame}
                    className="p-2 rounded-xl border font-semibold cursor-pointer"
                    style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}
                  >
                    {t('Congelar Fotograma', 'Freeze Frame')}
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'audio' && (
              <div className="space-y-3">
                <div className="font-bold">{t('Música y Efectos Offline Integrados', 'Built-in Offline Music & SFX')}</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button onClick={() => handleAddOfflineMusic('lofi', 'Beat Lo-Fi Chill')} className="p-2 rounded-xl border font-semibold cursor-pointer" style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}>+ Lo-Fi Chill</button>
                  <button onClick={() => handleAddOfflineMusic('epic', 'Cine Épico')} className="p-2 rounded-xl border font-semibold cursor-pointer" style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}>+ Cine Épico</button>
                  <button onClick={() => handleAddOfflineMusic('urban', 'Ritmo Urbano')} className="p-2 rounded-xl border font-semibold cursor-pointer" style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}>+ Ritmo Urbano</button>
                  <button onClick={() => handleAddOfflineMusic('ambient', 'Atmósfera Sueño')} className="p-2 rounded-xl border font-semibold cursor-pointer" style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}>+ Ambient Pad</button>
                  <button onClick={() => handleAddOfflineMusic('whoosh', 'SFX Whoosh')} className="p-2 rounded-xl border font-semibold cursor-pointer" style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}>+ SFX Whoosh</button>
                  <button onClick={() => handleAddOfflineMusic('impact', 'SFX Impacto')} className="p-2 rounded-xl border font-semibold cursor-pointer" style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}>+ SFX Impacto</button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleToggleMicRecord}
                    className="py-2.5 px-3 rounded-xl font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{backgroundColor: isRecordingMic ? '#e11d48' : 'var(--studio-accent)'}}
                  >
                    <Mic className="w-4 h-4" />
                    <span>{isRecordingMic ? t('Detener Voz', 'Stop Mic') : t('Grabar Voz', 'Record Mic')}</span>
                  </button>
                  <button
                    onClick={handleDetectBeats}
                    className="py-2.5 px-3 rounded-xl border font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{borderColor: 'var(--studio-border)', backgroundColor: 'var(--studio-elevated)'}}
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{t('Detectar Ritmos', 'Detect Beats')}</span>
                  </button>
                </div>

                {selectedClip && (
                  <div className="p-2.5 rounded-xl border space-y-2" style={{borderColor: 'var(--studio-border)', backgroundColor: 'var(--studio-elevated)'}}>
                    <div className="flex justify-between">
                      <span><Volume2 className="w-3.5 h-3.5 inline mr-1" />{t('Volumen', 'Volume')}</span>
                      <span className="font-mono-num">{selectedClip.volume}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={150}
                      value={selectedClip.volume}
                      onChange={(e) => updateSelectedClip({volume: Number(e.target.value)})}
                      className="w-full studio-slider"
                    />
                    <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                      {([
                        ['noiseReduction', 'Reducir Ruido'],
                        ['windFilter', 'Filtro Viento'],
                        ['vocalIsolate', 'Aislar Voz'],
                        ['normalize', 'Normalizar'],
                      ] as const).map(([flag, lbl]) => (
                        <label key={flag} className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedClip[flag]}
                            onChange={(e) => updateSelectedClip({[flag]: e.target.checked})}
                          />
                          <span>{lbl}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div className="p-2.5 rounded-xl border space-y-2" style={{borderColor: 'var(--studio-border)'}}>
                  <div className="font-bold">{t('Voz Sintética (Texto a Voz)', 'Synthetic Voiceover (TTS)')}</div>
                  <textarea
                    rows={2}
                    value={ttsInput}
                    onChange={(e) => setTtsInput(e.target.value)}
                    className="w-full p-2 rounded-lg border bg-black/20 text-xs"
                    style={{borderColor: 'var(--studio-border)'}}
                  />
                  <button
                    onClick={handleSpeakAndAddTTS}
                    className="w-full py-2 rounded-xl font-semibold text-white cursor-pointer"
                    style={{backgroundColor: 'var(--studio-accent-2)'}}
                  >
                    {t('Generar Voz y Subtítulo', 'Generate Voice & Subtitle')}
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'texto' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold">{t('Títulos, Subtítulos y Créditos', 'Titles, Subtitles & Credits')}</span>
                  <button
                    onClick={() => {
                      const nt = createDefaultClip({
                        id: `txt-${Date.now()}`,
                        track: 'T1',
                        kind: 'text',
                        title: 'Título Nuevo',
                        startTime: currentTime,
                        duration: 3,
                        textContent: 'Nuevo Título Creativo ✨',
                        fontSize: 44,
                        textColor: '#ffffff',
                        strokeColor: '#000000',
                        textAnim: 'slide-up',
                      });
                      commitProject((p) => ({...p, clips: [...p.clips, nt]}));
                      setSelectedClipId(nt.id);
                    }}
                    className="px-2.5 py-1 rounded-lg font-semibold text-white cursor-pointer"
                    style={{backgroundColor: 'var(--studio-accent)'}}
                  >
                    + {t('Añadir Texto', 'Add Text')}
                  </button>
                </div>

                {selectedClip?.kind === 'text' ? (
                  <div className="space-y-2 p-2.5 rounded-xl border" style={{borderColor: 'var(--studio-border)', backgroundColor: 'var(--studio-elevated)'}}>
                    <input
                      type="text"
                      value={selectedClip.textContent || ''}
                      onChange={(e) => updateSelectedClip({textContent: e.target.value})}
                      className="w-full px-2.5 py-1.5 rounded-lg border bg-black/30 text-xs"
                      style={{borderColor: 'var(--studio-border)'}}
                    />
                    <div className="flex items-center justify-between">
                      <span>{t('Color / Borde', 'Color / Stroke')}</span>
                      <div className="flex gap-2">
                        <input type="color" value={selectedClip.textColor || '#ffffff'} onChange={(e) => updateSelectedClip({textColor: e.target.value})} />
                        <input type="color" value={selectedClip.strokeColor || '#000000'} onChange={(e) => updateSelectedClip({strokeColor: e.target.value})} />
                      </div>
                    </div>
                    <select
                      value={selectedClip.textAnim || 'none'}
                      onChange={(e) => updateSelectedClip({textAnim: e.target.value as VideoClip['textAnim']})}
                      className="w-full px-2 py-1.5 rounded-lg border bg-black/30"
                      style={{borderColor: 'var(--studio-border)'}}
                    >
                      <option value="none">Animación: Estática</option>
                      <option value="fade">Animación: Fundido</option>
                      <option value="slide-up">Animación: Subir Suave</option>
                      <option value="zoom-pop">Animación: Zoom Pop</option>
                      <option value="typewriter">Animación: Máquina de Escribir</option>
                      <option value="cinema">Animación: Título Cine</option>
                    </select>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>{t('Texto Extruido 3D', '3D Extruded Text')}</span>
                      <input type="checkbox" checked={!!selectedClip.text3d} onChange={(e) => updateSelectedClip({text3d: e.target.checked})} />
                    </label>
                    <div className="flex gap-1.5 pt-1">
                      <select
                        value={subTargetLang}
                        onChange={(e) => setSubTargetLang(e.target.value as 'en' | 'es' | 'fr' | 'pt')}
                        className="px-2 py-1 rounded-lg border bg-black/30"
                        style={{borderColor: 'var(--studio-border)'}}
                      >
                        <option value="en">Traducir a EN</option>
                        <option value="es">Traducir a ES</option>
                        <option value="fr">Traducir a FR</option>
                        <option value="pt">Traducir a PT</option>
                      </select>
                      <button
                        onClick={async () => {
                          const raw = (selectedClip.textContent || '').trim();
                          if (!raw) return;
                          if (geminiAvailable) {
                            setTranslatingSub(true);
                            try {
                              const res = await requestSubtitleTranslation(raw, subTargetLang);
                              updateSelectedClip({textContent: res.translatedText});
                              notify(t('Subtítulo traducido con Gemini', 'Subtitle translated with Gemini'));
                            } catch (err) {
                              notify(err instanceof Error ? err.message : t('Error al traducir', 'Translation failed'));
                            } finally {
                              setTranslatingSub(false);
                            }
                          } else {
                            updateSelectedClip({
                              textContent: translateSubtitleText(raw, subTargetLang),
                            });
                            notify(t('Glosario local aplicado (IA de servidor no configurada)', 'Local glossary applied (server AI unconfigured)'));
                          }
                        }}
                        disabled={translatingSub}
                        className="flex-1 py-1.5 rounded-lg border font-semibold disabled:opacity-50 cursor-pointer"
                        style={{borderColor: 'var(--studio-border)'}}
                      >
                        {translatingSub
                          ? t('Traduciendo...', 'Translating...')
                          : geminiAvailable
                            ? t('Traducir con Gemini', 'Translate with Gemini')
                            : t('Glosario Offline', 'Offline Glossary')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="opacity-75">
                    {t('Selecciona un clip de texto en la pista T1 o crea uno nuevo.', 'Select a text clip in T1 or add a new one.')}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Multi-Track Timeline */}
      <div
        className="rounded-2xl border p-3 space-y-2"
        style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}
      >
        {/* Timeline Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{borderColor: 'var(--studio-border)'}}>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={handleSplitAtPlayhead}
              className="px-2.5 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1 cursor-pointer"
              style={{borderColor: 'var(--studio-border)', backgroundColor: 'var(--studio-elevated)'}}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>{t('Dividir', 'Split')}</span>
            </button>
            <button
              onClick={() => {
                if (!selectedClip) return;
                const dup: VideoClip = {
                  ...selectedClip,
                  id: `dup-${Date.now()}`,
                  startTime: Number((selectedClip.startTime + selectedClip.duration).toFixed(2)),
                };
                commitProject((p) => ({...p, clips: [...p.clips, dup]}));
                setSelectedClipId(dup.id);
              }}
              className="px-2.5 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1 cursor-pointer"
              style={{borderColor: 'var(--studio-border)', backgroundColor: 'var(--studio-elevated)'}}
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{t('Duplicar', 'Duplicate')}</span>
            </button>
            <button
              onClick={() => {
                if (selectedClip) {
                  setCopiedClip(selectedClip);
                  notify(t('Clip copiado', 'Clip copied'));
                }
              }}
              className="px-2.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer"
              style={{borderColor: 'var(--studio-border)', backgroundColor: 'var(--studio-elevated)'}}
            >
              {t('Copiar', 'Copy')}
            </button>
            {copiedClip && (
              <button
                onClick={() => {
                  const pasted = {...copiedClip, id: `pst-${Date.now()}`, startTime: Number(currentTime.toFixed(2))};
                  commitProject((p) => ({...p, clips: [...p.clips, pasted]}));
                  setSelectedClipId(pasted.id);
                }}
                className="px-2.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer"
                style={{borderColor: 'var(--studio-accent)'}}
              >
                {t('Pegar', 'Paste')}
              </button>
            )}
            <button
              onClick={() => {
                if (!selectedClip) return;
                commitProject((p) => ({...p, clips: p.clips.filter((c) => c.id !== selectedClip.id)}));
              }}
              className="px-2.5 py-1.5 rounded-xl border text-xs font-medium text-rose-400 flex items-center gap-1 cursor-pointer"
              style={{borderColor: 'var(--studio-border)'}}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t('Eliminar', 'Delete')}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span style={{color: 'var(--studio-text-muted)'}}>Zoom</span>
            <input
              type="range"
              min={28}
              max={110}
              value={timelineZoom}
              onChange={(e) => setTimelineZoom(Number(e.target.value))}
              className="w-24 studio-slider"
            />
          </div>
        </div>

        {/* Scrollable Tracks Canvas */}
        <div className="overflow-x-auto pb-2">
          <div style={{minWidth: `${Math.max(760, (totalDuration + 2) * timelineZoom + 110)}px`}} className="space-y-1.5 relative">
            {/* Playhead Ruler */}
            <div className="flex items-center h-6 pl-[96px] relative">
              <div
                className="flex-1 h-full relative border-b cursor-pointer"
                style={{borderColor: 'var(--studio-border)'}}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const tSec = Math.max(0, (e.clientX - rect.left) / timelineZoom);
                  setCurrentTime(Number(tSec.toFixed(2)));
                }}
              >
                {Array.from({length: Math.ceil(totalDuration) + 2}).map((_, sec) => (
                  <div
                    key={sec}
                    className="absolute top-0 bottom-0 border-l text-[10px] font-mono-num pl-1"
                    style={{left: `${sec * timelineZoom}px`, borderColor: 'var(--studio-border)', color: 'var(--studio-text-muted)'}}
                  >
                    {sec}s
                  </div>
                ))}
                {/* Beat Markers */}
                {project.beatMarkers.map((b, idx) => (
                  <div
                    key={idx}
                    className="absolute bottom-0 w-1.5 h-1.5 rounded-full bg-amber-400"
                    style={{left: `${b * timelineZoom - 3}px`}}
                    title={`Beat ${b}s`}
                  />
                ))}
              </div>
            </div>

            {/* Tracks Rows */}
            {tracksOrder.map((trackId) => {
              const clips = project.clips.filter((c) => c.track === trackId).sort((a, b) => a.startTime - b.startTime);
              const locked = !!project.trackLocks[trackId];
              const muted = !!project.trackMuted[trackId];
              return (
                <div key={trackId} className="flex items-center gap-2 min-h-[42px]">
                  {/* Track Header */}
                  <div
                    className="w-[88px] shrink-0 px-2 py-1.5 rounded-xl border flex items-center justify-between text-[11px] font-bold"
                    style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}
                  >
                    <span>{trackId}</span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() =>
                          commitProject((p) => ({
                            ...p,
                            trackLocks: {...p.trackLocks, [trackId]: !locked},
                          }), false)
                        }
                        className="opacity-75 hover:opacity-100 cursor-pointer"
                      >
                        {locked ? <Lock className="w-3 h-3 text-amber-400" /> : <Unlock className="w-3 h-3" />}
                      </button>
                      <button
                        onClick={() =>
                          commitProject((p) => ({
                            ...p,
                            trackMuted: {...p.trackMuted, [trackId]: !muted},
                          }), false)
                        }
                        className="opacity-75 hover:opacity-100 cursor-pointer"
                      >
                        <Eye className={`w-3 h-3 ${muted ? 'opacity-30' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {/* Clips Lane */}
                  <div
                    className="flex-1 h-[42px] rounded-xl border relative overflow-hidden"
                    style={{backgroundColor: 'var(--studio-sidebar)', borderColor: 'var(--studio-border)'}}
                  >
                    {clips.map((clip, idx) => {
                      const isSel = clip.id === selectedClipId;
                      return (
                        <React.Fragment key={clip.id}>
                          <div
                            onClick={() => {
                              if (!locked) setSelectedClipId(clip.id);
                            }}
                            className="absolute top-1 bottom-1 rounded-lg px-2 flex items-center justify-between text-[11px] font-semibold cursor-pointer overflow-hidden border"
                            style={{
                              left: `${clip.startTime * timelineZoom}px`,
                              width: `${Math.max(26, clip.duration * timelineZoom)}px`,
                              background: isSel
                                ? 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))'
                                : clip.kind === 'audio'
                                  ? '#065f46'
                                  : clip.kind === 'text'
                                    ? '#4338ca'
                                    : 'var(--studio-elevated)',
                              borderColor: isSel ? '#ffffff' : 'var(--studio-border)',
                              color: '#ffffff',
                            }}
                          >
                            <span className="truncate">{clip.title}</span>
                            <span className="text-[9px] opacity-80 ml-1 shrink-0 font-mono-num">{clip.duration}s</span>
                          </div>

                          {/* Transition Junction Button between V1 clips */}
                          {trackId === 'V1' && idx < clips.length - 1 && (
                            <button
                              onClick={() => {
                                setSelectedClipId(clip.id);
                                setActiveTab('transiciones');
                              }}
                              className="absolute top-1/2 -translate-y-1/2 z-10 w-6 h-6 rounded-full border flex items-center justify-center shadow-lg hover:scale-110 transition-transform cursor-pointer"
                              style={{
                                left: `${(clip.startTime + clip.duration) * timelineZoom - 12}px`,
                                backgroundColor: clip.transitionOut ? 'var(--studio-accent-2)' : 'var(--studio-card)',
                                borderColor: '#ffffff',
                              }}
                              title={t('Editar transición', 'Edit transition')}
                            >
                              <Zap className="w-3 h-3 text-white" />
                            </button>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Playhead Needle */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-amber-300 z-20"
              style={{left: `${96 + currentTime * timelineZoom}px`}}
            >
              <div className="w-3 h-3 -ml-[5px] rounded-full bg-amber-300" />
            </div>
          </div>
        </div>
      </div>

      {/* Export Modal */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div
            className="w-full max-w-xl rounded-3xl border p-5 sm:p-6 space-y-4 my-auto"
            style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold">
                  {t('Exportar Video (De Menor a Máxima Calidad)', 'Export Video (Lowest to Max Quality)')}
                </h3>
                <p className="text-[11px]" style={{color: 'var(--studio-text-muted)'}}>
                  {t('Incluye 4K, 6K, 8K y 8K 8D Espacial sin marcas de agua', 'Includes 4K, 6K, 8K & 8K 8D Spatial without watermarks')}
                </p>
              </div>
              <span className="text-xs font-mono-num px-2.5 py-1 rounded-lg border" style={{borderColor: 'var(--studio-border)', backgroundColor: 'var(--studio-elevated)'}}>
                {getDimensions(project.aspectRatio, project.resolution).w}×{getDimensions(project.aspectRatio, project.resolution).h}
              </span>
            </div>

            {/* Quality ladder from Menor (360p) to Máxima (4K, 6K, 8K, 8K 8D) */}
            <div>
              <div className="flex items-center justify-between text-[11px] font-semibold mb-1.5" style={{color: 'var(--studio-text-muted)'}}>
                <span>{t('Menor Calidad (Ligero)', 'Lowest Quality')}</span>
                <span>{t('Máxima Calidad (4K · 6K · 8K · 8D)', 'Max Quality (4K · 6K · 8K · 8D)')}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {VIDEO_QUALITY_TIERS.map((tier) => {
                  const active = project.resolution === tier.id;
                  const dims = getDimensions(project.aspectRatio, tier.id);
                  return (
                    <button
                      key={tier.id}
                      onClick={() => applyResolutionSelection(tier.id)}
                      className="p-2.5 rounded-xl border text-left transition-all cursor-pointer"
                      style={{
                        background: active
                          ? 'linear-gradient(135deg, var(--studio-accent), var(--studio-accent-2))'
                          : 'var(--studio-elevated)',
                        borderColor: active ? '#ffffff' : 'var(--studio-border)',
                        color: active ? '#ffffff' : 'var(--studio-text)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold truncate">{tier.label}</span>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-black/30 shrink-0">
                          {tier.badge}
                        </span>
                      </div>
                      <div className="text-[10px] opacity-80 font-mono-num mt-0.5">
                        {dims.w}×{dims.h} · {tier.recommendedBitrateMbps}M
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 8D Spatial Mastering + Format + FPS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="grid grid-cols-2 gap-2">
                {(['mp4', 'webm'] as const).map((fmt) => (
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

              <button
                onClick={() => setExportSpatial8D((v) => !v)}
                className="py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-between cursor-pointer"
                style={{
                  backgroundColor: exportSpatial8D || project.resolution === '8k-8d'
                    ? 'color-mix(in srgb, var(--studio-accent-2) 28%, var(--studio-elevated))'
                    : 'var(--studio-elevated)',
                  borderColor: exportSpatial8D || project.resolution === '8k-8d'
                    ? 'var(--studio-accent-2)'
                    : 'var(--studio-border)',
                }}
              >
                <span>{t('Audio 8D Envolvente 360°', '8D 360° Spatial Audio')}</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/35">
                  {exportSpatial8D || project.resolution === '8k-8d' ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span>{t('Bitrate de Calidad', 'Quality Bitrate')}</span>
                  <span className="font-mono-num">{exportBitrateMbps} Mbps</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={120}
                  value={exportBitrateMbps}
                  onChange={(e) => setExportBitrateMbps(Number(e.target.value))}
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="text-xs mb-1">{t('Cuadros por segundo (FPS)', 'Frame Rate (FPS)')}</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {([24, 30, 50, 60] as const).map((fps) => (
                    <button
                      key={fps}
                      onClick={() => commitProject((p) => ({...p, fps}))}
                      className="py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer"
                      style={{
                        backgroundColor: project.fps === fps ? 'var(--studio-accent)' : 'var(--studio-elevated)',
                        borderColor: 'var(--studio-border)',
                      }}
                    >
                      {fps}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button onClick={handleExportAudioOnly} className="py-2 rounded-xl border text-xs font-semibold cursor-pointer" style={{borderColor: 'var(--studio-border)'}}>
                {t('Solo Audio (.WAV)', 'Audio Only (.WAV)')}
              </button>
              <button
                onClick={() => {
                  const blob = new Blob([JSON.stringify(project, null, 2)], {type: 'application/json'});
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${project.name}.almavideo.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{borderColor: 'var(--studio-border)'}}
              >
                {t('Exportar Proyecto', 'Export Project JSON')}
              </button>
            </div>

            {isExporting ? (
              <div className="space-y-2">
                <div className="w-full h-3 rounded-full bg-black/40 overflow-hidden">
                  <div className="h-full transition-all" style={{width: `${exportProgress}%`, background: 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))'}} />
                </div>
                <div className="text-center text-xs font-mono-num">
                  {t('Renderizando', 'Rendering')} {project.resolution.toUpperCase()} ({exportProgress}%)...
                </div>
              </div>
            ) : (
              <div className="flex gap-2 pt-1">
                <button onClick={() => setShowExportModal(false)} className="flex-1 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer" style={{borderColor: 'var(--studio-border)'}}>
                  {t('Cancelar', 'Cancel')}
                </button>
                <button onClick={handleRealVideoExport} className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer" style={{background: 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))'}}>
                  {t('Renderizar y Descargar', 'Render & Download')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Project Manager Modal */}
      {showProjectManager && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowProjectManager(false)}>
          <div className="w-full max-w-lg rounded-3xl border p-6 space-y-4" style={{backgroundColor: 'var(--studio-card)', borderColor: 'var(--studio-border)'}} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">{t('Administrador de Proyectos de Video', 'Video Project Manager')}</h3>
              <button
                onClick={() => {
                  const np = createStarterProject();
                  np.name = `Proyecto ${savedProjects.length + 1}`;
                  setProject(np);
                  setShowProjectManager(false);
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{backgroundColor: 'var(--studio-accent)'}}
              >
                + {t('Nuevo', 'New')}
              </button>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {savedProjects.map((sp) => (
                <div key={sp.id} className="p-3 rounded-xl border flex items-center justify-between gap-2" style={{backgroundColor: 'var(--studio-elevated)', borderColor: 'var(--studio-border)'}}>
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">{sp.name}</div>
                    <div className="text-[11px] opacity-70">{sp.aspectRatio} · {sp.resolution} · {sp.clips.length} clips</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        setProject(sp);
                        setShowProjectManager(false);
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
                      style={{backgroundColor: 'var(--studio-accent)'}}
                    >
                      {t('Abrir', 'Open')}
                    </button>
                    <button
                      onClick={async () => {
                        await deleteKVProject(`video-${sp.id}`);
                        await loadSavedProjects();
                        notify(t('Proyecto de video eliminado', 'Video project deleted'));
                      }}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-400 hover:bg-rose-500/15 flex items-center gap-1 cursor-pointer"
                      title={t('Eliminar proyecto', 'Delete project')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('Eliminar', 'Delete')}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => projectImportRef.current?.click()}
                className="flex-1 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{borderColor: 'var(--studio-border)'}}
              >
                {t('Importar .almavideo.json', 'Import Project JSON')}
              </button>
              <input
                ref={projectImportRef}
                type="file"
                accept=".json"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  f.text().then((txt) => {
                    try {
                      const p = JSON.parse(txt) as VideoProject;
                      if (p.clips) {
                        setProject(p);
                        setShowProjectManager(false);
                        notify(t('Proyecto importado', 'Project imported'));
                      }
                    } catch {
                      notify(t('Archivo de proyecto inválido', 'Invalid project file'));
                    }
                  });
                }}
                className="hidden"
              />
              <button
                onClick={() => setShowProjectManager(false)}
                className="px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{borderColor: 'var(--studio-border)'}}
              >
                {t('Cerrar', 'Close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
