import {
  INITIAL_LESSON_STATE,
  INITIAL_WARMUP_PLAN,
  type LessonState,
} from '../types/lesson';

const DB_NAME = 'lesson-designer-db';
const DB_VERSION = 1;
const STORE_NAME = 'lesson-state';
const KEY_NAME = 'current-lesson';
const FALLBACK_LS_KEY = 'lesson-designer-fallback-v1';

function normalizeStoredState(raw: unknown): LessonState {
  if (!raw || typeof raw !== 'object') {
    return INITIAL_LESSON_STATE;
  }
  const saved = raw as Partial<LessonState>;
  const normalizedVideos = Array.isArray(saved.localVideos)
    ? saved.localVideos.map((v) => ({
        ...v,
        objectUrl:
          v.blob instanceof Blob
            ? URL.createObjectURL(v.blob)
            : typeof v.objectUrl === 'string'
              ? v.objectUrl
              : '',
      }))
    : [];

  const videoMap = new Map(normalizedVideos.map((v) => [v.id, v.objectUrl]));

  return {
    ...INITIAL_LESSON_STATE,
    ...saved,
    lessonTitle: typeof saved.lessonTitle === 'string' ? saved.lessonTitle : INITIAL_LESSON_STATE.lessonTitle,
    subject: typeof saved.subject === 'string' && saved.subject ? saved.subject : INITIAL_LESSON_STATE.subject,
    grade: typeof saved.grade === 'string' && saved.grade ? saved.grade : INITIAL_LESSON_STATE.grade,
    duration: typeof saved.duration === 'string' ? saved.duration : INITIAL_LESSON_STATE.duration,
    simplifiedExplanation:
      typeof saved.simplifiedExplanation === 'string' ? saved.simplifiedExplanation : '',
    hookQuestion: typeof saved.hookQuestion === 'string' ? saved.hookQuestion : '',
    closingSummary: typeof saved.closingSummary === 'string' ? saved.closingSummary : '',
    hasAnalyzed: Boolean(saved.hasAnalyzed),
    images: Array.isArray(saved.images) ? saved.images : [],
    externalLinks: Array.isArray(saved.externalLinks) ? saved.externalLinks : [],
    localVideos: normalizedVideos,
    objectives:
      Array.isArray(saved.objectives) && saved.objectives.length > 0
        ? saved.objectives
        : [...INITIAL_LESSON_STATE.objectives],
    selectedStrategies: Array.isArray(saved.selectedStrategies) ? saved.selectedStrategies : [],
    strategyReasons:
      saved.strategyReasons && typeof saved.strategyReasons === 'object'
        ? saved.strategyReasons
        : {},
    keyPoints: Array.isArray(saved.keyPoints) ? saved.keyPoints : [],
    pageAnalyses: Array.isArray(saved.pageAnalyses) ? saved.pageAnalyses : [],
    activities: Array.isArray(saved.activities) ? saved.activities : [],
    warmup: {
      ...INITIAL_WARMUP_PLAN,
      ...(saved.warmup && typeof saved.warmup === 'object' ? saved.warmup : {}),
    },
    assessmentQuestions: Array.isArray(saved.assessmentQuestions)
      ? saved.assessmentQuestions
      : [],
    slides: Array.isArray(saved.slides)
      ? saved.slides.map((s) =>
          s.kind === 'local_video' && s.videoId && videoMap.has(s.videoId)
            ? {...s, videoUrl: videoMap.get(s.videoId)}
            : s,
        )
      : [],
    activeSlideIndex: typeof saved.activeSlideIndex === 'number' ? saved.activeSlideIndex : 0,
    chatMessages: Array.isArray(saved.chatMessages) ? saved.chatMessages : [],
  };
}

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
        resolve(normalizeStoredState(req.result));
      };
      req.onerror = () => resolve(INITIAL_LESSON_STATE);
    });
  } catch {
    try {
      const raw = localStorage.getItem(FALLBACK_LS_KEY);
      if (raw) {
        return normalizeStoredState(JSON.parse(raw));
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
      const lightweight: LessonState = {
        ...state,
        localVideos: state.localVideos.map(({blob: _blob, ...rest}) => rest),
      };
      localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(lightweight));
    } catch {
      // Ignore quota exceeded on fallback
    }
  }
}
