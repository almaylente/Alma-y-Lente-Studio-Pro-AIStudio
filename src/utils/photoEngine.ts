import {PhotoAdjustments} from '../types/studio';

export interface PhotoPreset {
  id: string;
  name: string;
  patch: Partial<PhotoAdjustments>;
}

export const PHOTO_PRESETS: PhotoPreset[] = [
  {id: 'none', name: 'Original', patch: {}},
  {id: 'golden', name: 'Hora Dorada', patch: {temperature: 26, contrast: 14, vibrance: 22, highlights: -12, shadows: 18, splitHighlightHue: 40, splitHighlightSat: 25}},
  {id: 'cine-teal', name: 'Cine Teal & Orange', patch: {contrast: 22, saturation: -8, vibrance: 24, splitHighlightHue: 36, splitHighlightSat: 35, splitShadowHue: 195, splitShadowSat: 40}},
  {id: 'portra', name: 'Película Portra 400', patch: {exposure: 8, contrast: -6, temperature: 12, fade: 18, grain: 16, skinGlow: 20, saturation: -5}},
  {id: 'velvia', name: 'Paisaje Velvia', patch: {contrast: 24, vibrance: 36, saturation: 18, clarity: 25, dehaze: 15}},
  {id: 'noir', name: 'Noir Dramático', patch: {bwEnabled: true, contrast: 38, blacks: -22, whites: 20, vignette: 45, grain: 22}},
  {id: 'dream-violet', name: 'Alma Violeta', patch: {tint: 24, fade: 20, splitShadowHue: 270, splitShadowSat: 38, splitHighlightHue: 320, splitHighlightSat: 24, vignette: 24}},
  {id: 'editorial', name: 'Editorial Moda', patch: {contrast: 18, clarity: 20, saturation: -14, sharpness: 25, skinSmooth: 30}},
  {id: 'vintage78', name: 'Vintage 1978', patch: {temperature: 22, fade: 34, contrast: -12, grain: 28, vignette: 35, splitShadowHue: 35, splitShadowSat: 20}},
  {id: 'arctic', name: 'Azul Ártico', patch: {temperature: -28, tint: -8, contrast: 16, clarity: 18, splitHighlightHue: 205, splitHighlightSat: 22}},
  {id: 'pastel', name: 'Pastel Suave', patch: {exposure: 12, contrast: -16, fade: 28, vibrance: 14, saturation: -12, skinGlow: 25}},
  {id: 'hdr-pro', name: 'HDR Detalle Pro', patch: {hdrBoost: 55, clarity: 35, shadows: 32, highlights: -28, sharpness: 28}},
];

function clamp(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function buildCurveLut(points: [number, number][]): Uint8Array {
  const sorted = [...points].sort((a, b) => a[0] - b[0]);
  const lut = new Uint8Array(256);
  for (let x = 0; x < 256; x++) {
    let p0 = sorted[0];
    let p1 = sorted[sorted.length - 1];
    for (let i = 0; i < sorted.length - 1; i++) {
      if (x >= sorted[i][0] && x <= sorted[i + 1][0]) {
        p0 = sorted[i];
        p1 = sorted[i + 1];
        break;
      }
    }
    const span = Math.max(1, p1[0] - p0[0]);
    const t = Math.max(0, Math.min(1, (x - p0[0]) / span));
    // smoothstep interpolation
    const st = t * t * (3 - 2 * t);
    lut[x] = clamp(Math.round(p0[1] + (p1[1] - p0[1]) * st));
  }
  return lut;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h *= 60;
  }
  return [h, s, l];
}

function getHslBand(hue: number): string {
  if (hue < 20 || hue >= 340) return 'red';
  if (hue < 48) return 'orange';
  if (hue < 75) return 'yellow';
  if (hue < 155) return 'green';
  if (hue < 200) return 'aqua';
  if (hue < 255) return 'blue';
  if (hue < 295) return 'purple';
  return 'magenta';
}

export function renderPhotoAdjustments(
  sourceCanvas: HTMLCanvasElement,
  targetCanvas: HTMLCanvasElement,
  adj: PhotoAdjustments
): {histR: number[]; histG: number[]; histB: number[]} {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  targetCanvas.width = w;
  targetCanvas.height = h;
  const sCtx = sourceCanvas.getContext('2d', {willReadFrequently: true});
  const tCtx = targetCanvas.getContext('2d', {willReadFrequently: true});
  if (!sCtx || !tCtx) return {histR: [], histG: [], histB: []};

  // Geometric transforms & optics pre-pass on offscreen canvas
  tCtx.save();
  tCtx.clearRect(0, 0, w, h);

  // Background fill for cutout / transparent mode
  if (adj.bgMode === 'solid') {
    tCtx.fillStyle = adj.bgColor;
    tCtx.fillRect(0, 0, w, h);
  } else if (adj.bgMode === 'gradient') {
    const grad = tCtx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, adj.bgColor);
    grad.addColorStop(1, '#0a0616');
    tCtx.fillStyle = grad;
    tCtx.fillRect(0, 0, w, h);
  } else if (adj.bgMode === 'blur') {
    tCtx.filter = 'blur(18px) brightness(0.75)';
    tCtx.drawImage(sourceCanvas, 0, 0, w, h);
    tCtx.filter = 'none';
  }

  tCtx.translate(w / 2, h / 2);
  if (adj.rotation !== 0) tCtx.rotate((adj.rotation * Math.PI) / 180);
  tCtx.scale(adj.flipH ? -1 : 1, adj.flipV ? -1 : 1);
  if (adj.perspectiveX !== 0 || adj.perspectiveY !== 0) {
    tCtx.transform(1, adj.perspectiveY * 0.005, adj.perspectiveX * 0.005, 1, 0, 0);
  }
  if (adj.opticsBlur > 0) {
    tCtx.filter = `blur(${(adj.opticsBlur * 0.15).toFixed(1)}px)`;
  }
  tCtx.drawImage(sourceCanvas, -w / 2, -h / 2, w, h);
  tCtx.restore();

  // Symmetry mirroring
  if (adj.symmetry !== 'none') {
    const snap = document.createElement('canvas');
    snap.width = w; snap.height = h;
    snap.getContext('2d')?.drawImage(targetCanvas, 0, 0);
    if (adj.symmetry === 'horizontal' || adj.symmetry === 'quad') {
      tCtx.save();
      tCtx.beginPath();
      tCtx.rect(w / 2, 0, w / 2, h);
      tCtx.clip();
      tCtx.translate(w, 0);
      tCtx.scale(-1, 1);
      tCtx.drawImage(snap, 0, 0);
      tCtx.restore();
    }
    if (adj.symmetry === 'vertical' || adj.symmetry === 'quad') {
      const snap2 = document.createElement('canvas');
      snap2.width = w; snap2.height = h;
      snap2.getContext('2d')?.drawImage(targetCanvas, 0, 0);
      tCtx.save();
      tCtx.beginPath();
      tCtx.rect(0, h / 2, w, h / 2);
      tCtx.clip();
      tCtx.translate(0, h);
      tCtx.scale(1, -1);
      tCtx.drawImage(snap2, 0, 0);
      tCtx.restore();
    }
  }

  const imgData = tCtx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const orig = new Uint8ClampedArray(data);

  // Frequency Separation pre-pass (real Low Frequency tone/color buffer + High Frequency texture delta)
  let lowFreqData: Uint8ClampedArray | null = null;
  let lowExtraSmoothData: Uint8ClampedArray | null = null;
  if (adj.freqSepEnabled) {
    const lfCanvas = document.createElement('canvas');
    lfCanvas.width = w;
    lfCanvas.height = h;
    const lfCtx = lfCanvas.getContext('2d', {willReadFrequently: true});
    if (lfCtx) {
      lfCtx.filter = `blur(${Math.max(1, adj.freqRadius)}px)`;
      lfCtx.drawImage(targetCanvas, 0, 0, w, h);
      lowFreqData = new Uint8ClampedArray(lfCtx.getImageData(0, 0, w, h).data);

      if (adj.freqLowSmooth > 0) {
        const extraCanvas = document.createElement('canvas');
        extraCanvas.width = w;
        extraCanvas.height = h;
        const exCtx = extraCanvas.getContext('2d', {willReadFrequently: true});
        if (exCtx) {
          exCtx.filter = `blur(${Math.max(2, adj.freqRadius + Math.round(adj.freqLowSmooth * 0.25))}px)`;
          exCtx.drawImage(targetCanvas, 0, 0, w, h);
          lowExtraSmoothData = new Uint8ClampedArray(exCtx.getImageData(0, 0, w, h).data);
        }
      }
    }
  }

  const lutMaster = buildCurveLut(adj.curves.master);
  const lutR = buildCurveLut(adj.curves.red);
  const lutG = buildCurveLut(adj.curves.green);
  const lutB = buildCurveLut(adj.curves.blue);

  const expMul = Math.pow(2, adj.exposure / 50);
  const brightAdd = adj.brightness * 1.4;
  const contrastFactor = (259 * (adj.contrast * 1.6 + 255)) / (255 * (259 - adj.contrast * 1.6));
  const satMul = 1 + adj.saturation / 100;
  const vibAmt = adj.vibrance / 100;
  const fadeFloor = adj.fade * 0.6;
  const tempShift = adj.temperature * 0.7;
  const tintShift = adj.tint * 0.6;
  const dehazeAmt = adj.dehaze * 0.4;

  const [shR, shG, shB] = hslToRgb(adj.splitHighlightHue, adj.splitHighlightSat / 100, 0.5);
  const [ssR, ssG, ssB] = hslToRgb(adj.splitShadowHue, adj.splitShadowSat / 100, 0.5);

  const histR = new Array(64).fill(0);
  const histG = new Array(64).fill(0);
  const histB = new Array(64).fill(0);

  const hasHsl =
    Object.values(adj.hueShift).some((v) => v !== 0) ||
    Object.values(adj.satShift).some((v) => v !== 0) ||
    Object.values(adj.lumShift).some((v) => v !== 0);

  const needsNeighbors =
    adj.sharpness > 0 ||
    adj.clarity > 0 ||
    adj.skinSmooth > 0 ||
    adj.denoise > 0 ||
    adj.hdrBoost > 0 ||
    adj.chromaticAberration > 0;

  const cx = w / 2;
  const cy = h / 2;
  const maxDist = Math.sqrt(cx * cx + cy * cy) || 1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];
      const a = data[i + 3];

      // Apply Frequency Separation (LF tone + HF texture)
      if (adj.freqSepEnabled && lowFreqData) {
        const lfR = lowFreqData[i];
        const lfG = lowFreqData[i + 1];
        const lfB = lowFreqData[i + 2];
        const hfR = r - lfR;
        const hfG = g - lfG;
        const hfB = b - lfB;

        const smoothFactor = adj.freqLowSmooth / 100;
        const baseR = lowExtraSmoothData ? lfR * (1 - smoothFactor) + lowExtraSmoothData[i] * smoothFactor : lfR;
        const baseG = lowExtraSmoothData ? lfG * (1 - smoothFactor) + lowExtraSmoothData[i + 1] * smoothFactor : lfG;
        const baseB = lowExtraSmoothData ? lfB * (1 - smoothFactor) + lowExtraSmoothData[i + 2] * smoothFactor : lfB;

        const detailGain = adj.freqHighDetail / 100;

        if (adj.freqViewMode === 'low') {
          r = baseR;
          g = baseG;
          b = baseB;
        } else if (adj.freqViewMode === 'high') {
          r = 128 + hfR * detailGain;
          g = 128 + hfG * detailGain;
          b = 128 + hfB * detailGain;
        } else {
          r = baseR + hfR * detailGain;
          g = baseG + hfG * detailGain;
          b = baseB + hfB * detailGain;
        }
      }

      // Background subject separation (edge/luminance/chroma matte)
      if (adj.bgMode !== 'original') {
        const cornerDiff =
          Math.abs(r - orig[0]) + Math.abs(g - orig[1]) + Math.abs(b - orig[2]);
        const thresh = adj.bgThreshold * 3.5;
        if (cornerDiff < thresh) {
          if (adj.bgMode === 'transparent') {
            data[i + 3] = 0;
            continue;
          } else {
            // Keep background rendered underneath
            continue;
          }
        }
      }

      // Chromatic aberration
      if (adj.chromaticAberration > 0 && needsNeighbors) {
        const shift = Math.round(adj.chromaticAberration * 0.12);
        const rx = Math.min(w - 1, x + shift);
        const bx = Math.max(0, x - shift);
        r = orig[(y * w + rx) * 4];
        b = orig[(y * w + bx) * 4 + 2];
      }

      // Neighborhood smoothing (skinSmooth / denoise) & sharpening / clarity / hdr
      if (needsNeighbors && x > 0 && x < w - 1 && y > 0 && y < h - 1) {
        const up = ((y - 1) * w + x) * 4;
        const dn = ((y + 1) * w + x) * 4;
        const lf = (y * w + (x - 1)) * 4;
        const rt = (y * w + (x + 1)) * 4;
        const avgR = (orig[up] + orig[dn] + orig[lf] + orig[rt]) * 0.25;
        const avgG = (orig[up + 1] + orig[dn + 1] + orig[lf + 1] + orig[rt + 1]) * 0.25;
        const avgB = (orig[up + 2] + orig[dn + 2] + orig[lf + 2] + orig[rt + 2]) * 0.25;

        // Skin smoothing on warm skin-tone pixels
        if (adj.skinSmooth > 0 && r > g && g >= b * 0.8 && r - b > 12) {
          const blend = Math.min(0.85, adj.skinSmooth / 100);
          r = r * (1 - blend) + avgR * blend;
          g = g * (1 - blend) + avgG * blend;
          b = b * (1 - blend) + avgB * blend;
        }
        if (adj.denoise > 0) {
          const dBlend = Math.min(0.7, adj.denoise / 100);
          r = r * (1 - dBlend) + avgR * dBlend;
          g = g * (1 - dBlend) + avgG * dBlend;
          b = b * (1 - dBlend) + avgB * dBlend;
        }
        const sharpWeight = (adj.sharpness * 0.015) + (adj.clarity * 0.012) + (adj.hdrBoost * 0.012);
        if (sharpWeight > 0) {
          r += (r - avgR) * sharpWeight;
          g += (g - avgG) * sharpWeight;
          b += (b - avgB) * sharpWeight;
        }
      }

      // Exposure & brightness & dehaze
      r = r * expMul + brightAdd - dehazeAmt;
      g = g * expMul + brightAdd - dehazeAmt;
      b = b * expMul + brightAdd - dehazeAmt;

      // Temperature & Tint
      r += tempShift + tintShift * 0.35;
      g -= tintShift * 0.55;
      b -= tempShift - tintShift * 0.35;

      // Highlights / Shadows / Whites / Blacks
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      if (adj.highlights !== 0 && lum > 0.5) {
        const amt = adj.highlights * 0.9 * ((lum - 0.5) * 2);
        r += amt; g += amt; b += amt;
      }
      if (adj.shadows !== 0 && lum < 0.5) {
        const amt = adj.shadows * 0.9 * ((0.5 - lum) * 2);
        r += amt; g += amt; b += amt;
      }
      if (adj.whites !== 0 && lum > 0.78) {
        const amt = adj.whites * 1.1 * ((lum - 0.78) / 0.22);
        r += amt; g += amt; b += amt;
      }
      if (adj.blacks !== 0 && lum < 0.22) {
        const amt = adj.blacks * 1.1 * ((0.22 - lum) / 0.22);
        r += amt; g += amt; b += amt;
      }

      // Contrast
      r = contrastFactor * (r - 128) + 128;
      g = contrastFactor * (g - 128) + 128;
      b = contrastFactor * (b - 128) + 128;

      // Skin glow / Eye & portrait boost
      if (adj.skinGlow > 0 && r > g && r > b) {
        const glow = adj.skinGlow * 0.25;
        r += glow; g += glow * 0.85; b += glow * 0.7;
      }

      // Saturation & Vibrance
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const pixelSat = maxC > 0 ? (maxC - minC) / maxC : 0;
      const effSat = satMul + vibAmt * (1 - pixelSat);
      r = gray + (r - gray) * effSat;
      g = gray + (g - gray) * effSat;
      b = gray + (b - gray) * effSat;

      // HSL 8-band mixer
      if (hasHsl) {
        const [hh, ss, ll] = rgbToHsl(clamp(r), clamp(g), clamp(b));
        const band = getHslBand(hh);
        const dH = adj.hueShift[band] || 0;
        const dS = adj.satShift[band] || 0;
        const dL = adj.lumShift[band] || 0;
        if (dH !== 0 || dS !== 0 || dL !== 0) {
          const nh = (hh + dH + 360) % 360;
          const ns = Math.max(0, Math.min(1, ss * (1 + dS / 100)));
          const nl = Math.max(0, Math.min(1, ll + dL / 200));
          [r, g, b] = hslToRgb(nh, ns, nl);
        }
      }

      // B&W channel mixer
      if (adj.bwEnabled) {
        const sumW = Math.max(1, adj.bwRed + adj.bwGreen + adj.bwBlue);
        const bw = (r * adj.bwRed + g * adj.bwGreen + b * adj.bwBlue) / sumW;
        r = bw; g = bw; b = bw;
      }

      // Split toning
      if (adj.splitHighlightSat > 0 && lum > 0.5) {
        const wgt = (adj.splitHighlightSat / 100) * 0.4 * ((lum - 0.5) * 2);
        r = r * (1 - wgt) + shR * wgt;
        g = g * (1 - wgt) + shG * wgt;
        b = b * (1 - wgt) + shB * wgt;
      }
      if (adj.splitShadowSat > 0 && lum < 0.5) {
        const wgt = (adj.splitShadowSat / 100) * 0.4 * ((0.5 - lum) * 2);
        r = r * (1 - wgt) + ssR * wgt;
        g = g * (1 - wgt) + ssG * wgt;
        b = b * (1 - wgt) + ssB * wgt;
      }

      // Fade & Curves
      if (fadeFloor > 0) {
        r = fadeFloor + (r * (255 - fadeFloor)) / 255;
        g = fadeFloor + (g * (255 - fadeFloor)) / 255;
        b = fadeFloor + (b * (255 - fadeFloor)) / 255;
      }
      r = lutMaster[lutR[clamp(Math.round(r))]];
      g = lutMaster[lutG[clamp(Math.round(g))]];
      b = lutMaster[lutB[clamp(Math.round(b))]];

      // Vignette & Mask
      if (adj.vignette !== 0 || adj.maskType !== 'none') {
        const dx = x - cx;
        const dy = y - cy;
        const distNorm = Math.sqrt(dx * dx + dy * dy) / maxDist;
        if (adj.vignette !== 0) {
          const vig = Math.max(0, 1 - (adj.vignette / 100) * distNorm * distNorm * 1.4);
          r *= vig; g *= vig; b *= vig;
        }
        if (adj.maskType !== 'none') {
          const feather = Math.max(0.05, adj.maskFeather / 100);
          let m = adj.maskType === 'radial' ? 1 - Math.min(1, distNorm / feather) : 1 - Math.min(1, Math.abs(y - cy) / (cy * feather));
          if (adj.maskInvert) m = 1 - m;
          r = orig[i] * (1 - m) + r * m;
          g = orig[i + 1] * (1 - m) + g * m;
          b = orig[i + 2] * (1 - m) + b * m;
        }
      }

      // Film grain
      if (adj.grain > 0) {
        const noise = (((x * 374761393 + y * 668265263) ^ (x * y)) & 255) - 128;
        const gAmt = (noise / 128) * adj.grain * 0.55;
        r += gAmt; g += gAmt; b += gAmt;
      }

      const fr = clamp(Math.round(r));
      const fg = clamp(Math.round(g));
      const fb = clamp(Math.round(b));

      data[i] = fr;
      data[i + 1] = fg;
      data[i + 2] = fb;
      data[i + 3] = a;

      if ((x & 1) === 0 && (y & 1) === 0) {
        histR[fr >> 2]++;
        histG[fg >> 2]++;
        histB[fb >> 2]++;
      }
    }
  }

  tCtx.putImageData(imgData, 0, 0);

  // Lens Flare overlay
  if (adj.lensFlare > 0) {
    const fx = w * 0.72;
    const fy = h * 0.24;
    const rad = Math.max(w, h) * 0.45;
    const grad = tCtx.createRadialGradient(fx, fy, 4, fx, fy, rad);
    grad.addColorStop(0, `rgba(255, 244, 214, ${(adj.lensFlare / 100) * 0.85})`);
    grad.addColorStop(0.25, `rgba(251, 146, 60, ${(adj.lensFlare / 100) * 0.42})`);
    grad.addColorStop(0.6, `rgba(192, 132, 252, ${(adj.lensFlare / 100) * 0.16})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    tCtx.save();
    tCtx.globalCompositeOperation = 'screen';
    tCtx.fillStyle = grad;
    tCtx.fillRect(0, 0, w, h);
    tCtx.restore();
  }

  return {histR, histG, histB};
}
