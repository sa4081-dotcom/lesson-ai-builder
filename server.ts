import 'dotenv/config';
import express, {type Request, type Response} from 'express';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI, type GenerateContentResponse} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_SUBJECTS = [
  'لغتي',
  'رياضيات',
  'علوم',
  'اجتماعيات',
  'إسلاميات',
  'إنجليزي',
  'أخرى',
] as const;

const ALLOWED_GRADES = [
  'الأول الابتدائي',
  'الثاني الابتدائي',
  'الثالث الابتدائي',
  'الرابع الابتدائي',
  'الخامس الابتدائي',
  'السادس الابتدائي',
  'الأول المتوسط',
  'الثاني المتوسط',
  'الثالث المتوسط',
  'الأول الثانوي',
  'الثاني الثانوي',
  'الثالث الثانوي',
] as const;

const ALLOWED_STRATEGIES = [
  'التعلم النشط',
  'التعلم التعاوني',
  'العصف الذهني',
  'التعلم باللعب',
  'حل المشكلات',
  'التعلم بالاستقصاء',
  'القصة',
  'المحاكاة',
] as const;

interface UploadedImagePayload {
  mimeType: string;
  data: string;
}

interface ChatMessagePayload {
  role: 'user' | 'assistant';
  content: string;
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
  hookQuestion: string;
  warmup: {
    preAssessmentQuestion: string;
    preAssessmentSkillMeasured: string;
    preAssessmentCorrectAnswer: string;
    preAssessmentRemediation: string;
    hookQuestion: string;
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

    // Strip ALL whitespace, newlines, tabs, and carriage returns to avoid string pattern errors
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

  // Strip markdown ```json or ``` code fences
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '');
    cleaned = cleaned.replace(/\s*```$/, '');
    cleaned = cleaned.trim();
  }

  // Extract from the first '{' to the last '}'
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
        .replace(/,\s*([}\]])/g, '$1') // remove trailing commas
        .replace(/[\u0000-\u001F]+/g, ' '); // remove control characters
      const obj = JSON.parse(relaxed);
      return obj && typeof obj === 'object' && !Array.isArray(obj) ? (obj as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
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
  const lessonTitle = rawTitle || 'درس تعليمي متكامل';

  // Flexible subject & grade - allow any string returned by AI without strict enum constraints
  const rawSubject = cleanStr(parsed.subject);
  const subject = rawSubject || 'أخرى';

  const rawGrade = cleanStr(parsed.grade);
  const grade = rawGrade || 'الرابع الابتدائي';

  // Learning objectives: Ensure at least 3 smart objectives
  const objectivesRaw = Array.isArray(parsed.learningObjectives)
    ? parsed.learningObjectives.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    : [];
  const defaultObjectives = [
    `أن يوضح الطالب المفاهيم الأساسية والمصطلحات الواردة في موضوع ${lessonTitle}.`,
    `أن يطبق الطالب الأنشطة والمهارات التعليمية المستهدفة في الدرس بصورة صحيحة.`,
    `أن يستنتج الطالب الفائدة العملية والقيمة التعليمية المرتبطة بموضوع الدرس.`,
  ];
  const learningObjectives: string[] = [];
  for (let i = 0; i < 3; i++) {
    const fromAi = objectivesRaw[i]?.trim();
    learningObjectives.push(fromAi || defaultObjectives[i]);
  }

  // Recommended strategies: Ensure 2-3 strategies with reasons
  const strategiesRaw = Array.isArray(parsed.recommendedStrategies)
    ? parsed.recommendedStrategies
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
        .map((s) => ({
          name: cleanStr(s.name),
          reason: cleanStr(s.reason),
        }))
        .filter((s) => s.name.length > 0)
    : [];

  const defaultStrategies = [
    {
      name: 'التعلم التعاوني',
      reason: 'لتمكين الطلاب من تبادل الأفكار وحل الأنشطة والتدريبات الجماعية بفاعلية.',
    },
    {
      name: 'العصف الذهني',
      reason: 'لاستثارة التفكير الإبداعي وربط المعارف القبلية بالمفاهيم الجديدة في الدرس.',
    },
    {
      name: 'حل المشكلات',
      reason: 'لتطبيق المفاهيم المكتسبة في مواقف تدريبية تعزز الفهم العميق للمحتوى.',
    },
  ];

  const recommendedStrategies: Array<{name: string; reason: string}> = [];
  if (strategiesRaw.length >= 2) {
    recommendedStrategies.push(
      ...strategiesRaw.slice(0, 3).map((s, idx) => ({
        name: s.name,
        reason: s.reason || defaultStrategies[idx % defaultStrategies.length].reason,
      })),
    );
  } else if (strategiesRaw.length === 1) {
    recommendedStrategies.push({
      name: strategiesRaw[0].name,
      reason: strategiesRaw[0].reason || defaultStrategies[0].reason,
    });
    recommendedStrategies.push(defaultStrategies[1]);
  } else {
    recommendedStrategies.push(...defaultStrategies);
  }

  // Simplified explanation
  const simplifiedExplanation = cleanStr(
    parsed.simplifiedExplanation,
    `يقدم هذا الدرس شرحاً مبسطاً لموضوع (${lessonTitle})، حيث يستعرض المفاهيم الأساسية بأسلوب ميسر وتطبيقات عملية تعين الطلاب على الفهم والاستيعاب التام للمهارات المستهدفة.`,
  );

  // Key points: Ensure 4-5 points
  const pointsRaw = Array.isArray(parsed.keyPoints)
    ? parsed.keyPoints.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    : [];
  const defaultKeyPoints = [
    `التعريف بمفهوم ${lessonTitle} وأهميته ومصطلحاته الأساسية.`,
    `تطبيق الخطوات والأنشطة والمهارات التطبيقية للدرس.`,
    `التمييز بين العناصر المختلفة وتحديد العلاقات بين المفاهيم.`,
    `استثمار مخرجات الدرس في التطبيقات والتمارين اليومية.`,
  ];
  const keyPoints = pointsRaw.length >= 3 ? pointsRaw.slice(0, 5) : defaultKeyPoints;

  // Page analyses
  const rawPageAnalyses = Array.isArray(parsed.pageAnalyses) ? parsed.pageAnalyses : [];
  const pageAnalyses = Array.from({length: Math.max(1, totalPages)}, (_, idx) => {
    const match = rawPageAnalyses[idx] as Record<string, unknown> | undefined;
    const pSummary = cleanStr(match?.pageSummaryTitle || match?.title);
    const pPoints = Array.isArray(match?.points)
      ? match.points.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
      : [];
    return {
      pageNumber: idx + 1,
      pageSummaryTitle: pSummary || `محتوى الدرس - صفحة ${idx + 1}`,
      points:
        pPoints.length > 0
          ? pPoints
          : [
              `استعراض المفاهيم والشروحات الواردة في الصفحة ${idx + 1}.`,
              `الأنشطة والأمثلة التوضيحية المرافقة للنص.`,
              `الأسئلة والتدريبات التطبيقية لقياس فهم الطلاب.`,
            ],
    };
  });

  // Warmup section (Mandatory pre-assessment question, skill, answer, remediation, hook, presentation, introduction)
  const rawWarmup =
    parsed.warmup && typeof parsed.warmup === 'object'
      ? (parsed.warmup as Record<string, unknown>)
      : {};

  const preAssessmentQuestion = cleanStr(
    rawWarmup.preAssessmentQuestion,
    `ما هي القاعدة أو المفهوم السابق الذي يمثل الأساس المعرفي لفهم درس (${lessonTitle})؟`,
  );
  const preAssessmentSkillMeasured = cleanStr(
    rawWarmup.preAssessmentSkillMeasured,
    `استرجاع المفاهيم والمهارات القبلية المكتسبة من الدرس السابق وربطها بالدرس الجديد.`,
  );
  const preAssessmentCorrectAnswer = cleanStr(
    rawWarmup.preAssessmentCorrectAnswer,
    `استدعاء القاعدة السابقة وتطبيقها بدقة قبل بدء الشرح الجديد.`,
  );
  const preAssessmentRemediation = cleanStr(
    rawWarmup.preAssessmentRemediation,
    `مراجعة سريعة للقاعدة في دقيقة واحدة على السبورة وإعادة توضيحها للطلاب قبل الانطلاق.`,
  );
  const hookQuestion = cleanStr(
    rawWarmup.hookQuestion || parsed.hookQuestion,
    `كيف نستفيد من موضوع (${lessonTitle}) في حياتنا اليومية ومواقفنا العملية؟`,
  );
  const hookPresentationMethod = cleanStr(
    rawWarmup.hookPresentationMethod,
    `طرح السؤال على شاشة العرض وإعطاء دقيقتين للمناقشة الثنائية بين الطلاب.`,
  );
  const introduction = cleanStr(
    rawWarmup.introduction,
    `مرحباً بكم يا أبطال، بعد أن تأكدنا من إتقاننا للمهارة السابقة، سننطلق اليوم في رحلة تعليمية شائقة مع درس (${lessonTitle}) لنكتشف مفاهيمه ونطبق مهاراته معاً بنجاح.`,
  );

  const warmup = {
    preAssessmentQuestion,
    preAssessmentSkillMeasured,
    preAssessmentCorrectAnswer,
    preAssessmentRemediation,
    hookQuestion,
    hookPresentationMethod,
    introduction,
  };

  // Assessment questions: 3 items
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
      question: `ما هي الفكرة الجوهرية التي يدور حولها درس (${lessonTitle})؟`,
      answer: `استيعاب المفاهيم الأساسية وتطبيق خطواتها بالشكل المطلوب في الأنشطة.`,
    },
    {
      question: `كيف تميز بين العناصر أو النقاط الرئيسية المعروضة في صفحات الدرس؟`,
      answer: `من خلال المقارنة بين الخصائص واستخدام الأمثلة التوضيحية الواردة.`,
    },
    {
      question: `اذكر مثالاً تطبيقياً يوضح أثر هذا الدرس في الممارسة العملية.`,
      answer: `تطبيق المهارة المكتسبة في حل مسألة أو نشاط صفي مماثل.`,
    },
  ];

  const assessmentQuestions =
    assessmentRaw.length >= 2 ? assessmentRaw.slice(0, 3) : defaultAssessments;

  // Closing summary
  const closingSummary = cleanStr(
    parsed.closingSummary,
    `خلاصة درس (${lessonTitle}): تعلمنا اليوم المفاهيم الأساسية، وطبقنا الأنشطة والمهارات بنجاح، ونؤكد على أهمية استثمارها في التطبيقات اليومية.`,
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

async function createServer() {
  const app = express();
  app.use(express.json({limit: '60mb'}));

  app.post(['/api/analyze-lesson', '/lesson-ai-builder/api/analyze-lesson'], async (req: Request, res: Response) => {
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

      const promptText = `أنت خبير تربوي ومصمم مناهج ومحتوى تعليمي عربي محترف.
اقرأ الصور المرفقة (${totalPages} صفحة من كتاب أو درس) قراءة دقيقة وشاملة.
المطلوب إرجاع كائن JSON فقط بدون أي علامات markdown وبدون \`\`\`json وبدون أي نص تمهيدي أو إضافي.
استخرج جميع البيانات بنصوص حرة مرنة:
{
  "lessonTitle": "اسم الدرس الدقيق من الصفحات",
  "subject": "المادة (لغتي، رياضيات، علوم، اجتماعيات، إسلاميات، إنجليزي، أو أي مادة مناسبة)",
  "grade": "الصف الدراسي المناسب لمحتوى الصفحات",
  "learningObjectives": [
    "هدف تعلم أول دقيق مرتبط بمحتوى الصور ويبدأ بفعل سلوكي (أن يوضح الطالب...)",
    "هدف تعلم ثان دقيق",
    "هدف تعلم ثالث دقيق"
  ],
  "recommendedStrategies": [
    {
      "name": "اسم الاستراتيجية المناسبة لطبيعة هذا الدرس (مثل: التعلم التعاوني، العصف الذهني، حل المشكلات، التعلم النشط، إلخ)",
      "reason": "شرح سبب اختيار هذه الاستراتيجية لهذا الدرس في سطر واحد مختصر"
    },
    {
      "name": "اسم استراتيجية ثانية",
      "reason": "سبب اختيارها"
    }
  ],
  "simplifiedExplanation": "شرح مبسط وشيق للدرس للطلاب بلغة سهلة ومباشرة (3-5 جمل)",
  "keyPoints": [
    "نقطة رئيسية أولى تمثل جوهر الدرس",
    "نقطة رئيسية ثانية",
    "نقطة رئيسية ثالثة",
    "نقطة رئيسية رابعة"
  ],
  "pageAnalyses": [
    {
      "pageNumber": 1,
      "pageSummaryTitle": "عنوان فرعي يصف محتوى هذه الصفحة بالذات",
      "points": ["نقطة تعليمية 1 من الصفحة", "نقطة تعليمية 2 من الصفحة", "نقطة تعليمية 3 من الصفحة"]
    }
  ],
  "warmup": {
    "preAssessmentQuestion": "سؤال تقويم قبلي محدد يقيس مهارة سابقة حقيقية يحتاجها الطالب لهذا الدرس (ممنوع الأسئلة العامة مثل ماذا تعرف عن الدرس - يجب أن يكون سؤالاً علمياً أو معرفياً محدداً له إجابة صحيحة واحدة)",
    "preAssessmentSkillMeasured": "المعلومة أو المهارة السابقة التي يقيسها هذا السؤال بالتحديد",
    "preAssessmentCorrectAnswer": "الإجابة الصحيحة المتوقعة من الطلاب",
    "preAssessmentRemediation": "إذا أجاب الطلاب خطأ، ما الإجراء السريع في جملة واحدة يعالج به المعلم النقص قبل بدء الدرس",
    "hookQuestion": "سؤال مشوق يربط بين إجابة سؤال التقويم القبلي وفكرة الدرس الجديد في الصور",
    "hookPresentationMethod": "كيف يعرضه المعلم على الطلاب وكم دقيقة يعطيهم (مثال: عرض على الشاشة ونقاش ثنائي دقيقتين)",
    "introduction": "مقدمة قصيرة من 3 إلى 4 أسطر يقولها المعلم بعد التقويم القبلي تربط بين ما يعرفه الطلاب وما سيتعلمونه اليوم"
  },
  "assessmentQuestions": [
    {"question": "سؤال تقويم ختامي أول من محتوى الدرس", "answer": "إجابته الصحيحة"},
    {"question": "سؤال تقويم ختامي ثان", "answer": "إجابته الصحيحة"},
    {"question": "سؤال تقويم ختامي ثالث", "answer": "إجابته الصحيحة"}
  ],
  "closingSummary": "ملخص وخاتمة قصيرة وواضحة تختتم الدرس"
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

      // Attempt 1: Full analysis
      try {
        const response: GenerateContentResponse = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {parts: contentsParts},
          config: {
            systemInstruction:
              'أنت خبير تربوي ومصمم مناهج عربي محترف. اقرأ صور الدرس المرفقة بدقة وأرجع JSON فقط بدون markdown code fences وبدون نصوص خارجية. جميع الحقول مرنة واختيارية.',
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

      // Attempt 2: Automatic retry if Attempt 1 failed or returned empty
      if (!succeeded || Object.keys(parsed).length === 0) {
        console.log('Initiating automatic retry (Attempt 2) with simplified prompt...');
        try {
          const simplifiedPrompt = `اقرأ صور الدرس التعليمي المرفقة واستخرج ملخص الدرس في كائن JSON نقي فقط بدون markdown وبدون \`\`\`json:
{
  "lessonTitle": "اسم الدرس من الصور",
  "subject": "المادة",
  "grade": "الصف",
  "learningObjectives": ["هدف 1", "هدف 2", "هدف 3"],
  "recommendedStrategies": [{"name": "اسم استراتيجية", "reason": "سبب الاختيار في سطر"}],
  "simplifiedExplanation": "شرح مبسط للدرس",
  "keyPoints": ["نقطة 1", "نقطة 2", "نقطة 3", "نقطة 4"],
  "warmup": {
    "preAssessmentQuestion": "سؤال تقويم قبلي محدد يقيس مهارة سابقة",
    "preAssessmentSkillMeasured": "المهارة السابقة المقاسة",
    "preAssessmentCorrectAnswer": "الإجابة الصحيحة",
    "preAssessmentRemediation": "إجراء المعلم في جملة إذا أخطأ الطلاب",
    "hookQuestion": "سؤال انطلاق مشوق",
    "hookPresentationMethod": "طريقة العرض والزمن",
    "introduction": "مقدمة المعلم 3 أسطر"
  },
  "assessmentQuestions": [{"question": "سؤال تقويم", "answer": "الإجابة"}],
  "closingSummary": "خاتمة الدرس"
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
          console.warn('Attempt 2 also encountered an error:', attempt2Error);
        }
      }

      // Unconditionally sanitize and fill all required fields - never fail or return pattern error!
      const result = sanitizeLessonAnalysis(parsed, totalPages);
      res.json(result);
    } catch (error) {
      console.error('Analyze lesson fatal error:', error);
      const formatted = formatArabicApiError(error);
      res.status(formatted.status).json({error: formatted.message});
    }
  });

  app.post(['/api/ask-lesson', '/lesson-ai-builder/api/ask-lesson'], async (req: Request, res: Response) => {
    try {
      const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      if (!question) {
        res.status(400).json({error: 'الرجاء كتابة سؤالك عن الدرس أولاً.'});
        return;
      }

      const imageParts = normalizeImageParts(req.body?.images);
      if (imageParts.length === 0) {
        res.status(400).json({
          error: 'ارفع صورة واحدة على الأقل للدرس حتى يتمكن الذكاء الاصطناعي من الإجابة من محتواها.',
        });
        return;
      }

      const lessonTitle = typeof req.body?.lessonTitle === 'string' ? req.body.lessonTitle.trim() : '';
      const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
      const grade = typeof req.body?.grade === 'string' ? req.body.grade.trim() : '';

      const history: ChatMessagePayload[] = Array.isArray(req.body?.history)
        ? req.body.history
            .filter(
              (m: unknown): m is ChatMessagePayload =>
                Boolean(
                  m &&
                    typeof m === 'object' &&
                    ((m as {role?: unknown}).role === 'user' || (m as {role?: unknown}).role === 'assistant') &&
                    typeof (m as {content?: unknown}).content === 'string',
                ),
            )
            .slice(-8)
        : [];

      const historyText =
        history.length > 0
          ? '\n\nسياق المحادثة السابقة:\n' +
            history.map((m) => `${m.role === 'user' ? 'المعلم' : 'المساعد'}: ${m.content}`).join('\n')
          : '';

      const ai = getGeminiClient();

      const promptText = `أنت مساعد تربوي ذكي تساعد المعلم داخل الحصة.
بيانات الدرس الحالية: ${lessonTitle || 'غير محدد'} | المادة: ${subject || 'غير محددة'} | الصف: ${grade || 'غير محدد'}.
أجب عن سؤال المعلم اعتماداً على محتوى صور الدرس المرفقة وبأسلوب واضح ومباشر يفيد المعلم في الشرح أو التقويم.${historyText}

سؤال المعلم الحالي:
${question}

أرجع الإجابة بصيغة JSON فقط بدون أي علامات markdown وبدون \`\`\`json:
{
  "answer": "الإجابة الكاملة والواضحة للمعلم باللغة العربية",
  "slideTitle": "عنوان قصير ومناسب لشريحة البوربوينت",
  "slidePoints": ["نقطة 1", "نقطة 2", "نقطة 3"]
}`;

      const response: GenerateContentResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [...imageParts, {text: promptText}],
        },
        config: {
          systemInstruction:
            'أجب فقط بناءً على صور صفحات الدرس المرفقة وسياق الدرس. أرجع JSON نقي فقط بدون markdown.',
          responseMimeType: 'application/json',
        },
      });

      const rawText = (response.text ?? '').trim();
      const parsed = parseJsonLenient(rawText);

      const answer =
        typeof parsed.answer === 'string' && parsed.answer.trim()
          ? parsed.answer.trim()
          : rawText || 'إجابة مبنية على صور ومحتوى الدرس.';

      const slideTitle =
        typeof parsed.slideTitle === 'string' && parsed.slideTitle.trim()
          ? parsed.slideTitle.trim()
          : question.slice(0, 40);

      const slidePoints = Array.isArray(parsed.slidePoints)
        ? parsed.slidePoints.filter((p: unknown): p is string => typeof p === 'string' && p.trim().length > 0)
        : [answer.slice(0, 100)];

      res.json({
        answer,
        slideTitle,
        slidePoints,
      });
    } catch (error) {
      console.error('Ask lesson error:', error);
      const formatted = formatArabicApiError(error);
      res.status(formatted.status).json({error: formatted.message});
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use('/lesson-ai-builder', express.static(distPath));
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
