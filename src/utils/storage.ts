import {INITIAL_LESSON_STATE, type LessonState} from '../types/lesson';

const DB_NAME = 'lesson-designer-db';
const DB_VERSION = 1;
const STORE_NAME = 'lesson-state';
const KEY_NAME = 'current-lesson';
const FALLBACK_LS_KEY = 'lesson-designer-fallback-v1';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
  });
}

export async function loadLessonState(): Promise<LessonState> {
  try {
    const db = await openDatabase();
    return await new Promise<LessonState>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(KEY_NAME);
      req.onsuccess = () => {
        if (req.result && typeof req.result === 'object') {
          resolve({...INITIAL_LESSON_STATE, ...(req.result as Partial<LessonState>)});
        } else {
          resolve(INITIAL_LESSON_STATE);
        }
      };
      req.onerror = () => resolve(INITIAL_LESSON_STATE);
    });
  } catch {
    try {
      const raw = localStorage.getItem(FALLBACK_LS_KEY);
      if (raw) {
        return {...INITIAL_LESSON_STATE, ...(JSON.parse(raw) as Partial<LessonState>)};
      }
    } catch {
      // Ignore storage fallback error
    }
    return INITIAL_LESSON_STATE;
  }
}

export async function saveLessonState(state: LessonState): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(state, KEY_NAME);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota exceeded on fallback
    }
  }
}
