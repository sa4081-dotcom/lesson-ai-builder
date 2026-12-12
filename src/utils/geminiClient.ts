import {GoogleGenAI, type GenerateContentResponse} from '@google/genai';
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

const GEMINI_KEY_STORAGE_KEY = 'lesson_builder_gemini_api_key_v1';
const MODEL_CANDIDATES = ['gemini-4-hydrogen', 'gemini-2.5-flash'] as const;

export const AI_STUDIO_KEY_URL = 'https://aistudio.google.com/apikey';
export const MISSING_KEY_MESSAGE = 'الصق مفتاح Gemini هنا عشان يشتغل التحليل';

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

export function loadSavedGeminiKey(): string {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return '';
    return (window.localStorage.getItem(GEMINI_KEY_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function saveGeminiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (trimmed) {
        window.localStorage.setItem(GEMINI_KEY_STORAGE_KEY, trimmed);
      } else {
        window.localStorage.removeItem(GEMINI_KEY_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore storage quota / private mode issues
  }
  return trimmed;
}

function toInlineImageParts(
  images: UploadedImage[],
): Array<{inlineData: {mimeType: string; data: string}}> {
  const parts: Array<{inlineData: {mimeType: string; data: string}}> = [];
  for (const img of images) {
    let rawData = img.dataUrl || '';
    let detectedMime = (img.mimeType || '').toLowerCase().trim();

    if (rawData.startsWith('data:')) {
      const match = rawData.match(/^data:([^;]+);base64,(.*)$/s);
      if (match) {
        if (!detectedMime) detectedMime = match[1].toLowerCase().trim();
        rawData = match[2];
      } else {
        const commaIdx = rawData.indexOf(',');
        if (commaIdx !== -1) rawData = rawData.slice(commaIdx + 1);
      }
    }

    if (detectedMime.includes('jpg') || detectedMime.includes('jpeg')) {
      detectedMime = 'image/jpeg';
    } else if (detectedMime.includes('png')) {
      detectedMime = 'image/png';
    } else if (detectedMime.includes('webp')) {
      detectedMime = 'image/webp';
    } else if (detectedMime.includes('gif')) {
      detectedMime = 'image/gif';
    } else {
      detectedMime = 'image/jpeg';
    }

    const cleanBase64 = rawData.replace(/[\r\n\s]/g, '');
    if (!cleanBase64 || cleanBase64.length < 16) continue;

    parts.push({
      inlineData: {
        mimeType: detectedMime,
        data: cleanBase64,
      },
    });
  }
  return parts;
}

function parseJsonLenient(raw: string): Record<string, unknown> {
  if (!raw || typeof raw !== 'string') return {};
  let cleaned = raw.trim();

  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '');
    cleaned = cleaned.replace(/\s*```$/, '');
    cleaned = cleaned.trim();
  }

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.substring(firstBrace, lastBrace + 1);
  }

  try {
    const obj = JSON.parse(cleaned);
    return obj && typeof obj === 'object' && !Array.isArray(obj)
      ? (obj as Record<string, unknown>)
      : {};
  } catch {
    try {
      const relaxed = cleaned
        .replace(/,\s*([}\]])/g, '$1')
        .replace(/[\u0000-\u001F]+/g, ' ');
      const obj = JSON.parse(relaxed);
      return obj && typeof obj === 'object' && !Array.isArray(obj)
        ? (obj as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
}

function toShortStrategyWord(raw: string): string {
  const cleaned = raw
    .replace(/التعلم\s+ال/g, '')
    .replace(/التعلم\s+ب/g, '')
    .replace(/^ال/g, '')
    .trim();
  if (!cleaned) return 'تعاوني';
  return cleaned.split(/\s+/).slice(0, 2).join(' ');
}

function sanitizeLessonAnalysis(
  parsed: Record<string, unknown>,
  totalPages: number,
): BrowserLessonAnalysis {
  const cleanStr = (val: unknown, fallback = ''): string => {
    if (typeof val === 'string') {
      const t = val.trim();
      return t.length > 0 ? t : fallback;
    }
    if (typeof val === 'number') return String(val);
    return fallback;
  };

  const rawTitle = cleanStr(parsed.lessonTitle || parsed.title || parsed.name);
  const lessonTitle = rawTitle || 'درس اليوم';

  const subject = cleanStr(parsed.subject, 'أخرى');
  const grade = cleanStr(parsed.grade, 'الرابع الابتدائي');

  const objectivesRaw = Array.isArray(parsed.learningObjectives)
    ? parsed.learningObjectives.filter(
        (x): x is string => typeof x === 'string' && x.trim().length > 0,
      )
    : [];
  const defaultObjectives = [
    `أن يتعرف الطالب على مفهوم ${lessonTitle}.`,
    `أن يطبق الطالب مهارات الدرس في أمثلة واضحة.`,
    `أن يستنتج الطالب الفكرة الرئيسة من الدرس.`,
  ];
  const learningObjectives = [0, 1, 2].map(
    (i) => objectivesRaw[i]?.trim() || defaultObjectives[i],
  );

  const strategiesRaw = Array.isArray(parsed.recommendedStrategies)
    ? parsed.recommendedStrategies
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
        .map((s) => ({
          name: toShortStrategyWord(cleanStr(s.name)),
          reason: '',
        }))
        .filter((s) => s.name.length > 0)
    : [];

  const defaultStrategies = [
    {name: 'تعاوني', reason: ''},
    {name: 'عصف ذهني', reason: ''},
    {name: 'حل مشكلات', reason: ''},
  ];
  const recommendedStrategies =
    strategiesRaw.length >= 2 ? strategiesRaw.slice(0, 3) : defaultStrategies;

  const simplifiedExplanation = cleanStr(
    parsed.simplifiedExplanation,
    `ملخص مركز لموضوع ${lessonTitle}.`,
  );

  const pointsRaw = Array.isArray(parsed.keyPoints)
    ? parsed.keyPoints.filter(
        (x): x is string => typeof x === 'string' && x.trim().length > 0,
      )
    : [];
  const defaultKeyPoints = [
    `المفهوم الأساسي في ${lessonTitle}`,
    `العناصر الرئيسية المرتبطة بالدرس`,
    `الأمثلة والتطبيقات العملية`,
    `الفائدة المستفادة من الدرس`,
  ];
  const keyPoints = [0, 1, 2, 3].map(
    (i) => pointsRaw[i]?.trim() || defaultKeyPoints[i],
  );

  const rawPageAnalyses = Array.isArray(parsed.pageAnalyses) ? parsed.pageAnalyses : [];
  const pageAnalyses: PageAnalysis[] = Array.from(
    {length: Math.max(1, totalPages)},
    (_, idx) => {
      const match = rawPageAnalyses[idx] as Record<string, unknown> | undefined;
      const pSummary = cleanStr(match?.pageSummaryTitle || match?.title);
      const pPoints = Array.isArray(match?.points)
        ? match.points
            .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
            .slice(0, 4)
        : [];
      return {
        pageNumber: idx + 1,
        pageSummaryTitle: pSummary || `محتوى الصفحة ${idx + 1}`,
        points:
          pPoints.length > 0
            ? pPoints
            : [
                `الفكرة الرئيسة في الصفحة ${idx + 1}`,
                `أبرز المصطلحات والأمثلة`,
                `التطبيق المباشر على المحتوى`,
              ],
      };
    },
  );

  const rawWarmup =
    parsed.warmup && typeof parsed.warmup === 'object'
      ? (parsed.warmup as Record<string, unknown>)
      : {};

  const preAssessmentQuestion = cleanStr(
    rawWarmup.preAssessmentQuestion,
    `ما القاعدة الأساسية التي درسناها سابقاً وترتبط بدرس ${lessonTitle}؟`,
  );
  const preAssessmentCorrectAnswer = cleanStr(
    rawWarmup.preAssessmentCorrectAnswer,
    `تحديد المفهوم السابق وتطبيقه بشكل صحيح.`,
  );
  const hookQuestion = cleanStr(
    rawWarmup.hookQuestion || parsed.hookQuestion,
    `تخيل موقفاً من حياتك اليومية: أين يظهر ${lessonTitle}؟`,
  );
  const hookAnswer = cleanStr(
    rawWarmup.hookAnswer || parsed.hookAnswer,
    `يظهر في المواقف والتطبيقات العملية المرتبطة بموضوع درسنا اليوم.`,
  );

  const warmup: WarmupPlan = {
    preAssessmentQuestion,
    preAssessmentSkillMeasured: '',
    preAssessmentCorrectAnswer,
    preAssessmentRemediation: '',
    hookQuestion,
    hookAnswer,
    hookPresentationMethod: '',
    introduction: '',
  };

  const activitiesRaw = Array.isArray(parsed.activities)
    ? parsed.activities
        .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === 'object'))
        .map((a, i) => ({
          strategy: toShortStrategyWord(
            cleanStr(
              a.strategy,
              recommendedStrategies[i % recommendedStrategies.length]?.name || 'تعاوني',
            ),
          ),
          question: cleanStr(a.question),
          answer: cleanStr(a.answer),
        }))
        .filter((a) => a.question.length > 0 && a.answer.length > 0)
    : [];

  const defaultActivities: ActivityItem[] = [
    {
      strategy: recommendedStrategies[0]?.name || 'عصف ذهني',
      question: `بالتفكير السريع: ما أبرز مثال يوضح فكرة ${lessonTitle}؟`,
      answer: keyPoints[0] || `مثال تطبيقي مباشر من محتوى الدرس.`,
    },
    {
      strategy: recommendedStrategies[1]?.name || 'تعاوني',
      question: `مع مجموعتك: استخرج أهم عنصرين وردا في درس ${lessonTitle}.`,
      answer: `${keyPoints[1]} · ${keyPoints[2]}`,
    },
  ];

  const activities =
    activitiesRaw.length >= 2 ? activitiesRaw.slice(0, 3) : defaultActivities;

  const assessmentRaw = Array.isArray(parsed.assessmentQuestions)
    ? parsed.assessmentQuestions
        .filter((q): q is Record<string, unknown> => Boolean(q && typeof q === 'object'))
        .map((q) => ({
          question: cleanStr(q.question),
          answer: cleanStr(q.answer),
        }))
        .filter((q) => q.question.length > 0 && q.answer.length > 0)
    : [];

  const defaultAssessments: AssessmentQuestion[] = [
    {
      question: `ما الفكرة الرئيسة في درس ${lessonTitle}؟`,
      answer: keyPoints[0],
    },
    {
      question: `اذكر نقطة مهمة تعلمتها من صور الدرس اليوم.`,
      answer: keyPoints[1],
    },
    {
      question: `كيف نطبق درس ${lessonTitle} بشكل صحيح؟`,
      answer: keyPoints[2],
    },
  ];

  const assessmentQuestions =
    assessmentRaw.length >= 2 ? assessmentRaw.slice(0, 3) : defaultAssessments;

  const closingSummary = cleanStr(parsed.closingSummary, `خلاصة درس ${lessonTitle}`);

  return {
    lessonTitle,
    subject,
    grade,
    learningObjectives,
    recommendedStrategies,
    simplifiedExplanation,
    keyPoints,
    pageAnalyses,
    activities,
    hookQuestion,
    warmup,
    assessmentQuestions,
    closingSummary,
  };
}

function formatArabicGeminiError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (
    msg.includes('API_KEY_INVALID') ||
    msg.includes('API key not valid') ||
    msg.includes('401') ||
    msg.includes('403') ||
    msg.includes('PERMISSION_DENIED')
  ) {
    return 'مفتاح Gemini المدخل غير صالح أو لا يملك صلاحية. تأكد من نسخ المفتاح كاملاً من Google AI Studio ثم احفظه.';
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return 'تم الوصول للحد المؤقت لاستخدام المفتاح المجاني. انتظر دقيقة واحدة ثم أعد المحاولة.';
  }
  if (msg.includes('400') || msg.includes('INVALID_ARGUMENT')) {
    return 'تعذر قراءة إحدى الصور المرفوعة. تأكد من أن الصور واضحة وبصيغة JPG أو PNG ثم أعد المحاولة.';
  }
  if (msg.includes('Failed to fetch') || msg.includes('NetworkError')) {
    return 'تعذر الاتصال بخدمة Gemini من المتصفح. تأكد من اتصالك بالإنترنت ثم أعد المحاولة.';
  }
  return 'حدث خطأ أثناء التحليل بمفتاح Gemini. تأكد من صحة المفتاح واتصالك بالإنترنت وأعد المحاولة.';
}

async function generateWithFallbackModels(
  ai: GoogleGenAI,
  contents: {parts: Array<{inlineData?: {mimeType: string; data: string}; text?: string}>},
  config: {systemInstruction?: string; responseMimeType?: string},
): Promise<GenerateContentResponse> {
  let lastError: unknown;
  for (const model of MODEL_CANDIDATES) {
    try {
      return await ai.models.generateContent({
        model,
        contents,
        config,
      });
    } catch (err) {
      lastError = err;
      const errText = err instanceof Error ? err.message : String(err);
      const isModelNotFound =
        errText.includes('404') ||
        errText.includes('NOT_FOUND') ||
        errText.toLowerCase().includes('not found');
      if (!isModelNotFound) {
        throw err;
      }
    }
  }
  throw lastError;
}

export async function analyzeLessonWithBrowserGemini(
  apiKey: string,
  images: UploadedImage[],
): Promise<BrowserLessonAnalysis> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error(MISSING_KEY_MESSAGE);
  }

  const imageParts = toInlineImageParts(images);
  if (imageParts.length === 0) {
    throw new Error('الرجاء رفع صورة واحدة على الأقل بصيغة صالحة قبل بدء التحليل.');
  }

  const ai = new GoogleGenAI({apiKey: cleanKey});
  const totalPages = imageParts.length;

  const promptText = `أنت مصمم عروض تعليمية مشوّقة وتفاعلية للطلاب.
اقرأ صور صفحات الدرس المرفقة (${totalPages} صفحة) واستخرج المحتوى الموجز الموجّه للطالب مباشرة (بدون أي إرشادات للمعلم، وبدون شرح طرق التدريس أو سبب اختيار الاستراتيجيات أو التوقيت).
اجعل كل جملة قصيرة وواضحة ومناسبة للعرض بخط ضخم أمام الطلاب في الفصل.

أرجع كائن JSON فقط بدون أي علامات markdown وبدون \`\`\`json:
{
  "lessonTitle": "اسم الدرس الدقيق والمختصر من الصور",
  "subject": "اسم المادة",
  "grade": "الصف الدراسي",
  "learningObjectives": [
    "هدف قصير 1 للطالب (سطر واحد مختصر)",
    "هدف قصير 2 للطالب (سطر واحد مختصر)",
    "هدف قصير 3 للطالب (سطر واحد مختصر)"
  ],
  "recommendedStrategies": [
    {"name": "تعاوني"},
    {"name": "عصف ذهني"}
  ],
  "pageAnalyses": [
    {
      "pageNumber": 1,
      "pageSummaryTitle": "عنوان قصير لمحتوى هذه الصفحة",
      "points": ["نقطة قصيرة 1", "نقطة قصيرة 2", "نقطة قصيرة 3"]
    }
  ],
  "warmup": {
    "preAssessmentQuestion": "سؤال تقويم قبلي محدد ومباشر يقيس معلومة سابقة مرتبطة بالدرس (ممنوع الأسئلة العامة)",
    "preAssessmentCorrectAnswer": "الإجابة الصحيحة القصيرة والمباشرة",
    "hookQuestion": "سؤال تهيئة مشوّق وجذاب للطلاب يفتح شهيتهم للدرس",
    "hookAnswer": "إجابة مشوقة ومختصرة تربط السؤال بفكرة الدرس"
  },
  "activities": [
    {
      "strategy": "كلمة واحدة فقط مثل: تعاوني أو عصف ذهني أو استقصاء أو لعب",
      "question": "سؤال نشاط تفاعلي قصير وممتع للطلاب من محتوى الصور",
      "answer": "الإجابة الصحيحة المختصرة للنشاط"
    },
    {
      "strategy": "كلمة واحدة فقط",
      "question": "سؤال نشاط ثان من الصور",
      "answer": "الإجابة الصحيحة المختصرة"
    }
  ],
  "assessmentQuestions": [
    {"question": "سؤال تقويم قصير 1 من الصور", "answer": "إجابته الصحيحة المختصرة"},
    {"question": "سؤال تقويم قصير 2 من الصور", "answer": "إجابته الصحيحة المختصرة"},
    {"question": "سؤال تقويم قصير 3 من الصور", "answer": "إجابته الصحيحة المختصرة"}
  ],
  "keyPoints": [
    "نقطة خلاصة قصيرة 1",
    "نقطة خلاصة قصيرة 2",
    "نقطة خلاصة قصيرة 3",
    "نقطة خلاصة قصيرة 4"
  ],
  "closingSummary": "خلاصة الدرس"
}`;

  const contentsParts = [
    ...imageParts.map((part) => ({inlineData: part.inlineData})),
    {
      text:
        imageParts.map((_, i) => `الصورة رقم ${i + 1} مرفقة أعلاه.`).join(' ') +
        '\n\n' +
        promptText,
    },
  ];

  let parsed: Record<string, unknown> = {};

  try {
    const response = await generateWithFallbackModels(
      ai,
      {parts: contentsParts},
      {
        systemInstruction:
          'استخرج محتوى موجهاً للطالب فقط بلغة مختصرة واضحة للعرض على الشاشة. ممنوع كتابة أي نصائح للمعلم أو شروحات طويلة. أرجع JSON فقط بدون markdown.',
        responseMimeType: 'application/json',
      },
    );
    parsed = parseJsonLenient((response.text ?? '').trim());
  } catch (attempt1Error) {
    const errText =
      attempt1Error instanceof Error ? attempt1Error.message : String(attempt1Error);
    // Auth / quota errors should immediately surface to the teacher
    if (
      errText.includes('API_KEY_INVALID') ||
      errText.includes('API key not valid') ||
      errText.includes('401') ||
      errText.includes('403') ||
      errText.includes('PERMISSION_DENIED') ||
      errText.includes('429') ||
      errText.includes('RESOURCE_EXHAUSTED')
    ) {
      throw new Error(formatArabicGeminiError(attempt1Error));
    }
  }

  // Automatic simplified retry if attempt 1 returned empty JSON
  if (Object.keys(parsed).length === 0) {
    try {
      const simplifiedPrompt = `استخرج محتوى مختصراً للطلاب من الصور بصيغة JSON فقط:
{
  "lessonTitle": "اسم الدرس",
  "subject": "المادة",
  "grade": "الصف",
  "learningObjectives": ["هدف 1", "هدف 2", "هدف 3"],
  "recommendedStrategies": [{"name": "تعاوني"}, {"name": "عصف ذهني"}],
  "warmup": {
    "preAssessmentQuestion": "سؤال تقويم قبلي محدد",
    "preAssessmentCorrectAnswer": "إجابة التقويم القبلي",
    "hookQuestion": "سؤال تهيئة مشوق",
    "hookAnswer": "إجابة التهيئة"
  },
  "activities": [
    {"strategy": "تعاوني", "question": "سؤال نشاط 1", "answer": "إجابة نشاط 1"},
    {"strategy": "استقصاء", "question": "سؤال نشاط 2", "answer": "إجابة نشاط 2"}
  ],
  "assessmentQuestions": [
    {"question": "سؤال تقويم 1", "answer": "إجابة 1"},
    {"question": "سؤال تقويم 2", "answer": "إجابة 2"},
    {"question": "سؤال تقويم 3", "answer": "إجابة 3"}
  ],
  "keyPoints": ["نقطة 1", "نقطة 2", "نقطة 3", "نقطة 4"],
  "closingSummary": "خلاصة الدرس"
}`;
      const retryResponse = await generateWithFallbackModels(
        ai,
        {
          parts: [
            ...imageParts.slice(0, 4).map((p) => ({inlineData: p.inlineData})),
            {text: simplifiedPrompt},
          ],
        },
        {responseMimeType: 'application/json'},
      );
      parsed = parseJsonLenient((retryResponse.text ?? '').trim());
    } catch (attempt2Error) {
      throw new Error(formatArabicGeminiError(attempt2Error));
    }
  }

  return sanitizeLessonAnalysis(parsed, totalPages);
}

export async function askLessonWithBrowserGemini(params: {
  apiKey: string;
  question: string;
  lessonTitle: string;
  subject: string;
  grade: string;
  history: Array<{role: 'user' | 'assistant'; content: string}>;
  images: UploadedImage[];
}): Promise<BrowserAskAnswer> {
  const cleanKey = params.apiKey.trim();
  if (!cleanKey) {
    throw new Error(MISSING_KEY_MESSAGE);
  }

  const imageParts = toInlineImageParts(params.images);
  if (imageParts.length === 0) {
    throw new Error(
      'ارفع صورة واحدة على الأقل للدرس حتى يتمكن الذكاء الاصطناعي من الإجابة من محتواها.',
    );
  }

  const historyText =
    params.history.length > 0
      ? '\n\nسياق المحادثة السابقة:\n' +
        params.history
          .slice(-8)
          .map((m) => `${m.role === 'user' ? 'المعلم' : 'المساعد'}: ${m.content}`)
          .join('\n')
      : '';

  const promptText = `أنت مساعد تربوي ذكي تساعد المعلم داخل الحصة.
بيانات الدرس الحالية: ${params.lessonTitle || 'غير محدد'} | المادة: ${params.subject || 'غير محددة'} | الصف: ${params.grade || 'غير محدد'}.
أجب عن سؤال المعلم اعتماداً على محتوى صور الدرس المرفقة وبأسلوب واضح ومباشر يفيد المعلم أو الطلاب.${historyText}

سؤال المعلم الحالي:
${params.question}

أرجع الإجابة بصيغة JSON فقط بدون أي علامات markdown وبدون \`\`\`json:
{
  "answer": "الإجابة الكاملة والواضحة للمعلم باللغة العربية",
  "slideTitle": "عنوان قصير ومناسب لشريحة البوربوينت",
  "slidePoints": ["نقطة 1", "نقطة 2", "نقطة 3"]
}`;

  try {
    const ai = new GoogleGenAI({apiKey: cleanKey});
    const response = await generateWithFallbackModels(
      ai,
      {
        parts: [...imageParts, {text: promptText}],
      },
      {
        systemInstruction:
          'أجب فقط بناءً على صور صفحات الدرس المرفقة وسياق الدرس. أرجع JSON نقي فقط بدون markdown.',
        responseMimeType: 'application/json',
      },
    );

    const rawText = (response.text ?? '').trim();
    const parsed = parseJsonLenient(rawText);

    const answer =
      typeof parsed.answer === 'string' && parsed.answer.trim()
        ? parsed.answer.trim()
        : rawText || 'إجابة مبنية على صور ومحتوى الدرس.';

    const slideTitle =
      typeof parsed.slideTitle === 'string' && parsed.slideTitle.trim()
        ? parsed.slideTitle.trim()
        : params.question.slice(0, 40);

    const slidePoints = Array.isArray(parsed.slidePoints)
      ? parsed.slidePoints.filter(
          (p: unknown): p is string => typeof p === 'string' && p.trim().length > 0,
        )
      : [answer.slice(0, 100)];

    return {answer, slideTitle, slidePoints};
  } catch (err) {
    throw new Error(formatArabicGeminiError(err));
  }
}
