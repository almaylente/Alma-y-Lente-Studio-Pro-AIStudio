export const CANON_EOS_R_MODELS = [
  'EOS R1',
  'EOS R3',
  'EOS R5 Mark II',
  'EOS R5 C',
  'EOS R5',
  'EOS R6 Mark II',
  'EOS R6',
  'EOS R7',
  'EOS R8',
  'EOS R10',
  'EOS R50',
  'EOS R100',
  'EOS RP',
  'EOS R',
] as const;

export type CanonConnectionMethod = 'wifi' | 'bluetooth' | 'usb-cable';

export interface CameraPhoto {
  id: string;
  filename: string;
  format: 'JPG' | 'CR3' | 'HIF' | 'PNG';
  sizeBytes?: number;
  previewUrl: string;
  fullUrl: string;
  dateLabel?: string;
}

export interface ConnectedCanonCamera {
  id: string;
  modelName: string;
  method: CanonConnectionMethod;
  addressLabel: string;
  connectedAt: number;
  photos: CameraPhoto[];
  statusNote?: string;
}

/**
 * Strictly validates that a camera model belongs ONLY to the Canon EOS R line.
 * Rejects EOS M, EOS D/5D/6D/Rebel, PowerShot, and any non-Canon cameras.
 */
export function isCanonEOSRModel(rawName: string | undefined | null): string | null {
  if (!rawName) return null;
  const normalized = rawName.trim().toUpperCase().replace(/\s+/g, ' ');
  // Reject non-EOS R lines explicitly
  if (
    normalized.includes('EOS M') ||
    normalized.includes('REBEL') ||
    normalized.includes('POWERSHOT') ||
    normalized.includes('SONY') ||
    normalized.includes('NIKON') ||
    normalized.includes('FUJI') ||
    normalized.includes('LUMIX')
  ) {
    return null;
  }
  for (const model of CANON_EOS_R_MODELS) {
    const target = model.toUpperCase();
    if (normalized === target || normalized.includes(`CANON ${target}`) || normalized.includes(target)) {
      // Ensure "EOS R" doesn't falsely match "EOS REBEL" or "EOS R..." unknown
      if (model === 'EOS R' && /EOS R[A-Z0-9]/.test(normalized) && !normalized.includes('EOS R ')) {
        continue;
      }
      return `Canon ${model}`;
    }
  }
  return null;
}

/**
 * Strictly accepts ONLY still photo formats stored on the camera (no videos, no audio, no system files).
 */
export function isCameraPhotoFile(filename: string): boolean {
  const lower = filename.toLowerCase();
  return (
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.cr3') ||
    lower.endsWith('.hif') ||
    lower.endsWith('.heif') ||
    lower.endsWith('.png')
  );
}

export function getPhotoFormatBadge(filename: string): CameraPhoto['format'] {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.cr3')) return 'CR3';
  if (lower.endsWith('.hif') || lower.endsWith('.heif')) return 'HIF';
  if (lower.endsWith('.png')) return 'PNG';
  return 'JPG';
}

/**
 * Extracts the embedded high-resolution JPEG preview from a Canon EOS R .CR3 RAW file
 * completely client-side so .CR3 camera photos render immediately offline.
 */
export async function extractCr3PreviewDataUrl(buffer: ArrayBuffer): Promise<string | null> {
  const bytes = new Uint8Array(buffer);
  let largestStart = -1;
  let largestEnd = -1;
  let largestLen = 0;

  for (let i = 0; i < bytes.length - 4; i++) {
    if (bytes[i] === 0xff && bytes[i + 1] === 0xd8 && bytes[i + 2] === 0xff) {
      // Find matching EOI 0xFF 0xD9
      for (let j = i + 256; j < bytes.length - 1; j++) {
        if (bytes[j] === 0xff && bytes[j + 1] === 0xd9) {
          const len = j + 2 - i;
          if (len > largestLen && len > 8192) {
            largestLen = len;
            largestStart = i;
            largestEnd = j + 2;
          }
          i = j + 1;
          break;
        }
      }
    }
  }

  if (largestStart === -1) return null;
  const slice = bytes.slice(largestStart, largestEnd);
  const blob = new Blob([slice], {type: 'image/jpeg'});
  return await new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

/**
 * 1. Wi-Fi Connection via Canon CCAPI (Canon Camera Control API)
 * Connects to camera IP, validates Canon EOS R model, and fetches ONLY photos.
 */
export async function connectCanonRByWifi(ipOrUrl: string): Promise<ConnectedCanonCamera> {
  const cleaned = ipOrUrl.trim().replace(/\/+$/, '');
  const baseUrl = cleaned.startsWith('http') ? cleaned : `http://${cleaned}:8080`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  let deviceInfo: {productname?: string; serialnumber?: string} = {};
  try {
    const res = await fetch(`${baseUrl}/ccapi/ver100/deviceinformation`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    deviceInfo = await res.json();
  } catch (err) {
    clearTimeout(timeout);
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(
      `No se pudo establecer comunicación Wi-Fi CCAPI con ${baseUrl} (${msg}). Verifica que la cámara Canon EOS R tenga "Control mediante smartphone / CCAPI" activado en la misma red Wi-Fi.`
    );
  }

  const verifiedModel = isCanonEOSRModel(deviceInfo.productname);
  if (!verifiedModel) {
    throw new Error(
      `Cámara rechazada: "${deviceInfo.productname || 'Desconocida'}". Esta aplicación es compatible únicamente con cámaras de la línea Canon EOS R.`
    );
  }

  // Fetch ONLY photos from CCAPI storage paths
  const photos: CameraPhoto[] = [];
  const storagesRes = await fetch(`${baseUrl}/ccapi/ver100/contents`);
  if (storagesRes.ok) {
    const storagesJson = await storagesRes.json();
    const storageUrls: string[] = Array.isArray(storagesJson.url) ? storagesJson.url : [];

    for (const stUrl of storageUrls) {
      const fullSt = stUrl.startsWith('http') ? stUrl : `${baseUrl}${stUrl}`;
      const dirRes = await fetch(fullSt);
      if (!dirRes.ok) continue;
      const dirJson = await dirRes.json();
      const folderUrls: string[] = Array.isArray(dirJson.url) ? dirJson.url : [];

      for (const fUrl of folderUrls) {
        const fullFolder = fUrl.startsWith('http') ? fUrl : `${baseUrl}${fUrl}`;
        const filesRes = await fetch(`${fullFolder}?type=jpeg&kind=list`);
        const allRes = filesRes.ok ? filesRes : await fetch(fullFolder);
        if (!allRes.ok) continue;
        const filesJson = await allRes.json();
        const fileUrls: string[] = Array.isArray(filesJson.url) ? filesJson.url : [];

        for (const imgUrl of fileUrls) {
          const filename = imgUrl.split('/').pop() || 'IMG.JPG';
          if (!isCameraPhotoFile(filename)) continue;
          const abs = imgUrl.startsWith('http') ? imgUrl : `${baseUrl}${imgUrl}`;
          photos.push({
            id: `wifi-${filename}-${photos.length}`,
            filename,
            format: getPhotoFormatBadge(filename),
            previewUrl: `${abs}?kind=thumbnail`,
            fullUrl: abs,
          });
        }
      }
    }
  }

  return {
    id: `cam-wifi-${deviceInfo.serialnumber || Date.now()}`,
    modelName: verifiedModel,
    method: 'wifi',
    addressLabel: baseUrl,
    connectedAt: Date.now(),
    photos,
  };
}

/**
 * 2. Bluetooth BLE Connection (Web Bluetooth)
 * Strictly filters for Canon / EOS R Bluetooth advertisements and validates EOS R model.
 */
export async function connectCanonRByBluetooth(): Promise<ConnectedCanonCamera> {
  const nav = navigator as unknown as {
    bluetooth?: {
      requestDevice: (opts: unknown) => Promise<{
        id: string;
        name?: string;
        gatt?: {connect: () => Promise<{connected: boolean; getPrimaryServices: () => Promise<unknown[]>}>};
      }>;
    };
  };

  if (!nav.bluetooth) {
    throw new Error(
      'Web Bluetooth no está disponible en este navegador. Abre la app en Chrome para Android o escritorio con Bluetooth encendido.'
    );
  }

  const device = await nav.bluetooth.requestDevice({
    filters: [{namePrefix: 'Canon'}, {namePrefix: 'EOS R'}],
    optionalServices: ['device_information', '0000180a-0000-1000-8000-00805f9b34fb'],
  });

  const verifiedModel = isCanonEOSRModel(device.name);
  if (!verifiedModel) {
    throw new Error(
      `Dispositivo "${device.name || 'Desconocido'}" rechazado. Solo se admiten cámaras Canon de la línea EOS R.`
    );
  }

  if (device.gatt) {
    await device.gatt.connect();
  }

  return {
    id: `cam-bt-${device.id}`,
    modelName: verifiedModel,
    method: 'bluetooth',
    addressLabel: `Bluetooth BLE (${device.name || verifiedModel})`,
    connectedAt: Date.now(),
    photos: [],
    statusNote:
      'Cámara Canon EOS R emparejada por Bluetooth BLE. En Canon EOS R, Bluetooth activa el enlace y puedes completar la transferencia de fotos por Wi-Fi CCAPI o Cable USB.',
  };
}

/**
 * 3A. Direct USB Cable Connection via WebUSB (no OTG required on PC/Android Chrome supporting MTP/PTP)
 * Filters strictly for Canon Vendor ID (0x04a9) and verifies EOS R model.
 */
function buildPtpPacket(type: number, code: number, txId: number, params: number[] = []): ArrayBuffer {
  const len = 12 + params.length * 4;
  const buf = new ArrayBuffer(len);
  const view = new DataView(buf);
  view.setUint32(0, len, true);
  view.setUint16(4, type, true);
  view.setUint16(6, code, true);
  view.setUint32(8, txId, true);
  params.forEach((p, i) => view.setUint32(12 + i * 4, p, true));
  return buf;
}

export async function connectCanonRByUsbCable(): Promise<ConnectedCanonCamera> {
  const nav = navigator as unknown as {
    usb?: {
      requestDevice: (opts: {filters: Array<{vendorId: number}>}) => Promise<{
        productName?: string;
        serialNumber?: string;
        manufacturerName?: string;
        configuration: {
          interfaces: Array<{
            interfaceNumber: number;
            alternate: {
              interfaceClass: number;
              endpoints: Array<{endpointNumber: number; direction: 'in' | 'out'; type: string}>;
            };
          }>;
        } | null;
        open: () => Promise<void>;
        selectConfiguration: (n: number) => Promise<void>;
        claimInterface: (n: number) => Promise<void>;
        transferOut: (ep: number, data: ArrayBuffer) => Promise<unknown>;
        transferIn: (ep: number, len: number) => Promise<{data?: DataView}>;
      }>;
    };
  };

  if (!nav.usb) {
    throw new Error(
      'Conexión USB directa (WebUSB) no disponible en este navegador. Puedes usar la opción "Carpeta USB de Cámara (DCIM)" sin OTG.'
    );
  }

  const usbDevice = await nav.usb.requestDevice({
    filters: [{vendorId: 0x04a9}], // Canon Inc.
  });

  const verifiedModel = isCanonEOSRModel(usbDevice.productName);
  if (!verifiedModel) {
    throw new Error(
      `Cámara rechazada: "${usbDevice.productName || 'Desconocida'}". Solo se permite conectar cámaras de la línea Canon EOS R.`
    );
  }

  await usbDevice.open();
  if (!usbDevice.configuration) {
    await usbDevice.selectConfiguration(1);
  }

  const ptpIface = usbDevice.configuration?.interfaces.find(
    (iface) => iface.alternate.interfaceClass === 6
  );
  const photos: CameraPhoto[] = [];

  if (ptpIface) {
    try {
      await usbDevice.claimInterface(ptpIface.interfaceNumber);
      const outEp = ptpIface.alternate.endpoints.find((e) => e.direction === 'out' && e.type === 'bulk')?.endpointNumber;
      const inEp = ptpIface.alternate.endpoints.find((e) => e.direction === 'in' && e.type === 'bulk')?.endpointNumber;

      if (outEp && inEp) {
        // OpenSession (0x1002)
        await usbDevice.transferOut(outEp, buildPtpPacket(1, 0x1002, 1, [1]));
        await usbDevice.transferIn(inEp, 512);

        // GetStorageIDs (0x1004)
        await usbDevice.transferOut(outEp, buildPtpPacket(1, 0x1004, 2));
        const stRes = await usbDevice.transferIn(inEp, 1024);
        const storageIds: number[] = [];
        if (stRes.data && stRes.data.byteLength > 16) {
          const count = stRes.data.getUint32(12, true);
          for (let i = 0; i < Math.min(count, 4); i++) {
            storageIds.push(stRes.data.getUint32(16 + i * 4, true));
          }
        }

        // GetObjectHandles for JPEG (0x3801) & CR3/RAW (0xB108)
        let tx = 3;
        for (const sid of storageIds) {
          await usbDevice.transferOut(outEp, buildPtpPacket(1, 0x1007, tx++, [sid, 0x3801, 0xffffffff]));
          const hRes = await usbDevice.transferIn(inEp, 8192);
          if (hRes.data && hRes.data.byteLength > 16) {
            const count = hRes.data.getUint32(12, true);
            for (let i = 0; i < Math.min(count, 40); i++) {
              const handle = hRes.data.getUint32(16 + i * 4, true);
              // GetThumb (0x100A)
              await usbDevice.transferOut(outEp, buildPtpPacket(1, 0x100a, tx++, [handle]));
              const thumbRes = await usbDevice.transferIn(inEp, 65536);
              await usbDevice.transferIn(inEp, 512).catch(() => {});
              if (thumbRes.data && thumbRes.data.byteLength > 12) {
                const payloadLen = thumbRes.data.byteLength - 12;
                const payload = new Uint8Array(new ArrayBuffer(payloadLen));
                payload.set(
                  new Uint8Array(
                    thumbRes.data.buffer,
                    thumbRes.data.byteOffset + 12,
                    payloadLen
                  )
                );
                const blob = new Blob([payload], {type: 'image/jpeg'});
                const url = URL.createObjectURL(blob);
                photos.push({
                  id: `usb-${handle}`,
                  filename: `IMG_${handle.toString().padStart(4, '0')}.JPG`,
                  format: 'JPG',
                  previewUrl: url,
                  fullUrl: url,
                });
              }
            }
          }
        }
      }
    } catch {
      // Interface claimed by OS MTP driver; fallback note below handles DCIM folder access without OTG
    }
  }

  return {
    id: `cam-usb-${usbDevice.serialNumber || Date.now()}`,
    modelName: verifiedModel,
    method: 'usb-cable',
    addressLabel: `Cable USB (${usbDevice.serialNumber || 'Conectado'})`,
    connectedAt: Date.now(),
    photos,
    statusNote:
      photos.length === 0
        ? 'Cámara Canon EOS R detectada por cable USB. Si el sistema operativo controla el puerto MTP, usa "Leer Fotos del Cable (DCIM)" abajo para ver todas las fotos.'
        : undefined,
  };
}

/**
 * 3B. Standard Cable USB Photo Loader (no OTG required — reads DCIM folder over standard USB cable)
 * Accepts ONLY photo files (.JPG, .CR3, .HIF, .PNG) and binds them to the selected EOS R model.
 */
export async function loadPhotosFromUsbFiles(
  files: FileList | File[],
  selectedModel: (typeof CANON_EOS_R_MODELS)[number]
): Promise<ConnectedCanonCamera> {
  const verifiedModel = isCanonEOSRModel(selectedModel);
  if (!verifiedModel) {
    throw new Error('Modelo no válido: solo cámaras de la línea Canon EOS R.');
  }

  const fileArr = Array.from(files).filter((f) => isCameraPhotoFile(f.name));
  const photos: CameraPhoto[] = [];

  for (const file of fileArr) {
    const fmt = getPhotoFormatBadge(file.name);
    if (fmt === 'CR3') {
      const buf = await file.arrayBuffer();
      const preview = await extractCr3PreviewDataUrl(buf);
      if (preview) {
        photos.push({
          id: `cable-${file.name}-${file.lastModified}`,
          filename: file.name,
          format: 'CR3',
          sizeBytes: file.size,
          previewUrl: preview,
          fullUrl: preview,
          dateLabel: new Date(file.lastModified).toLocaleDateString(),
        });
      }
    } else {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.readAsDataURL(file);
      });
      photos.push({
        id: `cable-${file.name}-${file.lastModified}`,
        filename: file.name,
        format: fmt,
        sizeBytes: file.size,
        previewUrl: dataUrl,
        fullUrl: dataUrl,
        dateLabel: new Date(file.lastModified).toLocaleDateString(),
      });
    }
  }

  return {
    id: `cam-cable-${selectedModel}-${Date.now()}`,
    modelName: verifiedModel,
    method: 'usb-cable',
    addressLabel: 'Cable USB (Sin OTG)',
    connectedAt: Date.now(),
    photos,
  };
}
