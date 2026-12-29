import type { Palette, Preset, SavedProject, ThemeId } from '../types/studio';

const DB_NAME = 'dither-studio-db';
const DB_VERSION = 1;

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('projects')) {
        db.createObjectStore('projects', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('palettes')) {
        db.createObjectStore('palettes', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('presets')) {
        db.createObjectStore('presets', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAll<T>(storeName: string): Promise<T[]> {
  try {
    const db = await openDB();
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve((req.result ?? []) as T[]);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function putItem<T>(storeName: string, item: T): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteItem(storeName: string, id: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export const projectStorage = {
  list: async () => {
    const items = await getAll<SavedProject>('projects');
    return items.sort((a, b) => b.updatedAt - a.updatedAt);
  },
  save: (p: SavedProject) => putItem('projects', p),
  remove: (id: string) => deleteItem('projects', id),
};

export const paletteStorage = {
  list: () => getAll<Palette>('palettes'),
  save: (p: Palette) => putItem('palettes', p),
  remove: (id: string) => deleteItem('palettes', id),
};

export const presetStorage = {
  list: () => getAll<Preset>('presets'),
  save: (p: Preset) => putItem('presets', p),
  remove: (id: string) => deleteItem('presets', id),
};

const PREFS_KEY = 'dither-studio-prefs';
export interface UserPrefs {
  theme: ThemeId;
  previewScale: number;
  pixelated: boolean;
}

export function loadUserPrefs(): Partial<UserPrefs> {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? (JSON.parse(raw) as Partial<UserPrefs>) : {};
  } catch {
    return {};
  }
}

export function saveUserPrefs(prefs: Partial<UserPrefs>): void {
  try {
    const current = loadUserPrefs();
    localStorage.setItem(PREFS_KEY, JSON.stringify({ ...current, ...prefs }));
  } catch {
    // ignore storage quota errors
  }
}
