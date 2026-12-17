import type {
  ActivityItem,
  AssessmentQuestion,
  GradeOption,
  PageAnalysis,
  StrategyOption,
  SubjectOption,
  UploadedImage,
  WarmupPlan,
} from '../types/lesson';

export const DAILY_GENERATION_LIMIT = 5;
export const DAILY_LIMIT_ERROR = 'وصلت للحد اليومي، حاول بكرة';
export const QUOTA_EXCEEDED_ERROR = 'انتهى رصيد الذكاء الاصطناعي اليوم، حاول لاحقاً';

const DAILY_USAGE_STORAGE_KEY = 'lesson_builder_daily_usage_v1';

export interface BrowserLessonAnalysis {
  lessonTitle: string;
  subject: SubjectOption;
  grade: GradeOption;
  learningObjectives: string[];
  recommendedStrategies: Array<{name: StrategyOption; reason: string}>;
  simplifiedExplanation: string;
  keyPoints: string[];
  pageAnalyses: PageAnalysis[];
  activities: ActivityItem[];
  hookQuestion: string;
  warmup: WarmupPlan;
  assessmentQuestions: AssessmentQuestion[];
  closingSummary: string;
}

export interface BrowserAskAnswer {
  answer: string;
  slideTitle: string;
  slidePoints: string[];
}

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyGenerationCount(): number {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 0;
    const raw = window.localStorage.getItem(DAILY_USAGE_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as {date?: string; count?: number};
    if (parsed.date !== getTodayDateKey()) {
      return 0;
    }
    return typeof parsed.count === 'number' && parsed.count > 0 ? parsed.count : 0;
  } catch {
    return 0;
  }
}

export function hasReachedDailyLimit(): boolean {
  return getDailyGenerationCount() >= DAILY_GENERATION_LIMIT;
}

export function incrementDailyGenerationCount(): number {
  const today = getTodayDateKey();
  const nextCount = getDailyGenerationCount() + 1;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        DAILY_USAGE_STORAGE_KEY,
        JSON.stringify({date: today, count: nextCount}),
      );
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
  return nextCount;
}

function isQuotaErrorText(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('انتهى رصيد')
  );
}

async function postToGenerateApi<T>(apiUrl: string, bodyPayload: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(apiUrl, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(bodyPayload),
    });
  } catch {
    throw new Error('تعذر الاتصال بخدمة التحليل. تأكد من الاتصال بالإنترنت وحاول مرة أخرى.');
  }

  let rawText = '';
  try {
    rawText = await response.text();
  } catch {
    throw new Error('تعذر قراءة الرد من خادم التحليل. حاول مرة أخرى.');
  }

  if (response.status === 429 || isQuotaErrorText(rawText)) {
    throw new Error(QUOTA_EXCEEDED_ERROR);
  }

  const trimmed = rawText.trim();
  if (!trimmed || trimmed.startsWith('<')) {
    throw new Error('تعذر الاتصال بخادم التحليل حالياً. حاول مرة أخرى بعد قليل.');
  }

  let parsed: (T & {error?: string}) | null = null;
  try {
    parsed = JSON.parse(trimmed) as T & {error?: string};
  } catch {
    throw new Error('تعذر قراءة بيانات التحليل. تأكد من وضوح الصور وأعد المحاولة.');
  }

  if (!response.ok) {
    const errMsg = parsed?.error || '';
    if (isQuotaErrorText(errMsg)) {
      throw new Error(QUOTA_EXCEEDED_ERROR);
    }
    throw new Error(errMsg || `تعذر إتمام الطلب (${response.status}). حاول مرة أخرى.`);
  }

  return parsed;
}

export async function analyzeLessonViaApi(
  apiUrl: string,
  images: UploadedImage[],
): Promise<BrowserLessonAnalysis> {
  return postToGenerateApi<BrowserLessonAnalysis>(apiUrl, {
    action: 'analyze',
    images: images.map((img) => ({
      mimeType: img.mimeType,
      data: img.dataUrl,
    })),
  });
}

export async function askLessonViaApi(params: {
  apiUrl: string;
  question: string;
  lessonTitle: string;
  subject: string;
  grade: string;
  history: Array<{role: 'user' | 'assistant'; content: string}>;
  images: UploadedImage[];
}): Promise<BrowserAskAnswer> {
  return postToGenerateApi<BrowserAskAnswer>(params.apiUrl, {
    action: 'ask',
    question: params.question,
    lessonTitle: params.lessonTitle,
    subject: params.subject,
    grade: params.grade,
    history: params.history,
    images: params.images.map((img) => ({
      mimeType: img.mimeType,
      data: img.dataUrl,
    })),
  });
}
