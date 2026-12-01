import React, {useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  Bluetooth,
  Cable,
  Camera,
  Check,
  Download,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Loader2,
  Maximize2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import {useStudio} from '../context/StudioContext';
import {
  CANON_EOS_R_MODELS,
  CameraPhoto,
  CanonConnectionMethod,
  ConnectedCanonCamera,
  connectCanonRByBluetooth,
  connectCanonRByUsbCable,
  connectCanonRByWifi,
  loadPhotosFromUsbFiles,
} from '../utils/canonRBridge';

async function imageUrlToDataUrl(url: string): Promise<{dataUrl: string; width: number; height: number}> {
  if (url.startsWith('data:')) {
    return await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve({dataUrl: url, width: img.naturalWidth || 1200, height: img.naturalHeight || 800});
      img.onerror = () => resolve({dataUrl: url, width: 1200, height: 800});
      img.src = url;
    });
  }
  const res = await fetch(url);
  const blob = await res.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
    reader.readAsDataURL(blob);
  });
  return await new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({dataUrl, width: img.naturalWidth || 1200, height: img.naturalHeight || 800});
    img.onerror = () => resolve({dataUrl, width: 1200, height: 800});
    img.src = dataUrl;
  });
}

function methodLabel(method: CanonConnectionMethod, t: (es: string, en: string) => string): string {
  if (method === 'wifi') return 'Wi-Fi (CCAPI)';
  if (method === 'bluetooth') return 'Bluetooth BLE';
  return t('Cable USB (Sin OTG)', 'USB Cable (No OTG)');
}

function MethodIcon({method, className}: {method: CanonConnectionMethod; className?: string}) {
  if (method === 'wifi') return <Wifi className={className} />;
  if (method === 'bluetooth') return <Bluetooth className={className} />;
  return <Cable className={className} />;
}

export const CanonRConnect: React.FC = () => {
  const {t, addToLibrary, openInPhotoEditor, notify} = useStudio();

  const [cameras, setCameras] = useState<ConnectedCanonCamera[]>([]);
  const [activeCameraId, setActiveCameraId] = useState<string | null>(null);
  const [wifiAddress, setWifiAddress] = useState('192.168.1.2');
  const [selectedCableModel, setSelectedCableModel] =
    useState<(typeof CANON_EOS_R_MODELS)[number]>('EOS R5');
  const [loadingMethod, setLoadingMethod] = useState<CanonConnectionMethod | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<CameraPhoto | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [searchPhoto, setSearchPhoto] = useState('');

  const folderInputRef = useRef<HTMLInputElement>(null);
  const filesInputRef = useRef<HTMLInputElement>(null);

  const activeCamera = useMemo(
    () => cameras.find((c) => c.id === activeCameraId) || cameras[0] || null,
    [cameras, activeCameraId]
  );

  const visiblePhotos = useMemo(() => {
    if (!activeCamera) return [];
    const q = searchPhoto.trim().toLowerCase();
    if (!q) return activeCamera.photos;
    return activeCamera.photos.filter(
      (p) => p.filename.toLowerCase().includes(q) || p.format.toLowerCase().includes(q)
    );
  }, [activeCamera, searchPhoto]);

  const registerCamera = (cam: ConnectedCanonCamera) => {
    setCameras((prev) => {
      const exists = prev.some((c) => c.id === cam.id);
      if (exists) {
        return prev.map((c) => (c.id === cam.id ? cam : c));
      }
      return [cam, ...prev];
    });
    setActiveCameraId(cam.id);
  };

  const handleConnectWifi = async () => {
    if (!wifiAddress.trim()) {
      setErrorMsg(t('Ingresa la dirección IP de tu cámara Canon EOS R.', 'Enter your Canon EOS R IP address.'));
      return;
    }
    setErrorMsg(null);
    setLoadingMethod('wifi');
    try {
      const cam = await connectCanonRByWifi(wifiAddress);
      registerCamera(cam);
      notify(
        t(
          `${cam.modelName} conectada por Wi-Fi (${cam.photos.length} fotos)`,
          `${cam.modelName} connected via Wi-Fi (${cam.photos.length} photos)`
        )
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingMethod(null);
    }
  };

  const handleConnectBluetooth = async () => {
    setErrorMsg(null);
    setLoadingMethod('bluetooth');
    try {
      const cam = await connectCanonRByBluetooth();
      registerCamera(cam);
      notify(t(`${cam.modelName} conectada por Bluetooth`, `${cam.modelName} connected via Bluetooth`));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.toLowerCase().includes('cancelled') && !msg.toLowerCase().includes('canceled')) {
        setErrorMsg(msg);
      }
    } finally {
      setLoadingMethod(null);
    }
  };

  const handleConnectUsbDirect = async () => {
    setErrorMsg(null);
    setLoadingMethod('usb-cable');
    try {
      const cam = await connectCanonRByUsbCable();
      registerCamera(cam);
      notify(
        t(
          `${cam.modelName} conectada por Cable USB (${cam.photos.length} fotos)`,
          `${cam.modelName} connected via USB Cable (${cam.photos.length} photos)`
        )
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.toLowerCase().includes('no device selected')) {
        setErrorMsg(msg);
      }
    } finally {
      setLoadingMethod(null);
    }
  };

  const handleUsbFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setErrorMsg(null);
    setLoadingMethod('usb-cable');
    try {
      const cam = await loadPhotosFromUsbFiles(files, selectedCableModel);
      if (cam.photos.length === 0) {
        setErrorMsg(
          t(
            'No se encontraron fotos (.JPG, .CR3, .HIF, .PNG) en la carpeta seleccionada de la cámara.',
            'No photos (.JPG, .CR3, .HIF, .PNG) found in the selected camera folder.'
          )
        );
      } else {
        registerCamera(cam);
        notify(
          t(
            `${cam.modelName}: ${cam.photos.length} fotos cargadas por Cable USB`,
            `${cam.modelName}: ${cam.photos.length} photos loaded via USB Cable`
          )
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingMethod(null);
      e.target.value = '';
    }
  };

  const handleRefreshActiveWifi = async () => {
    if (!activeCamera || activeCamera.method !== 'wifi') return;
    setErrorMsg(null);
    setLoadingMethod('wifi');
    try {
      const refreshed = await connectCanonRByWifi(activeCamera.addressLabel);
      registerCamera({...refreshed, id: activeCamera.id});
      notify(t('Lista de fotos actualizada', 'Photo list refreshed'));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingMethod(null);
    }
  };

  const handleDisconnectCamera = (camId: string) => {
    setCameras((prev) => {
      const next = prev.filter((c) => c.id !== camId);
      if (activeCameraId === camId) {
        setActiveCameraId(next[0]?.id || null);
      }
      return next;
    });
    notify(t('Cámara desconectada', 'Camera disconnected'));
  };

  const handleSavePhotoToLibrary = async (photo: CameraPhoto, openEditor = false) => {
    setSavingId(photo.id);
    try {
      const {dataUrl, width, height} = await imageUrlToDataUrl(photo.fullUrl);
      const item = {
        id: `eosr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: photo.filename.replace(/\.[^.]+$/, ''),
        kind: 'photo' as const,
        dataUrl,
        thumbnailUrl: dataUrl,
        width,
        height,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        folder: activeCamera?.modelName || 'Canon EOS R',
        favorite: false,
      };
      await addToLibrary(item);
      setSavedIds((prev) => ({...prev, [photo.id]: true}));
      if (openEditor) {
        openInPhotoEditor(item);
        notify(t('Foto abierta en Fotografía y Retoque IA', 'Photo opened in Photo Studio'));
      } else {
        notify(t('Foto guardada en tu Biblioteca', 'Photo saved to Library'));
      }
    } catch {
      setErrorMsg(
        t(
          'No se pudo descargar la foto desde la cámara. Verifica que siga conectada.',
          'Could not fetch photo from camera. Make sure it is still connected.'
        )
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleDownloadPhoto = async (photo: CameraPhoto) => {
    try {
      const {dataUrl} = await imageUrlToDataUrl(photo.fullUrl);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = photo.filename.replace(/\.(cr3|hif|heif)$/i, '.jpg');
      a.click();
      notify(t('Foto descargada', 'Photo downloaded'));
    } catch {
      setErrorMsg(t('Error al descargar la foto', 'Error downloading photo'));
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div
        className="rounded-2xl border p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
        style={{
          backgroundColor: 'var(--studio-card)',
          borderColor: 'var(--studio-border)',
        }}
      >
        <div className="flex items-start gap-3.5">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-lg"
            style={{
              background: 'linear-gradient(135deg, var(--studio-accent), var(--studio-accent-2))',
              boxShadow: '0 6px 20px var(--studio-glow)',
            }}
          >
            <Camera className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold">
                {t('Cámaras Canon Línea EOS R', 'Canon EOS R Line Cameras')}
              </h1>
              <span
                className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold flex items-center gap-1 border"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--studio-accent) 18%, transparent)',
                  borderColor: 'var(--studio-accent)',
                  color: 'var(--studio-accent-2)',
                }}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {t('Solo Línea EOS R · Solo Fotos', 'EOS R Line Only · Photos Only')}
              </span>
            </div>
            <p className="text-xs sm:text-sm mt-1" style={{color: 'var(--studio-text-muted)'}}>
              {t(
                'Conecta únicamente cámaras Canon EOS R por Wi-Fi, Bluetooth o Cable USB sin requerir OTG, y visualiza únicamente las fotos guardadas en cada cámara.',
                'Connect strictly Canon EOS R cameras via Wi-Fi, Bluetooth, or USB Cable without OTG, and view only the photos inside each camera.'
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 max-w-md">
          {CANON_EOS_R_MODELS.slice(0, 8).map((m) => (
            <span
              key={m}
              className="px-2 py-0.5 rounded-lg text-[10px] font-medium border"
              style={{
                backgroundColor: 'var(--studio-elevated)',
                borderColor: 'var(--studio-border)',
                color: 'var(--studio-text-muted)',
              }}
            >
              {m}
            </span>
          ))}
          <span
            className="px-2 py-0.5 rounded-lg text-[10px] font-medium border"
            style={{
              backgroundColor: 'var(--studio-elevated)',
              borderColor: 'var(--studio-border)',
              color: 'var(--studio-accent-2)',
            }}
          >
            + R10 / R50 / R100 / R / RP
          </span>
        </div>
      </div>

      {/* Error Message */}
      {errorMsg && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5 flex items-start justify-between gap-3 text-xs text-rose-200">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
          <button
            onClick={() => setErrorMsg(null)}
            className="p-1 rounded-lg hover:bg-white/10 shrink-0"
            aria-label="Cerrar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 3 Connection Methods Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 1. Wi-Fi (CCAPI) */}
        <div
          className="rounded-2xl border p-4 flex flex-col justify-between gap-3"
          style={{
            backgroundColor: 'var(--studio-card)',
            borderColor: 'var(--studio-border)',
          }}
        >
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center text-white"
                style={{backgroundColor: 'var(--studio-accent)'}}
              >
                <Wifi className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold">{t('1. Conexión Wi-Fi (CCAPI)', '1. Wi-Fi Connection (CCAPI)')}</h2>
                <p className="text-[11px]" style={{color: 'var(--studio-text-muted)'}}>
                  {t('Lee fotos inalámbricas de Canon EOS R', 'Reads wireless Canon EOS R photos')}
                </p>
              </div>
            </div>

            <label className="block text-[11px] font-medium mb-1" style={{color: 'var(--studio-text-muted)'}}>
              {t('IP o URL de la cámara EOS R', 'EOS R Camera IP or URL')}
            </label>
            <input
              type="text"
              value={wifiAddress}
              onChange={(e) => setWifiAddress(e.target.value)}
              placeholder="192.168.1.2"
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
              style={{
                backgroundColor: 'var(--studio-elevated)',
                borderColor: 'var(--studio-border)',
                color: 'var(--studio-text)',
              }}
            />
          </div>

          <button
            onClick={handleConnectWifi}
            disabled={loadingMethod !== null}
            className="w-full min-h-[42px] rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-2 hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
            style={{
              background: 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))',
            }}
          >
            {loadingMethod === 'wifi' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Wifi className="w-4 h-4" />
            )}
            <span>{t('Conectar EOS R por Wi-Fi', 'Connect EOS R via Wi-Fi')}</span>
          </button>
        </div>

        {/* 2. Bluetooth BLE */}
        <div
          className="rounded-2xl border p-4 flex flex-col justify-between gap-3"
          style={{
            backgroundColor: 'var(--studio-card)',
            borderColor: 'var(--studio-border)',
          }}
        >
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white bg-sky-500">
                <Bluetooth className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold">{t('2. Conexión Bluetooth BLE', '2. Bluetooth BLE Connection')}</h2>
                <p className="text-[11px]" style={{color: 'var(--studio-text-muted)'}}>
                  {t('Emparejamiento exclusivo Canon EOS R', 'Exclusive Canon EOS R pairing')}
                </p>
              </div>
            </div>
            <p className="text-xs leading-relaxed" style={{color: 'var(--studio-text-muted)'}}>
              {t(
                'Activa Bluetooth en tu cámara Canon EOS R (Menú → Red → Bluetooth) y pulsa el botón para vincularla. Cualquier cámara que no sea EOS R será rechazada.',
                'Turn on Bluetooth on your Canon EOS R camera and tap below to pair. Any non-EOS R camera is strictly rejected.'
              )}
            </p>
          </div>

          <button
            onClick={handleConnectBluetooth}
            disabled={loadingMethod !== null}
            className="w-full min-h-[42px] rounded-xl text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
          >
            {loadingMethod === 'bluetooth' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Bluetooth className="w-4 h-4" />
            )}
            <span>{t('Buscar EOS R por Bluetooth', 'Scan EOS R via Bluetooth')}</span>
          </button>
        </div>

        {/* 3. Cable USB SIN requerir OTG */}
        <div
          className="rounded-2xl border p-4 flex flex-col justify-between gap-3"
          style={{
            backgroundColor: 'var(--studio-card)',
            borderColor: 'var(--studio-border)',
          }}
        >
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center text-white"
                style={{backgroundColor: 'var(--studio-accent-2)'}}
              >
                <Cable className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold">{t('3. Cable USB (Sin OTG)', '3. USB Cable (No OTG)')}</h2>
                <p className="text-[11px]" style={{color: 'var(--studio-text-muted)'}}>
                  {t('Conexión por cable sin adaptadores OTG', 'Direct cable without OTG requirement')}
                </p>
              </div>
            </div>

            <label className="block text-[11px] font-medium mb-1" style={{color: 'var(--studio-text-muted)'}}>
              {t('Modelo de cámara Canon EOS R conectada', 'Connected Canon EOS R Model')}
            </label>
            <select
              value={selectedCableModel}
              onChange={(e) =>
                setSelectedCableModel(e.target.value as (typeof CANON_EOS_R_MODELS)[number])
              }
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none mb-2"
              style={{
                backgroundColor: 'var(--studio-elevated)',
                borderColor: 'var(--studio-border)',
                color: 'var(--studio-text)',
              }}
            >
              {CANON_EOS_R_MODELS.map((model) => (
                <option key={model} value={model}>
                  Canon {model}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              onClick={handleConnectUsbDirect}
              disabled={loadingMethod !== null}
              className="min-h-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--studio-elevated)',
                borderColor: 'var(--studio-border)',
              }}
            >
              {loadingMethod === 'usb-cable' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Cable className="w-3.5 h-3.5" style={{color: 'var(--studio-accent-2)'}} />
              )}
              <span>{t('Detectar USB', 'Detect USB')}</span>
            </button>

            <button
              onClick={() => folderInputRef.current?.click()}
              disabled={loadingMethod !== null}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-1.5 hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
              style={{
                background: 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))',
              }}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>{t('Leer Fotos DCIM', 'Read DCIM Photos')}</span>
            </button>
          </div>

          <button
            onClick={() => filesInputRef.current?.click()}
            className="text-[11px] underline text-center cursor-pointer opacity-80 hover:opacity-100"
            style={{color: 'var(--studio-accent-2)'}}
          >
            {t('O seleccionar fotos individuales (.JPG / .CR3 / .HIF)', 'Or pick individual photos (.JPG / .CR3 / .HIF)')}
          </button>

          {/* Hidden inputs for zero-OTG USB cable folder/file reading */}
          <input
            ref={folderInputRef}
            type="file"
            multiple
            webkitdirectory=""
            onChange={handleUsbFilesSelected}
            className="hidden"
          />
          <input
            ref={filesInputRef}
            type="file"
            multiple
            accept=".jpg,.jpeg,.cr3,.hif,.heif,.png"
            onChange={handleUsbFilesSelected}
            className="hidden"
          />
        </div>
      </div>

      {/* Connected Cameras Bar */}
      {cameras.length > 0 && (
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{
            backgroundColor: 'var(--studio-card)',
            borderColor: 'var(--studio-border)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Layers className="w-4 h-4" style={{color: 'var(--studio-accent-2)'}} />
              <span>
                {t('Cámaras EOS R Conectadas', 'Connected EOS R Cameras')} ({cameras.length})
              </span>
            </h2>
            {activeCamera?.method === 'wifi' && (
              <button
                onClick={handleRefreshActiveWifi}
                disabled={loadingMethod !== null}
                className="px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 hover:bg-white/10 cursor-pointer"
                style={{borderColor: 'var(--studio-border)'}}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingMethod === 'wifi' ? 'animate-spin' : ''}`} />
                <span>{t('Actualizar fotos', 'Refresh photos')}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {cameras.map((cam) => {
              const isSelected = activeCamera?.id === cam.id;
              return (
                <div
                  key={cam.id}
                  onClick={() => setActiveCameraId(cam.id)}
                  className="rounded-xl border px-3.5 py-2.5 flex items-center gap-3 cursor-pointer transition-all"
                  style={{
                    background: isSelected
                      ? 'linear-gradient(90deg, color-mix(in srgb, var(--studio-accent) 26%, var(--studio-elevated)), color-mix(in srgb, var(--studio-accent-2) 18%, var(--studio-elevated)))'
                      : 'var(--studio-elevated)',
                    borderColor: isSelected ? 'var(--studio-accent)' : 'var(--studio-border)',
                  }}
                >
                  <MethodIcon method={cam.method} className="w-4 h-4 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{cam.modelName}</div>
                    <div className="text-[10px]" style={{color: 'var(--studio-text-muted)'}}>
                      {methodLabel(cam.method, t)} · {cam.photos.length} {t('fotos', 'photos')}
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDisconnectCamera(cam.id);
                    }}
                    className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                    title={t('Desconectar cámara', 'Disconnect camera')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          {activeCamera?.statusNote && (
            <div
              className="rounded-xl border px-3.5 py-2.5 text-xs"
              style={{
                backgroundColor: 'var(--studio-elevated)',
                borderColor: 'var(--studio-border)',
                color: 'var(--studio-text-muted)',
              }}
            >
              {activeCamera.statusNote}
            </div>
          )}
        </div>
      )}

      {/* Photos Only Gallery for Active Camera */}
      <div
        className="rounded-2xl border p-4 sm:p-5"
        style={{
          backgroundColor: 'var(--studio-card)',
          borderColor: 'var(--studio-border)',
        }}
      >
        {!activeCamera ? (
          <div className="py-12 text-center max-w-md mx-auto space-y-3">
            <div
              className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center"
              style={{backgroundColor: 'var(--studio-elevated)'}}
            >
              <ImageIcon className="w-7 h-7" style={{color: 'var(--studio-accent-2)'}} />
            </div>
            <h3 className="text-base font-bold">
              {t('Ninguna cámara Canon EOS R conectada aún', 'No Canon EOS R camera connected yet')}
            </h3>
            <p className="text-xs leading-relaxed" style={{color: 'var(--studio-text-muted)'}}>
              {t(
                'Conecta una o varias cámaras de la línea Canon EOS R usando Wi-Fi, Bluetooth o Cable USB (sin OTG). Al conectarla verás aquí únicamente las fotos que contiene cada cámara.',
                'Connect one or more Canon EOS R cameras via Wi-Fi, Bluetooth, or USB Cable (no OTG). Once connected, only the photos inside each camera will appear here.'
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold flex items-center gap-2">
                  <ImageIcon className="w-4 h-4" style={{color: 'var(--studio-accent-2)'}} />
                  <span>
                    {t('Fotos en', 'Photos in')} {activeCamera.modelName} ({visiblePhotos.length})
                  </span>
                </h2>
                <p className="text-[11px]" style={{color: 'var(--studio-text-muted)'}}>
                  {t(
                    'Se muestran únicamente archivos de fotografía (.JPG, .CR3, .HIF, .PNG) de esta cámara.',
                    'Showing only still photo files (.JPG, .CR3, .HIF, .PNG) from this camera.'
                  )}
                </p>
              </div>

              {activeCamera.photos.length > 0 && (
                <input
                  type="text"
                  value={searchPhoto}
                  onChange={(e) => setSearchPhoto(e.target.value)}
                  placeholder={t('Filtrar por nombre o formato...', 'Filter by name or format...')}
                  className="px-3 py-2 rounded-xl border text-xs outline-none sm:w-60"
                  style={{
                    backgroundColor: 'var(--studio-elevated)',
                    borderColor: 'var(--studio-border)',
                    color: 'var(--studio-text)',
                  }}
                />
              )}
            </div>

            {visiblePhotos.length === 0 ? (
              <div className="py-10 text-center text-xs" style={{color: 'var(--studio-text-muted)'}}>
                {activeCamera.photos.length === 0
                  ? t(
                      'No hay fotos cargadas todavía para esta cámara. Si conectaste por Bluetooth o Cable USB MTP, pulsa "Leer Fotos DCIM" para abrir la carpeta de fotos de la cámara.',
                      'No photos loaded yet for this camera. If paired via Bluetooth or MTP USB cable, tap "Read DCIM Photos" to load the camera photo folder.'
                    )
                  : t('Ninguna foto coincide con tu búsqueda.', 'No photos match your filter.')}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
                {visiblePhotos.map((photo) => {
                  const isBusy = savingId === photo.id;
                  const isSaved = savedIds[photo.id];
                  return (
                    <div
                      key={photo.id}
                      className="rounded-2xl border overflow-hidden flex flex-col group"
                      style={{
                        backgroundColor: 'var(--studio-elevated)',
                        borderColor: 'var(--studio-border)',
                      }}
                    >
                      <div
                        className="relative aspect-[4/3] bg-black/40 overflow-hidden cursor-pointer"
                        onClick={() => setPreviewPhoto(photo)}
                      >
                        <img
                          src={photo.previewUrl}
                          alt={photo.filename}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-bold bg-black/70 text-white">
                          {photo.format}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewPhoto(photo);
                          }}
                          className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/60 text-white opacity-85 hover:opacity-100 cursor-pointer"
                          title={t('Ampliar foto', 'Zoom photo')}
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="p-2.5 space-y-2">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold truncate">{photo.filename}</span>
                          {photo.sizeBytes && (
                            <span className="text-[10px] shrink-0" style={{color: 'var(--studio-text-muted)'}}>
                              {(photo.sizeBytes / (1024 * 1024)).toFixed(1)} MB
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-3 gap-1.5">
                          <button
                            onClick={() => handleSavePhotoToLibrary(photo, true)}
                            disabled={isBusy}
                            className="col-span-2 py-1.5 px-2 rounded-lg text-[11px] font-semibold text-white flex items-center justify-center gap-1 hover:brightness-110 cursor-pointer disabled:opacity-50"
                            style={{
                              background: 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))',
                            }}
                          >
                            {isBusy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Sparkles className="w-3 h-3" />
                            )}
                            <span>{t('Editar', 'Edit')}</span>
                          </button>

                          <div className="flex gap-1">
                            <button
                              onClick={() => handleSavePhotoToLibrary(photo, false)}
                              disabled={isBusy}
                              className="flex-1 py-1.5 rounded-lg border flex items-center justify-center hover:bg-white/10 cursor-pointer"
                              style={{borderColor: 'var(--studio-border)'}}
                              title={t('Guardar en Biblioteca', 'Save to Library')}
                            >
                              {isSaved ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Layers className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              onClick={() => handleDownloadPhoto(photo)}
                              className="flex-1 py-1.5 rounded-lg border flex items-center justify-center hover:bg-white/10 cursor-pointer"
                              style={{borderColor: 'var(--studio-border)'}}
                              title={t('Descargar foto', 'Download photo')}
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Full Photo Preview Modal */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="max-w-4xl w-full rounded-3xl border overflow-hidden shadow-2xl"
            style={{
              backgroundColor: 'var(--studio-card)',
              borderColor: 'var(--studio-border)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-4 py-3 border-b flex items-center justify-between gap-3"
              style={{borderColor: 'var(--studio-border)'}}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-black/50 text-white">
                  {previewPhoto.format}
                </span>
                <span className="text-sm font-bold truncate">{previewPhoto.filename}</span>
              </div>
              <button
                onClick={() => setPreviewPhoto(null)}
                className="p-1.5 rounded-xl hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-black flex items-center justify-center max-h-[68vh] overflow-hidden">
              <img
                src={previewPhoto.fullUrl}
                alt={previewPhoto.filename}
                className="max-h-[68vh] w-auto object-contain"
              />
            </div>

            <div className="p-4 flex flex-wrap items-center justify-end gap-2">
              <button
                onClick={() => handleDownloadPhoto(previewPhoto)}
                className="px-4 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 hover:bg-white/10 cursor-pointer"
                style={{borderColor: 'var(--studio-border)'}}
              >
                <Download className="w-4 h-4" />
                <span>{t('Descargar Foto', 'Download Photo')}</span>
              </button>
              <button
                onClick={() => {
                  const target = previewPhoto;
                  setPreviewPhoto(null);
                  handleSavePhotoToLibrary(target, true);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
                style={{
                  background: 'linear-gradient(90deg, var(--studio-accent), var(--studio-accent-2))',
                }}
              >
                <Sparkles className="w-4 h-4" />
                <span>{t('Abrir en Fotografía IA', 'Open in Photo Studio')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
