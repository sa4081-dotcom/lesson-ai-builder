import 'dotenv/config';
import {GoogleGenAI, type GenerateContentResponse} from '@google/genai';

interface UploadedImagePayload {
  mimeType: string;
  data: string;
}

interface ChatMessagePayload {
  role: 'user' | 'assistant';
  content: string;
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
    message: 'حدث خطأ أثناء معالجة السؤال بالذكاء الاصطناعي. تأكد من الاتصال بالإنترنت وأعد المحاولة.',
  };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({error: 'الطريقة غير مسموح بها'});
    return;
  }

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
}
