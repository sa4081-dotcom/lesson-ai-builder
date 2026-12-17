import {GoogleGenAI} from '@google/genai';

const ALLOWED_ORIGIN = 'https://sa4081-dotcom.github.io';
const MODEL_CANDIDATES = ['gemini-4-hydrogen', 'gemini-2.5-flash'];

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Vary', 'Origin');
}

function getGeminiClient() {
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

function normalizeImageParts(images) {
  if (!Array.isArray(images) || images.length === 0) {
    return [];
  }
  const parts = [];
  for (const item of images) {
    if (!item || typeof item !== 'object') continue;
    if (typeof item.data !== 'string') continue;

    let rawData = item.data;
    let detectedMime =
      typeof item.mimeType === 'string' ? item.mimeType.toLowerCase().trim() : '';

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

function parseJsonLenient(raw) {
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
    return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
  } catch {
    try {
      const relaxed = cleaned
        .replace(/,\s*([}\]])/g, '$1')
        .replace(/[\u0000-\u001F]+/g, ' ');
      const obj = JSON.parse(relaxed);
      return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
    } catch {
      return {};
    }
  }
}

function toShortStrategyWord(raw) {
  const cleaned = String(raw || '')
    .replace(/التعلم\s+ال/g, '')
    .replace(/التعلم\s+ب/g, '')
    .replace(/^ال/g, '')
    .trim();
  if (!cleaned) return 'تعاوني';
  return cleaned.split(/\s+/).slice(0, 2).join(' ');
}

function sanitizeLessonAnalysis(parsed, totalPages) {
  const cleanStr = (val, fallback = '') => {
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
    ? parsed.learningObjectives.filter((x) => typeof x === 'string' && x.trim().length > 0)
    : [];
  const defaultObjectives = [
    `أن يتعرف الطالب على مفهوم ${lessonTitle}.`,
    `أن يطبق الطالب مهارات الدرس في أمثلة واضحة.`,
    `أن يستنتج الطالب الفكرة الرئيسة من الدرس.`,
  ];
  const learningObjectives = [0, 1, 2].map(
    (i) => (objectivesRaw[i] ? objectivesRaw[i].trim() : '') || defaultObjectives[i],
  );

  const strategiesRaw = Array.isArray(parsed.recommendedStrategies)
    ? parsed.recommendedStrategies
        .filter((s) => Boolean(s && typeof s === 'object'))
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
    ? parsed.keyPoints.filter((x) => typeof x === 'string' && x.trim().length > 0)
    : [];
  const defaultKeyPoints = [
    `المفهوم الأساسي في ${lessonTitle}`,
    `العناصر الرئيسية المرتبطة بالدرس`,
    `الأمثلة والتطبيقات العملية`,
    `الفائدة المستفادة من الدرس`,
  ];
  const keyPoints = [0, 1, 2, 3].map(
    (i) => (pointsRaw[i] ? pointsRaw[i].trim() : '') || defaultKeyPoints[i],
  );

  const rawPageAnalyses = Array.isArray(parsed.pageAnalyses) ? parsed.pageAnalyses : [];
  const pageAnalyses = Array.from({length: Math.max(1, totalPages)}, (_, idx) => {
    const match = rawPageAnalyses[idx];
    const pSummary = cleanStr(match?.pageSummaryTitle || match?.title);
    const pPoints = Array.isArray(match?.points)
      ? match.points.filter((p) => typeof p === 'string' && p.trim().length > 0).slice(0, 4)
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

  const rawWarmup =
    parsed.warmup && typeof parsed.warmup === 'object' ? parsed.warmup : {};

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

  const activitiesRaw = Array.isArray(parsed.activities)
    ? parsed.activities
        .filter((a) => Boolean(a && typeof a === 'object'))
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

  const activities = activitiesRaw.length >= 2 ? activitiesRaw.slice(0, 3) : defaultActivities;

  const assessmentRaw = Array.isArray(parsed.assessmentQuestions)
    ? parsed.assessmentQuestions
        .filter((q) => Boolean(q && typeof q === 'object'))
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

function isQuotaError(msg) {
  const lower = String(msg || '').toLowerCase();
  return (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  );
}

function formatArabicApiError(err) {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg === 'MISSING_API_KEY') {
    return {
      status: 500,
      message: 'تعذر الاتصال بخدمة الذكاء الاصطناعي لأن مفتاح GEMINI_API_KEY غير مضاف في إعدادات الخادم.',
    };
  }
  if (isQuotaError(msg)) {
    return {
      status: 429,
      message: 'انتهى رصيد الذكاء الاصطناعي اليوم، حاول لاحقاً',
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
      message: 'مفتاح الذكاء الاصطناعي في الخادم غير صالح أو لا يملك الصلاحية المطلوبة.',
    };
  }
  if (msg.includes('400') || msg.includes('INVALID_ARGUMENT')) {
    return {
      status: 400,
      message: 'تعذر قراءة إحدى الصور المرفوعة. تأكد من أن الصور واضحة ثم أعد المحاولة.',
    };
  }
  return {
    status: 500,
    message: 'حدث خطأ أثناء معالجة الطلب بالذكاء الاصطناعي. حاول مرة أخرى.',
  };
}

async function generateWithFallbackModels(ai, contents, config) {
  let lastError;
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

async function handleAnalyzeAction(ai, imageParts) {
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

  let parsed = {};
  let succeeded = false;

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
    const rawText = (response.text ?? '').trim();
    parsed = parseJsonLenient(rawText);
    if (Object.keys(parsed).length > 0) {
      succeeded = true;
    }
  } catch (attempt1Error) {
    const errMsg = attempt1Error instanceof Error ? attempt1Error.message : String(attempt1Error);
    if (isQuotaError(errMsg) || errMsg.includes('API_KEY_INVALID') || errMsg.includes('403') || errMsg.includes('401')) {
      throw attempt1Error;
    }
  }

  if (!succeeded || Object.keys(parsed).length === 0) {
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
  }

  return sanitizeLessonAnalysis(parsed, totalPages);
}

async function handleAskAction(ai, body, imageParts) {
  const question = typeof body?.question === 'string' ? body.question.trim() : '';
  if (!question) {
    const err = new Error('MISSING_QUESTION');
    err.statusCode = 400;
    throw err;
  }

  const lessonTitle = typeof body?.lessonTitle === 'string' ? body.lessonTitle.trim() : '';
  const subject = typeof body?.subject === 'string' ? body.subject.trim() : '';
  const grade = typeof body?.grade === 'string' ? body.grade.trim() : '';

  const history = Array.isArray(body?.history)
    ? body.history
        .filter(
          (m) =>
            Boolean(
              m &&
                typeof m === 'object' &&
                (m.role === 'user' || m.role === 'assistant') &&
                typeof m.content === 'string',
            ),
        )
        .slice(-8)
    : [];

  const historyText =
    history.length > 0
      ? '\n\nسياق المحادثة السابقة:\n' +
        history.map((m) => `${m.role === 'user' ? 'المعلم' : 'المساعد'}: ${m.content}`).join('\n')
      : '';

  const promptText = `أنت مساعد تربوي ذكي تساعد المعلم داخل الحصة.
بيانات الدرس الحالية: ${lessonTitle || 'غير محدد'} | المادة: ${subject || 'غير محددة'} | الصف: ${grade || 'غير محدد'}.
أجب عن سؤال المعلم اعتماداً على محتوى صور الدرس المرفقة وبأسلوب واضح ومباشر يفيد المعلم أو الطلاب.${historyText}

سؤال المعلم الحالي:
${question}

أرجع الإجابة بصيغة JSON فقط بدون أي علامات markdown وبدون \`\`\`json:
{
  "answer": "الإجابة الكاملة والواضحة للمعلم باللغة العربية",
  "slideTitle": "عنوان قصير ومناسب لشريحة البوربوينت",
  "slidePoints": ["نقطة 1", "نقطة 2", "نقطة 3"]
}`;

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
      : question.slice(0, 40);

  const slidePoints = Array.isArray(parsed.slidePoints)
    ? parsed.slidePoints.filter((p) => typeof p === 'string' && p.trim().length > 0)
    : [answer.slice(0, 100)];

  return {answer, slideTitle, slidePoints};
}

export default async function handler(req, res) {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({error: 'الطريقة غير مسموح بها'});
    return;
  }

  try {
    const body =
      typeof req.body === 'string'
        ? (() => {
            try {
              return JSON.parse(req.body);
            } catch {
              return {};
            }
          })()
        : req.body || {};

    const imageParts = normalizeImageParts(body.images);
    if (imageParts.length === 0) {
      res.status(400).json({
        error: 'الرجاء رفع صورة واحدة على الأقل بصيغة صالحة قبل بدء التحليل.',
      });
      return;
    }

    const ai = getGeminiClient();
    const action = body.action === 'ask' ? 'ask' : 'analyze';

    if (action === 'ask') {
      const result = await handleAskAction(ai, body, imageParts);
      res.status(200).json(result);
      return;
    }

    const result = await handleAnalyzeAction(ai, imageParts);
    res.status(200).json(result);
  } catch (error) {
    if (error && error.message === 'MISSING_QUESTION') {
      res.status(400).json({error: 'الرجاء كتابة سؤالك عن الدرس أولاً.'});
      return;
    }
    console.error('API generate error:', error);
    const formatted = formatArabicApiError(error);
    res.status(formatted.status).json({error: formatted.message});
  }
}
