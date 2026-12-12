import 'dotenv/config';
import express, {type Request, type Response} from 'express';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI, Type, type GenerateContentResponse} from '@google/genai';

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
    if (typeof img.data !== 'string' || typeof img.mimeType !== 'string') continue;
    if (!img.mimeType.startsWith('image/')) continue;
    const cleanBase64 = img.data.includes(',') ? img.data.split(',')[1] : img.data;
    if (!cleanBase64 || cleanBase64.length < 32) continue;
    parts.push({
      inlineData: {
        mimeType: img.mimeType,
        data: cleanBase64,
      },
    });
  }
  return parts;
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
  if (msg.includes('403') || msg.includes('401') || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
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
اقرأ الصور المرفقة (${totalPages} صفحة من كتاب أو درس) قراءة دقيقة وشاملة. استخرج جميع المعلومات من محتوى الصور نفسها فقط، ولا تخترع معلومات من خارج الدرس ولا تستخدم أهدافاً عامة مكررة.

المطلوب استخراجه بدقة في ملف JSON:
1. lessonTitle: اسم الدرس الدقيق كما يظهر أو يُفهم مباشرة من عنوان ومحتوى الصفحات.
2. subject: اختر المادة الأقرب من هذه القائمة فقط: ${ALLOWED_SUBJECTS.join('، ')}.
3. grade: اختر الصف الأقرب إن اتضح من الصور، وإلا اختر الأنسب لمستوى المحتوى من هذه القائمة فقط: ${ALLOWED_GRADES.join('، ')}.
4. learningObjectives: مصفوفة من 3 أهداف تعلم ذكية وواضحة ومرتبطة بموضوع هذه الصور بالذات (تبدأ بـ: أن يوضح الطالب / أن يفسر / أن يطبق / أن يقارن...).
5. recommendedStrategies: اختر 2 إلى 3 استراتيجيات هي الأنسب لطبيعة هذا الدرس بالذات من هذه القائمة الحرفية فقط: ${ALLOWED_STRATEGIES.join('، ')}. لكل استراتيجية اكتب:
   - name: اسم الاستراتيجية حرفياً من القائمة
   - reason: شرح سبب اختيارها لهذا الدرس في سطر واحد مختصر وواضح.
6. simplifiedExplanation: شرح مبسط وشيق للدرس للطلاب بلغة سهلة ومباشرة (3-5 جمل).
7. keyPoints: مصفوفة من 4 إلى 5 نقاط رئيسية تمثل جوهر الدرس في الصور.
8. pageAnalyses: مصفوفة بطول ${totalPages} عنصراً بالضبط، عنصر لكل صورة بالترتيب (من pageNumber = 1 إلى ${totalPages}). لكل صفحة استخرج:
   - pageNumber: رقم الصفحة (1، 2، ...)
   - pageSummaryTitle: عنوان فرعي يصف محتوى هذه الصفحة بالذات
   - points: مصفوفة من 3 إلى 4 نقاط تعليمية مركزة مستخرجة من هذه الصورة تحديداً.
9. warmup: قسم التهيئة الإلزامي للدرس (لا تترك أي حقل فارغاً أبداً) ويتكون من ثلاثة أجزاء مرتبطة بالصور:
   أولاً - التقويم القبلي:
   - preAssessmentQuestion: سؤال واحد محدد يقيس معلومات الطلاب السابقة المرتبطة بالدرس الجديد والمبنية على الدرس السابق له مباشرة (ممنوع تماماً الأسئلة العامة مثل "ماذا تعرف عن الدرس؟" أو "هل سمعت بهذا الموضوع؟" — يجب أن يكون سؤالاً علمياً أو معرفياً محدداً له إجابة صحيحة واحدة واضحة).
   - preAssessmentSkillMeasured: ما هي المعلومة السابقة التي يقيسها هذا السؤال بالتحديد.
   - preAssessmentCorrectAnswer: الإجابة الصحيحة المتوقعة من الطلاب.
   - preAssessmentRemediation: إذا أجاب الطلاب خطأ، ما الإجراء السريع؟ (جملة واحدة عملية يعالج بها المعلم نقصهم قبل بدء الدرس الجديد).
   ثانياً - سؤال التهيئة / سؤال الانطلاق:
   - hookQuestion: سؤال مشوق يربط بين إجابة سؤال التقويم القبلي وفكرة الدرس الجديد في الصور.
   - hookPresentationMethod: كيف يعرضه المعلم على الطلاب، وكم دقيقة يعطيهم (مثال: يُعرض على السبورة مع نقاش ثنائي لمدة دقيقتين).
   ثالثاً - المقدمة:
   - introduction: مقدمة قصيرة من 3 إلى 4 أسطر يقولها المعلم بعد التقويم القبلي، تربط بين ما يعرفه الطلاب مسبقاً وما سيتعلمونه اليوم.
10. assessmentQuestions: مصفوفة من 3 أسئلة تقويم من محتوى الصور مع الإجابة الصحيحة لكل سؤال (question, answer).
11. closingSummary: ملخص وخاتمة قصيرة وواضحة تختتم الدرس (2-3 نقاط أو جمل موجزة).

تأكد أن كل النصوص باللغة العربية الفصحى السهلة الواضحة (إلا إذا كانت الصور لدرس لغة إنجليزية فيمكن كتابة المصطلحات الإنجليزية مع الشرح العربي).`;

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

      const response: GenerateContentResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {parts: contentsParts},
        config: {
          systemInstruction:
            'أنت مساعد تعليمي متخصص في قراءة صفحات الكتب الدراسية العربية والإنجليزية وتحليلها للمعلمين. التزم دائماً بالاستخراج الدقيق من الصور المرفقة فقط وابتعد عن العبارات العامة، واحرص على أن يكون سؤال التقويم القبلي محدداً وله إجابة صحيحة حقيقية.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              lessonTitle: {type: Type.STRING},
              subject: {type: Type.STRING},
              grade: {type: Type.STRING},
              learningObjectives: {
                type: Type.ARRAY,
                items: {type: Type.STRING},
              },
              recommendedStrategies: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: {type: Type.STRING},
                    reason: {type: Type.STRING},
                  },
                },
              },
              simplifiedExplanation: {type: Type.STRING},
              keyPoints: {
                type: Type.ARRAY,
                items: {type: Type.STRING},
              },
              pageAnalyses: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    pageNumber: {type: Type.INTEGER},
                    pageSummaryTitle: {type: Type.STRING},
                    points: {
                      type: Type.ARRAY,
                      items: {type: Type.STRING},
                    },
                  },
                },
              },
              warmup: {
                type: Type.OBJECT,
                properties: {
                  preAssessmentQuestion: {type: Type.STRING},
                  preAssessmentSkillMeasured: {type: Type.STRING},
                  preAssessmentCorrectAnswer: {type: Type.STRING},
                  preAssessmentRemediation: {type: Type.STRING},
                  hookQuestion: {type: Type.STRING},
                  hookPresentationMethod: {type: Type.STRING},
                  introduction: {type: Type.STRING},
                },
                required: [
                  'preAssessmentQuestion',
                  'preAssessmentSkillMeasured',
                  'preAssessmentCorrectAnswer',
                  'preAssessmentRemediation',
                  'hookQuestion',
                  'hookPresentationMethod',
                  'introduction',
                ],
              },
              assessmentQuestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: {type: Type.STRING},
                    answer: {type: Type.STRING},
                  },
                },
              },
              closingSummary: {type: Type.STRING},
            },
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'لم يُرجع الذكاء الاصطناعي نتيجة صالحة للصور المرفوعة. حاول مرة أخرى بصور أوضح.',
        });
        return;
      }

      const parsed = JSON.parse(rawText);

      // Sanitize enum values against allowed lists while preserving AI content
      const cleanSubject = ALLOWED_SUBJECTS.includes(parsed.subject) ? parsed.subject : 'أخرى';
      const cleanGrade = ALLOWED_GRADES.includes(parsed.grade) ? parsed.grade : 'الرابع الابتدائي';

      const cleanStrategies = Array.isArray(parsed.recommendedStrategies)
        ? parsed.recommendedStrategies
            .filter(
              (s: unknown): s is {name: string; reason: string} =>
                Boolean(s && typeof s === 'object' && typeof (s as {name?: unknown}).name === 'string'),
            )
            .map((s: {name: string; reason?: string}) => ({
              name: ALLOWED_STRATEGIES.includes(s.name as (typeof ALLOWED_STRATEGIES)[number])
                ? s.name
                : ALLOWED_STRATEGIES[0],
              reason: typeof s.reason === 'string' ? s.reason.trim() : '',
            }))
            .slice(0, 3)
        : [];

      const objectives = Array.isArray(parsed.learningObjectives)
        ? parsed.learningObjectives.filter((x: unknown) => typeof x === 'string' && x.trim().length > 0).slice(0, 3)
        : [];

      const keyPoints = Array.isArray(parsed.keyPoints)
        ? parsed.keyPoints.filter((x: unknown) => typeof x === 'string' && x.trim().length > 0).slice(0, 5)
        : [];

      const rawPageAnalyses = Array.isArray(parsed.pageAnalyses) ? parsed.pageAnalyses : [];
      const pageAnalyses = imageParts.map((_, idx) => {
        const match = rawPageAnalyses[idx] as
          | {pageSummaryTitle?: unknown; points?: unknown}
          | undefined;
        const points = Array.isArray(match?.points)
          ? match.points.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
          : [];
        return {
          pageNumber: idx + 1,
          pageSummaryTitle:
            typeof match?.pageSummaryTitle === 'string' && match.pageSummaryTitle.trim()
              ? match.pageSummaryTitle.trim()
              : `محتوى الدرس - صفحة ${idx + 1}`,
          points: points.length > 0 ? points : keyPoints.slice(0, 3),
        };
      });

      const assessmentQuestions = Array.isArray(parsed.assessmentQuestions)
        ? parsed.assessmentQuestions
            .filter(
              (q: unknown): q is {question: string; answer: string} =>
                Boolean(
                  q &&
                    typeof q === 'object' &&
                    typeof (q as {question?: unknown}).question === 'string' &&
                    typeof (q as {answer?: unknown}).answer === 'string',
                ),
            )
            .slice(0, 3)
        : [];

      const rawWarmup =
        parsed.warmup && typeof parsed.warmup === 'object'
          ? (parsed.warmup as Record<string, unknown>)
          : {};
      const cleanStr = (val: unknown) => (typeof val === 'string' ? val.trim() : '');
      const warmup = {
        preAssessmentQuestion: cleanStr(rawWarmup.preAssessmentQuestion),
        preAssessmentSkillMeasured: cleanStr(rawWarmup.preAssessmentSkillMeasured),
        preAssessmentCorrectAnswer: cleanStr(rawWarmup.preAssessmentCorrectAnswer),
        preAssessmentRemediation: cleanStr(rawWarmup.preAssessmentRemediation),
        hookQuestion: cleanStr(rawWarmup.hookQuestion),
        hookPresentationMethod: cleanStr(rawWarmup.hookPresentationMethod),
        introduction: cleanStr(rawWarmup.introduction),
      };

      if (!warmup.preAssessmentQuestion || !warmup.hookQuestion || !warmup.introduction) {
        res.status(502).json({
          error:
            'لم تكتمل بيانات التهيئة (التقويم القبلي وسؤال الانطلاق والمقدمة) من تحليل الصور. أعد المحاولة بصور أوضح.',
        });
        return;
      }

      res.json({
        lessonTitle: typeof parsed.lessonTitle === 'string' ? parsed.lessonTitle.trim() : '',
        subject: cleanSubject,
        grade: cleanGrade,
        learningObjectives: objectives,
        recommendedStrategies: cleanStrategies,
        simplifiedExplanation:
          typeof parsed.simplifiedExplanation === 'string' ? parsed.simplifiedExplanation.trim() : '',
        keyPoints,
        pageAnalyses,
        hookQuestion: warmup.hookQuestion,
        warmup,
        assessmentQuestions,
        closingSummary: typeof parsed.closingSummary === 'string' ? parsed.closingSummary.trim() : '',
      });
    } catch (error) {
      console.error('Analyze lesson error:', error);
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
أجب عن سؤال المعلم اعتماداً على محتوى صور الدرس المرفقة فقط وبأسلوب واضح ومباشر يفيد المعلم في الشرح أو التقويم.${historyText}

سؤال المعلم الحالي:
${question}

أرجع الإجابة بصيغة JSON تحتوي على:
- answer: الإجابة الكاملة والواضحة للمعلم باللغة العربية.
- slideTitle: عنوان قصير ومناسب إذا رغب المعلم في تحويل هذه الإجابة إلى شريحة عرض بوربوينت.
- slidePoints: مصفوفة من 2 إلى 4 نقاط مركزة تلخص الإجابة لتوضع في الشريحة.`;

      const response: GenerateContentResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [...imageParts, {text: promptText}],
        },
        config: {
          systemInstruction:
            'أجب فقط بناءً على صور صفحات الدرس المرفقة وسياق الدرس. إذا سأل المعلم عن شيء غير موجود في الصور، وضح له ذلك بأدب واذكر ما ورد في الصور بدلاً منه.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: {type: Type.STRING},
              slideTitle: {type: Type.STRING},
              slidePoints: {
                type: Type.ARRAY,
                items: {type: Type.STRING},
              },
            },
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({error: 'لم يتمكن الذكاء الاصطناعي من توليد إجابة. أعد المحاولة.'});
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({
        answer: typeof parsed.answer === 'string' ? parsed.answer.trim() : '',
        slideTitle: typeof parsed.slideTitle === 'string' ? parsed.slideTitle.trim() : question,
        slidePoints: Array.isArray(parsed.slidePoints)
          ? parsed.slidePoints.filter((p: unknown): p is string => typeof p === 'string' && p.trim().length > 0)
          : [],
      });
    } catch (error) {
      console.error('Ask lesson error:', error);
      const formatted = formatArabicApiError(error);
      res.status(formatted.status).json({error: formatted.message});
    }
  });

  // Redirect root to /lesson-ai-builder/
  app.get('/', (_req: Request, res: Response) => {
    res.redirect('/lesson-ai-builder/');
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
