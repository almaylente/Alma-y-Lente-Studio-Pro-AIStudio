import {LibraryItem, STUDIO_ASSETS} from '../types/studio';

const DB_NAME = 'AlmaYLenteStudioDB';
const DB_VERSION = 1;
const STORE_MEDIA = 'media';
const STORE_PROJECTS = 'projects';
const STORE_PRESETS = 'presets';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_MEDIA)) {
        db.createObjectStore(STORE_MEDIA, {keyPath: 'id'});
      }
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, {keyPath: 'id'});
      }
      if (!db.objectStoreNames.contains(STORE_PRESETS)) {
        db.createObjectStore(STORE_PRESETS, {keyPath: 'id'});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllMedia(): Promise<LibraryItem[]> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_MEDIA, 'readonly');
      const store = tx.objectStore(STORE_MEDIA);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as LibraryItem[]) || [];
        items.sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveMediaItem(item: LibraryItem): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_MEDIA, 'readwrite');
    tx.objectStore(STORE_MEDIA).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteMediaItem(id: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_MEDIA, 'readwrite');
    tx.objectStore(STORE_MEDIA).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function seedInitialLibraryIfEmpty(): Promise<LibraryItem[]> {
  const existing = await getAllMedia();
  if (existing.length > 0) {
    localStorage.setItem('alma_lente_seeded', '1');
    return existing;
  }
  if (localStorage.getItem('alma_lente_seeded') === '1') {
    return [];
  }
  localStorage.setItem('alma_lente_seeded', '1');

  const now = Date.now();
  const samples: LibraryItem[] = [
    {
      id: 'sample-portrait',
      title: 'Retrato Hora Dorada',
      kind: 'photo',
      dataUrl: STUDIO_ASSETS.portraitSample,
      thumbnailUrl: STUDIO_ASSETS.portraitSample,
      width: 1200,
      height: 900,
      createdAt: now - 400000,
      updatedAt: now - 400000,
      folder: 'Retratos',
      favorite: true,
    },
    {
      id: 'sample-landscape',
      title: 'Lago Alpino y Flores',
      kind: 'photo',
      dataUrl: STUDIO_ASSETS.natureSample,
      thumbnailUrl: STUDIO_ASSETS.natureSample,
      width: 1200,
      height: 900,
      createdAt: now - 300000,
      updatedAt: now - 300000,
      folder: 'Paisajes',
      favorite: true,
    },
    {
      id: 'sample-cinema',
      title: 'Costa Crepúsculo Cine',
      kind: 'photo',
      dataUrl: STUDIO_ASSETS.videoCinema,
      thumbnailUrl: STUDIO_ASSETS.videoCinema,
      width: 1280,
      height: 720,
      createdAt: now - 200000,
      updatedAt: now - 200000,
      folder: 'Cine',
      favorite: false,
    },
    {
      id: 'sample-anime',
      title: 'Ilustración Neón Lavanda',
      kind: 'drawing',
      dataUrl: STUDIO_ASSETS.animeSample,
      thumbnailUrl: STUDIO_ASSETS.animeSample,
      width: 1200,
      height: 900,
      createdAt: now - 100000,
      updatedAt: now - 100000,
      folder: 'Ilustraciones',
      favorite: true,
    },
  ];

  for (const s of samples) {
    await saveMediaItem(s);
  }
  return samples;
}

export async function saveKVProject(id: string, payload: unknown): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, 'readwrite');
    tx.objectStore(STORE_PROJECTS).put({id, payload, updatedAt: Date.now()});
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllKVProjects(): Promise<Array<{id: string; payload: any; updatedAt: number}>> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readonly');
      const req = tx.objectStore(STORE_PROJECTS).getAll();
      req.onsuccess = () => resolve((req.result as any[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function deleteKVProject(id: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, 'readwrite');
    tx.objectStore(STORE_PROJECTS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function exportFullBackup(): Promise<string> {
  const media = await getAllMedia();
  const projects = await getAllKVProjects();
  const theme = localStorage.getItem('alma_lente_theme');
  const lang = localStorage.getItem('alma_lente_lang');
  return JSON.stringify(
    {
      app: 'Alma y Lente Studio Pro',
      exportedAt: new Date().toISOString(),
      theme: theme ? JSON.parse(theme) : null,
      lang,
      media,
      projects,
    },
    null,
    2
  );
}

export async function importFullBackup(jsonText: string): Promise<number> {
  const parsed = JSON.parse(jsonText);
  let count = 0;
  if (Array.isArray(parsed.media)) {
    for (const item of parsed.media) {
      if (item && item.id) {
        await saveMediaItem(item);
        count++;
      }
    }
  }
  if (Array.isArray(parsed.projects)) {
    for (const p of parsed.projects) {
      if (p && p.id) {
        await saveKVProject(p.id, p.payload);
        count++;
      }
    }
  }
  if (parsed.theme) {
    localStorage.setItem('alma_lente_theme', JSON.stringify(parsed.theme));
  }
  return count;
}

export async function clearAllStudioData(): Promise<void> {
  localStorage.removeItem('alma_lente_seeded');
  const db = await openDB();
  for (const store of [STORE_MEDIA, STORE_PROJECTS, STORE_PRESETS]) {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}
