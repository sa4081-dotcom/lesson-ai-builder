import {useEffect, useRef, useState} from 'react';
import {Download, RotateCcw} from 'lucide-react';
import {AskLessonChat} from './components/AskLessonChat';
import {ImageUploader} from './components/ImageUploader';
import {LessonDetailsForm} from './components/LessonDetailsForm';
import {PWAInstallButton} from './components/PWAInstallButton';
import {SlideDeckEditor} from './components/SlideDeckEditor';
import {
  INITIAL_LESSON_STATE,
  INITIAL_WARMUP_PLAN,
  type AssessmentQuestion,
  type ChatMessage,
  type GradeOption,
  type LessonState,
  type PageAnalysis,
  type SlideData,
  type StrategyOption,
  type SubjectOption,
  type UploadedImage,
  type WarmupPlan,
} from './types/lesson';
import {exportSlidesToPptx} from './utils/exportPptx';
import {generatePresentationSlides} from './utils/slideGenerator';
import {loadLessonState, saveLessonState} from './utils/storage';

interface AnalyzeApiResponse {
  lessonTitle: string;
  subject: SubjectOption;
  grade: GradeOption;
  learningObjectives: string[];
  recommendedStrategies: Array<{name: StrategyOption; reason: string}>;
  simplifiedExplanation: string;
  keyPoints: string[];
  pageAnalyses: PageAnalysis[];
  hookQuestion: string;
  warmup: WarmupPlan;
  assessmentQuestions: AssessmentQuestion[];
  closingSummary: string;
}

function getApiUrl(endpoint: string): string {
  const base = import.meta.env.BASE_URL || '/';
  if (base === './' || base === '.' || base === '/') {
    return endpoint;
  }
  const cleanBase = base.endsWith('/') ? base.slice(0, -1) : base;
  return `${cleanBase}${endpoint}`;
}

async function safeParseApiResponse<T>(
  response: Response,
  actionName = 'التحليل',
): Promise<{data: T | null; error: string | null}> {
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  let text = '';
  try {
    text = await response.text();
  } catch {
    return {data: null, error: 'تعذر قراءة الرد من الخادم.'};
  }

  const trimmed = text.trim();
  if (!trimmed) {
    return {
      data: null,
      error: response.ok ? null : `لم يستجب الخادم بأي محتوى (${response.status})`,
    };
  }

  // Detect HTML responses (such as 404/405/500 pages from GitHub Pages, Vercel, or static hosts)
  if (trimmed.startsWith('<') || (!contentType.includes('application/json') && trimmed.includes('<!DOCTYPE'))) {
    if (response.status === 404 || response.status === 405) {
      return {
        data: null,
        error:
          'خدمة الذكاء الاصطناعي الخلفية غير متوفرة على الاستضافة الثابتة (GitHub Pages). يمكنك رفع الصور وإدخال البيانات وتصميم العرض وتصديره بصيغة PPTX مباشرة، أو تشغيل التطبيق عبر Vercel / AI Studio لتفعيل التحليل التلقائي.',
      };
    }
    return {
      data: null,
      error: `استجاب الخادم بصفحة غير متوقعة (${response.status}). حاول مرة أخرى.`,
    };
  }

  try {
    const json = JSON.parse(trimmed) as T & {error?: string};
    if (!response.ok) {
      return {
        data: null,
        error: json?.error || `فشل ${actionName} (${response.status}). أعد المحاولة.`,
      };
    }
    return {data: json, error: null};
  } catch {
    return {
      data: null,
      error: `تعذر قراءة بيانات ${actionName} من الخادم. تأكد من وضوح الصور وأعد المحاولة.`,
    };
  }
}

export default function App() {
  const [lesson, setLesson] = useState<LessonState>(INITIAL_LESSON_STATE);
  const [isHydrated, setIsHydrated] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const [generateError, setGenerateError] = useState<string | null>(null);

  const [isAsking, setIsAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);

  const [isExporting, setIsExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [confirmReset, setConfirmReset] = useState(false);

  const detailsRef = useRef<HTMLDivElement | null>(null);
  const slidesRef = useRef<HTMLDivElement | null>(null);
  const chatRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    void loadLessonState().then((saved) => {
      if (active) {
        setLesson({
          ...INITIAL_LESSON_STATE,
          ...saved,
          warmup: {
            ...INITIAL_WARMUP_PLAN,
            ...(saved.warmup ?? {}),
            hookQuestion: saved.warmup?.hookQuestion || saved.hookQuestion || '',
          },
        });
        setIsHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    const timer = window.setTimeout(() => {
      void saveLessonState(lesson);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [lesson, isHydrated]);

  const handleImagesChange = (nextImages: UploadedImage[]) => {
    setGenerateError(null);
    setAnalyzeError(null);
    setLesson((prev) => ({
      ...prev,
      images: nextImages,
    }));
  };

  const handleAnalyzeLesson = async () => {
    if (lesson.images.length === 0) {
      setAnalyzeError('ارفع صورة واحدة على الأقل قبل تحليل الدرس.');
      return;
    }

    setIsAnalyzing(true);
    setAnalyzeError(null);

    try {
      const response = await fetch(getApiUrl('/api/analyze-lesson'), {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          images: lesson.images.map((img) => ({
            mimeType: img.mimeType,
            data: img.dataUrl,
          })),
        }),
      });

      const parsedRes = await safeParseApiResponse<AnalyzeApiResponse>(
        response,
        'تحليل الدرس',
      );
      if (parsedRes.error || !parsedRes.data) {
        throw new Error(parsedRes.error || 'تعذر تحليل الدرس. حاول مرة أخرى.');
      }
      const payload = parsedRes.data;

      const nextObjectives = [...(payload.learningObjectives || [])];
      while (nextObjectives.length < 3) nextObjectives.push('');

      const nextStrategies = (payload.recommendedStrategies || []).map((s) => s.name);
      const nextReasons: Record<string, string> = {};
      (payload.recommendedStrategies || []).forEach((s) => {
        if (s.name && s.reason) {
          nextReasons[s.name] = s.reason;
        }
      });

      const nextWarmup: WarmupPlan = {
        ...INITIAL_WARMUP_PLAN,
        ...(payload.warmup ?? {}),
      };

      setLesson((prev) => ({
        ...prev,
        lessonTitle: payload.lessonTitle || prev.lessonTitle,
        subject: payload.subject || prev.subject,
        grade: payload.grade || prev.grade,
        objectives: nextObjectives.slice(0, 3),
        selectedStrategies: nextStrategies,
        strategyReasons: nextReasons,
        simplifiedExplanation: payload.simplifiedExplanation || '',
        keyPoints: payload.keyPoints || [],
        pageAnalyses: payload.pageAnalyses || [],
        hookQuestion: nextWarmup.hookQuestion || payload.hookQuestion || '',
        warmup: nextWarmup,
        assessmentQuestions: payload.assessmentQuestions || [],
        closingSummary: payload.closingSummary || '',
        hasAnalyzed: true,
      }));

      detailsRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
    } catch (err) {
      const rawMsg =
        err instanceof Error
          ? err.message
          : 'حدث خطأ أثناء الاتصال بخدمة الذكاء الاصطناعي. حاول مرة أخرى.';
      const msg =
        rawMsg.toLowerCase().includes('not match') || rawMsg.toLowerCase().includes('syntaxerror')
          ? 'تعذر قراءة الرد من خدمة التحليل. يرجى إعادة المحاولة والتأكد من وضوح الصور.'
          : rawMsg;
      setAnalyzeError(msg);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGenerateSlides = () => {
    if (lesson.images.length === 0) {
      setGenerateError('ارفع صورة واحدة على الأقل');
      return;
    }

    if (!lesson.warmup.preAssessmentQuestion.trim()) {
      setGenerateError(
        'التهيئة تتطلب وجود سؤال تقويم قبلي محدد. اضغط "حلّل الدرس بالذكاء الاصطناعي" أو أدخل سؤال التقويم القبلي في قسم التهيئة.',
      );
      detailsRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
      return;
    }

    setGenerateError(null);
    setExportMessage(null);

    const generated = generatePresentationSlides(lesson);
    // Keep any custom slides previously added from "اسأل عن الدرس"
    const preservedCustomSlides = lesson.slides.filter((s) => s.kind === 'custom');
    const combinedSlides =
      preservedCustomSlides.length > 0
        ? [
            ...generated.slice(0, generated.length - 1),
            ...preservedCustomSlides,
            generated[generated.length - 1],
          ]
        : generated;

    setLesson((prev) => ({
      ...prev,
      slides: combinedSlides,
      activeSlideIndex: 0,
    }));

    window.setTimeout(() => {
      slidesRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
    }, 60);
  };

  const handleUpdateSlide = (index: number, updated: SlideData) => {
    setLesson((prev) => {
      const next = [...prev.slides];
      next[index] = updated;
      return {...prev, slides: next};
    });
  };

  const handleAddSlide = () => {
    const newSlide: SlideData = {
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      kind: 'custom',
      title: 'شريحة إضافية جديدة',
      subtitle: 'اضغط هنا لإضافة عنوان فرعي أو شرح مختصر',
      bullets: ['النقطة الأولى - اضغط للتعديل', 'النقطة الثانية - اضغط للتعديل'],
      metaSubject: lesson.subject,
      metaGrade: lesson.grade,
    };

    setLesson((prev) => {
      const insertAt =
        prev.slides.length > 0
          ? Math.min(prev.activeSlideIndex + 1, prev.slides.length)
          : 0;
      const nextSlides = [...prev.slides];
      nextSlides.splice(insertAt, 0, newSlide);
      return {
        ...prev,
        slides: nextSlides,
        activeSlideIndex: insertAt,
      };
    });
  };

  const handleDuplicateSlide = () => {
    if (lesson.slides.length === 0) return;
    setLesson((prev) => {
      const idx = Math.min(prev.activeSlideIndex, prev.slides.length - 1);
      const source = prev.slides[idx];
      if (!source) return prev;
      const cloned: SlideData = {
        ...source,
        id: `copy_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        title: `${source.title} (نسخة)`,
        bullets: [...source.bullets],
        strategies: source.strategies ? source.strategies.map((s) => ({...s})) : undefined,
        qaItems: source.qaItems ? source.qaItems.map((q) => ({...q})) : undefined,
      };
      const nextSlides = [...prev.slides];
      nextSlides.splice(idx + 1, 0, cloned);
      return {
        ...prev,
        slides: nextSlides,
        activeSlideIndex: idx + 1,
      };
    });
  };

  const handleDeleteSlide = () => {
    if (lesson.slides.length <= 1) return;
    setLesson((prev) => {
      const idx = Math.min(prev.activeSlideIndex, prev.slides.length - 1);
      const nextSlides = prev.slides.filter((_, i) => i !== idx);
      const nextIndex = Math.max(0, Math.min(idx, nextSlides.length - 1));
      return {
        ...prev,
        slides: nextSlides,
        activeSlideIndex: nextIndex,
      };
    });
  };

  const handleAskQuestion = async (question: string) => {
    if (lesson.images.length === 0) {
      setAskError('ارفع صورة واحدة على الأقل للدرس حتى يقرأها الذكاء الاصطناعي ويجيبك.');
      return;
    }

    setAskError(null);
    setIsAsking(true);

    const userMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      role: 'user',
      content: question,
      createdAt: Date.now(),
    };

    const historySnapshot = lesson.chatMessages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setLesson((prev) => ({
      ...prev,
      chatMessages: [...prev.chatMessages, userMsg],
    }));

    try {
      const response = await fetch(getApiUrl('/api/ask-lesson'), {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          question,
          lessonTitle: lesson.lessonTitle,
          subject: lesson.subject,
          grade: lesson.grade,
          history: historySnapshot,
          images: lesson.images.map((img) => ({
            mimeType: img.mimeType,
            data: img.dataUrl,
          })),
        }),
      });

      const parsedRes = await safeParseApiResponse<{
        answer?: string;
        slideTitle?: string;
        slidePoints?: string[];
      }>(response, 'السؤال');

      if (parsedRes.error || !parsedRes.data) {
        throw new Error(parsedRes.error || 'تعذر الحصول على إجابة. أعد المحاولة.');
      }
      const payload = parsedRes.data;

      const assistantMsg: ChatMessage = {
        id: `ai_${Date.now()}`,
        role: 'assistant',
        content: payload.answer || '',
        slideTitle: payload.slideTitle || question,
        slidePoints: payload.slidePoints || [],
        addedToSlides: false,
        createdAt: Date.now(),
      };

      setLesson((prev) => ({
        ...prev,
        chatMessages: [...prev.chatMessages, assistantMsg],
      }));
    } catch (err) {
      const rawMsg =
        err instanceof Error
          ? err.message
          : 'حدث خطأ أثناء طرح السؤال. حاول مرة أخرى.';
      const msg =
        rawMsg.toLowerCase().includes('not match') || rawMsg.toLowerCase().includes('syntaxerror')
          ? 'تعذر قراءة الإجابة من خدمة الذكاء الاصطناعي. حاول مرة أخرى.'
          : rawMsg;
      setAskError(msg);
    } finally {
      setIsAsking(false);
    }
  };

  const handleAddAnswerToSlides = (message: ChatMessage) => {
    const cleanPoints = (message.slidePoints || [])
      .map((p) => p.trim())
      .filter((p) => p.length > 0);

    const newSlide: SlideData = {
      id: `chat_slide_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      kind: 'custom',
      title: message.slideTitle?.trim() || 'إثراء من مساعد الدرس',
      subtitle: 'إجابة مضافة من محادثة الدرس',
      body: cleanPoints.length === 0 ? message.content : undefined,
      bullets: cleanPoints.length > 0 ? cleanPoints : [message.content],
      metaSubject: lesson.subject,
      metaGrade: lesson.grade,
    };

    setLesson((prev) => {
      const nextSlides = [...prev.slides, newSlide];
      const nextMessages = prev.chatMessages.map((m) =>
        m.id === message.id ? {...m, addedToSlides: true} : m,
      );
      return {
        ...prev,
        slides: nextSlides,
        activeSlideIndex: nextSlides.length - 1,
        chatMessages: nextMessages,
      };
    });

    window.setTimeout(() => {
      slidesRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
    }, 60);
  };

  const handleExportPptx = async () => {
    setExportMessage(null);
    if (lesson.slides.length === 0) {
      setGenerateError('ارفع صورة واحدة على الأقل ثم اضغط "صمّم العرض الآن" قبل التصدير.');
      detailsRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
      return;
    }

    setIsExporting(true);
    try {
      const coverTitle =
        lesson.slides.find((s) => s.kind === 'cover')?.title?.trim() || lesson.lessonTitle;
      await exportSlidesToPptx(lesson.slides, lesson.templateId, coverTitle);
      setExportMessage({
        type: 'success',
        text: 'تم إنشاء وتنزيل ملف البوربوينت (PPTX) بنجاح مع تضمين الصور والألوان.',
      });
    } catch (err) {
      setExportMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'حدث خطأ أثناء تصدير ملف PowerPoint. حاول مرة أخرى.',
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleResetLesson = () => {
    setLesson(INITIAL_LESSON_STATE);
    setAnalyzeError(null);
    setGenerateError(null);
    setAskError(null);
    setExportMessage(null);
    setConfirmReset(false);
  };

  return (
    <div className="min-h-dvh bg-[#F6F7F9] text-slate-900">
      {/* Top Bar: Clean 3-zone header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <a
            href="#top"
            className="font-display text-lg font-extrabold tracking-tight text-teal-800 whitespace-nowrap shrink-0 sm:text-xl"
          >
            مصمم الدروس
          </a>

          <nav
            aria-label="أقسام التطبيق"
            className="hidden items-center gap-6 text-sm font-semibold text-slate-600 md:flex"
          >
            <a
              href="#upload-section"
              className="transition-colors hover:text-teal-800 whitespace-nowrap shrink-0"
            >
              الصور والتحليل
            </a>
            <a
              href="#details-section"
              className="transition-colors hover:text-teal-800 whitespace-nowrap shrink-0"
            >
              بيانات الدرس
            </a>
            <a
              href="#slides-section"
              className="transition-colors hover:text-teal-800 whitespace-nowrap shrink-0"
            >
              العرض التقديمي
            </a>
            <a
              href="#ask-section"
              className="transition-colors hover:text-teal-800 whitespace-nowrap shrink-0"
            >
              اسأل عن الدرس
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() =>
                lesson.slides.length > 0 ? void handleExportPptx() : handleGenerateSlides()
              }
              disabled={isExporting}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0 sm:text-sm"
            >
              <Download className="h-4 w-4" />
              {lesson.slides.length > 0 ? 'تصدير PPTX' : 'صمّم العرض الآن'}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-6xl space-y-6 px-4 py-6 pb-16 sm:px-6">
        {/* Intro & Utility Strip */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:p-6">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
              مصمم الدروس - من صور إلى بوربوينت
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 sm:text-base">
              ارفع صور صفحات الكتاب، ودع الذكاء الاصطناعي يستخرج الأهداف والاستراتيجيات والشرح ويصمم عرض بوربوينت جاهزاً لطلابك.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <PWAInstallButton />
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                درس جديد
              </button>
            ) : (
              <div className="flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-2.5 py-1.5">
                <span className="text-xs font-bold text-red-900">مسح الكل؟</span>
                <button
                  type="button"
                  onClick={handleResetLesson}
                  className="rounded-lg bg-red-700 px-2.5 py-1 text-xs font-bold text-white hover:bg-red-800"
                >
                  نعم
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  إلغاء
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 1. Image Upload & AI Analysis */}
        <div id="upload-section">
          <ImageUploader
            images={lesson.images}
            onImagesChange={handleImagesChange}
            onAnalyze={() => void handleAnalyzeLesson()}
            isAnalyzing={isAnalyzing}
            analyzeError={analyzeError}
            hasAnalyzed={lesson.hasAnalyzed}
          />
        </div>

        {/* 2. Lesson Data Form */}
        <div id="details-section" ref={detailsRef}>
          <LessonDetailsForm
            lesson={lesson}
            onChange={setLesson}
            onGenerateSlides={handleGenerateSlides}
            generateError={generateError}
          />
        </div>

        {/* 3. Interactive Slide Deck Editor & Exporter */}
        <div id="slides-section" ref={slidesRef}>
          <SlideDeckEditor
            slides={lesson.slides}
            activeSlideIndex={lesson.activeSlideIndex}
            templateId={lesson.templateId}
            onSelectTemplate={(id) => setLesson((prev) => ({...prev, templateId: id}))}
            onSelectSlide={(idx) => setLesson((prev) => ({...prev, activeSlideIndex: idx}))}
            onUpdateSlide={handleUpdateSlide}
            onAddSlide={handleAddSlide}
            onDuplicateSlide={handleDuplicateSlide}
            onDeleteSlide={handleDeleteSlide}
            onExportPptx={handleExportPptx}
            isExporting={isExporting}
            exportMessage={exportMessage}
          />
        </div>

        {/* 4. Ask AI About the Lesson */}
        <div id="ask-section" ref={chatRef}>
          <AskLessonChat
            images={lesson.images}
            lessonTitle={lesson.lessonTitle}
            subject={lesson.subject}
            grade={lesson.grade}
            messages={lesson.chatMessages}
            onSendQuestion={handleAskQuestion}
            onAddAnswerToSlides={handleAddAnswerToSlides}
            isAsking={isAsking}
            askError={askError}
          />
        </div>
      </main>
    </div>
  );
}
