import 'dotenv/config';
import {GoogleGenAI, type GenerateContentResponse} from '@google/genai';

interface UploadedImagePayload {
  mimeType: string;
  data: string;
}

interface SanitizedLessonResponse {
  lessonTitle: string;
  subject: string;
  grade: string;
  learningObjectives: string[];
  recommendedStrategies: Array<{name: string; reason: string}>;
  simplifiedExplanation: string;
  keyPoints: string[];
  pageAnalyses: Array<{
    pageNumber: number;
    pageSummaryTitle: string;
    points: string[];
  }>;
  activities: Array<{
    strategy: string;
    question: string;
    answer: string;
  }>;
  hookQuestion: string;
  warmup: {
    preAssessmentQuestion: string;
    preAssessmentSkillMeasured: string;
    preAssessmentCorrectAnswer: string;
    preAssessmentRemediation: string;
    hookQuestion: string;
    hookAnswer: string;
    hookPresentationMethod: string;
    introduction: string;
  };
  assessmentQuestions: Array<{question: string; answer: string}>;
  closingSummary: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeImageParts(images: unknown): Array<{inlineData: {mimeType: string; data: string}}> {
  if (!Array.isArray(images) || images.length === 0) {
    return [];
  }
  const parts: Array<{inlineData: {mimeType: string; data: string}}> = [];
  for (const item of images) {
    if (!item || typeof item !== 'object') continue;
    const img = item as Partial<UploadedImagePayload>;
    if (typeof img.data !== 'string') continue;

    let rawData = img.data;
    let detectedMime = typeof img.mimeType === 'string' ? img.mimeType.toLowerCase().trim() : '';

    if (rawData.startsWith('data:')) {
      const match = rawData.match(/^data:([^;]+);base64,(.*)$/s);
      if (match) {
        if (!detectedMime) detectedMime = match[1].toLowerCase().trim();
        rawData = match[2];
      } else {
        const commaIdx = rawData.indexOf(',');
        if (commaIdx !== -1) {
          rawData = rawData.slice(commaIdx + 1);
        }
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
    return obj && typeof obj === 'object' && !Array.isArray(obj) ? (obj as Record<string, unknown>) : {};
  } catch {
    try {
      const relaxed = cleaned
        .replace(/,\s*([}\]])/g, '$1')
        .replace(/[\u0000-\u001F]+/g, ' ');
      const obj = JSON.parse(relaxed);
      return obj && typeof obj === 'object' && !Array.isArray(obj) ? (obj as Record<string, unknown>) : {};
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
): SanitizedLessonResponse {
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
    ? parsed.learningObjectives.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    : [];
  const defaultObjectives = [
    `أن يتعرف الطالب على مفهوم ${lessonTitle}.`,
    `أن يطبق الطالب مهارات الدرس في أمثلة واضحة.`,
    `أن يستنتج الطالب الفكرة الرئيسة من الدرس.`,
  ];
  const learningObjectives: string[] = [];
  for (let i = 0; i < 3; i++) {
    const fromAi = objectivesRaw[i]?.trim();
    learningObjectives.push(fromAi || defaultObjectives[i]);
  }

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

  // Key points: strictly 4 concise points for summary slide
  const pointsRaw = Array.isArray(parsed.keyPoints)
    ? parsed.keyPoints.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    : [];
  const defaultKeyPoints = [
    `المفهوم الأساسي في ${lessonTitle}`,
    `العناصر الرئيسية المرتبطة بالدرس`,
    `الأمثلة والتطبيقات العملية`,
    `الفائدة المستفادة من الدرس`,
  ];
  const keyPoints: string[] = [];
  for (let i = 0; i < 4; i++) {
    keyPoints.push(pointsRaw[i]?.trim() || defaultKeyPoints[i]);
  }

  // Page analyses
  const rawPageAnalyses = Array.isArray(parsed.pageAnalyses) ? parsed.pageAnalyses : [];
  const pageAnalyses = Array.from({length: Math.max(1, totalPages)}, (_, idx) => {
    const match = rawPageAnalyses[idx] as Record<string, unknown> | undefined;
    const pSummary = cleanStr(match?.pageSummaryTitle || match?.title);
    const pPoints = Array.isArray(match?.points)
      ? match.points.filter((p): p is string => typeof p === 'string' && p.trim().length > 0).slice(0, 4)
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
  });

  // Warmup: ONLY concise Question & Answer (no teacher guides)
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

  const warmup = {
    preAssessmentQuestion,
    preAssessmentSkillMeasured: '',
    preAssessmentCorrectAnswer,
    preAssessmentRemediation: '',
    hookQuestion,
    hookAnswer,
    hookPresentationMethod: '',
    introduction: '',
  };

  // Activities: 2-3 items, each with 1-word strategy, question, answer
  const activitiesRaw = Array.isArray(parsed.activities)
    ? parsed.activities
        .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === 'object'))
        .map((a, i) => ({
          strategy: toShortStrategyWord(
            cleanStr(a.strategy, recommendedStrategies[i % recommendedStrategies.length]?.name || 'تعاوني'),
          ),
          question: cleanStr(a.question),
          answer: cleanStr(a.answer),
        }))
        .filter((a) => a.question.length > 0 && a.answer.length > 0)
    : [];

  const defaultActivities = [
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

  // Assessment questions: 3 concise items
  const assessmentRaw = Array.isArray(parsed.assessmentQuestions)
    ? parsed.assessmentQuestions
        .filter((q): q is Record<string, unknown> => Boolean(q && typeof q === 'object'))
        .map((q) => ({
          question: cleanStr(q.question),
          answer: cleanStr(q.answer),
        }))
        .filter((q) => q.question.length > 0 && q.answer.length > 0)
    : [];

  const defaultAssessments = [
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

  const closingSummary = cleanStr(
    parsed.closingSummary,
    `خلاصة درس ${lessonTitle}`,
  );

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

function formatArabicApiError(err: unknown): {status: number; message: string} {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg === 'MISSING_API_KEY') {
    return {
      status: 500,
      message: 'تعذر الاتصال بخدمة الذكاء الاصطناعي لأن مفتاح الخدمة غير متوفر في إعدادات البيئة.',
    };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'تم تجاوز حد الاستخدام المؤقت لخدمة الذكاء الاصطناعي. انتظر قليلاً ثم أعد المحاولة.',
    };
  }
  if (
    msg.includes('403') ||
    msg.includes('401') ||
    msg.includes('API_KEY_INVALID') ||
    msg.includes('PERMISSION_DENIED')
  ) {
    return {
      status: 403,
      message: 'مفتاح خدمة الذكاء الاصطناعي غير صالح أو لا يملك الصلاحية المطلوبة.',
    };
  }
  if (msg.includes('400') || msg.includes('INVALID_ARGUMENT')) {
    return {
      status: 400,
      message: 'تعذر قراءة إحدى الصور المرفوعة. تأكد من أن الصور واضحة وبصيغة JPG أو PNG ثم أعد المحاولة.',
    };
  }
  return {
    status: 500,
    message: 'حدث خطأ أثناء تحليل الصور بالذكاء الاصطناعي. تأكد من الاتصال بالإنترنت وأعد المحاولة.',
  };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({error: 'الطريقة غير مسموح بها'});
    return;
  }

  try {
    const imageParts = normalizeImageParts(req.body?.images);
    if (imageParts.length === 0) {
      res.status(400).json({
        error: 'الرجاء رفع صورة واحدة على الأقل بصيغة صالحة قبل بدء التحليل.',
      });
      return;
    }

    const ai = getGeminiClient();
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
      ...imageParts.map((part) => ({
        inlineData: part.inlineData,
      })),
      {
        text:
          imageParts.map((_, i) => `الصورة رقم ${i + 1} مرفقة أعلاه.`).join(' ') +
          '\n\n' +
          promptText,
      },
    ];

    let parsed: Record<string, unknown> = {};
    let succeeded = false;

    try {
      const response: GenerateContentResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {parts: contentsParts},
        config: {
          systemInstruction:
            'استخرج محتوى موجهاً للطالب فقط بلغة مختصرة واضحة للعرض على الشاشة. ممنوع كتابة أي نصائح للمعلم أو شروحات طويلة. أرجع JSON فقط بدون markdown.',
          responseMimeType: 'application/json',
        },
      });

      const rawText = (response.text ?? '').trim();
      parsed = parseJsonLenient(rawText);
      if (Object.keys(parsed).length > 0) {
        succeeded = true;
      }
    } catch (attempt1Error) {
      console.warn('Attempt 1 of analyze-lesson encountered an error:', attempt1Error);
    }

    if (!succeeded || Object.keys(parsed).length === 0) {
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

        const retryParts = [
          ...imageParts.slice(0, 4).map((p) => ({inlineData: p.inlineData})),
          {text: simplifiedPrompt},
        ];

        const retryResponse: GenerateContentResponse = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {parts: retryParts},
          config: {
            responseMimeType: 'application/json',
          },
        });

        const rawRetryText = (retryResponse.text ?? '').trim();
        parsed = parseJsonLenient(rawRetryText);
      } catch (attempt2Error) {
        console.warn('Attempt 2 encountered an error:', attempt2Error);
      }
    }

    const result = sanitizeLessonAnalysis(parsed, totalPages);
    res.json(result);
  } catch (error) {
    console.error('Analyze lesson fatal error:', error);
    const formatted = formatArabicApiError(error);
    res.status(formatted.status).json({error: formatted.message});
  }
}
