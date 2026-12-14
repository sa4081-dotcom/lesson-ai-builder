import React, {useRef, useState} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Film,
  HelpCircle,
  Layers,
  Link2,
  ListChecks,
  Loader2,
  Plus,
  Presentation,
  Sparkles,
  Trash2,
  Video,
} from 'lucide-react';
import {
  GRADES,
  STRATEGIES,
  SUBJECTS,
  TEMPLATES,
  type ActivityItem,
  type AssessmentQuestion,
  type ExternalLinkItem,
  type GradeOption,
  type LessonState,
  type PageAnalysis,
  type StrategyOption,
  type SubjectOption,
  type TemplateId,
} from '../types/lesson';
import {
  extractYouTubeId,
  MAX_RECOMMENDED_VIDEO_BYTES,
  normalizeExternalUrl,
  processMp4VideoFiles,
} from '../utils/mediaUtils';

interface LessonDetailsFormProps {
  lesson: LessonState;
  onChange: (updater: (prev: LessonState) => LessonState) => void;
  onGenerateSlides: () => void;
  generateError: string | null;
}

export const LessonDetailsForm: React.FC<LessonDetailsFormProps> = ({
  lesson,
  onChange,
  onGenerateSlides,
  generateError,
}) => {
  const [linkUrlInput, setLinkUrlInput] = useState('');
  const [linkTitleInput, setLinkTitleInput] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const [isProcessingVideos, setIsProcessingVideos] = useState(false);
  const [videoErrors, setVideoErrors] = useState<string[]>([]);
  const [showOversizeAlert, setShowOversizeAlert] = useState(false);

  const handleAddExternalLink = () => {
    const normalized = normalizeExternalUrl(linkUrlInput);
    if (!normalized) {
      setLinkError('الصق رابطاً صحيحاً أولاً (رابط يوتيوب، موقع، أو مقطع فيديو).');
      return;
    }
    try {
      new URL(normalized);
    } catch {
      setLinkError('صيغة الرابط غير صحيحة. تأكد من كتابة أو لصق الرابط كاملاً.');
      return;
    }

    const ytId = extractYouTubeId(normalized);
    const title = linkTitleInput.trim() || (ytId ? 'شاهد الفيديو' : 'رابط إضافي');

    const newLink: ExternalLinkItem = {
      id: `link_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title,
      url: normalized,
      youtubeId: ytId ?? undefined,
    };

    onChange((prev) => ({
      ...prev,
      externalLinks: [...prev.externalLinks, newLink],
    }));
    setLinkUrlInput('');
    setLinkTitleInput('');
    setLinkError(null);
  };

  const handleRemoveExternalLink = (id: string) => {
    onChange((prev) => ({
      ...prev,
      externalLinks: prev.externalLinks.filter((l) => l.id !== id),
    }));
  };

  const handleVideoFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setVideoErrors([]);
    setIsProcessingVideos(true);
    try {
      const {videos, errors, hasOversizeWarning} = await processMp4VideoFiles(fileList);
      if (errors.length > 0) {
        setVideoErrors(errors);
      }
      if (hasOversizeWarning) {
        setShowOversizeAlert(true);
      }
      if (videos.length > 0) {
        onChange((prev) => ({
          ...prev,
          localVideos: [...prev.localVideos, ...videos],
        }));
      }
    } catch {
      setVideoErrors(['تعذر قراءة ملف الفيديو. تأكد من أنه بصيغة MP4 صالحة.']);
    } finally {
      setIsProcessingVideos(false);
    }
  };

  const handleMoveVideo = (index: number, direction: 'forward' | 'backward') => {
    const targetIndex = direction === 'forward' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= lesson.localVideos.length) return;
    onChange((prev) => {
      const copy = [...prev.localVideos];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, moved);
      return {...prev, localVideos: copy};
    });
  };

  const handleRemoveVideo = (id: string) => {
    onChange((prev) => ({
      ...prev,
      localVideos: prev.localVideos.filter((v) => v.id !== id),
    }));
  };

  const handleVideoTitleChange = (id: string, nextTitle: string) => {
    onChange((prev) => ({
      ...prev,
      localVideos: prev.localVideos.map((v) =>
        v.id === id ? {...v, title: nextTitle} : v,
      ),
    }));
  };

  const hasAnyOversizeVideo =
    showOversizeAlert ||
    lesson.localVideos.some((v) => v.sizeBytes > MAX_RECOMMENDED_VIDEO_BYTES);
  const handleObjectiveChange = (index: number, value: string) => {
    onChange((prev) => {
      const next = [...prev.objectives];
      while (next.length <= index) next.push('');
      next[index] = value;
      return {...prev, objectives: next};
    });
  };

  const toggleStrategy = (strategy: StrategyOption) => {
    onChange((prev) => {
      const exists = prev.selectedStrategies.includes(strategy);
      const nextStrategies = exists
        ? prev.selectedStrategies.filter((s) => s !== strategy)
        : [...prev.selectedStrategies, strategy];
      return {...prev, selectedStrategies: nextStrategies};
    });
  };

  const handleKeyPointChange = (index: number, value: string) => {
    onChange((prev) => {
      const next = [...prev.keyPoints];
      while (next.length <= index) next.push('');
      next[index] = value;
      return {...prev, keyPoints: next};
    });
  };

  const handleActivityChange = (
    index: number,
    field: keyof ActivityItem,
    value: string,
  ) => {
    onChange((prev) => {
      const next = [...prev.activities];
      while (next.length <= index) {
        next.push({strategy: 'تعاوني', question: '', answer: ''});
      }
      next[index] = {...next[index], [field]: value};
      return {...prev, activities: next};
    });
  };

  const handleAddActivity = () => {
    onChange((prev) => ({
      ...prev,
      activities: [
        ...prev.activities,
        {strategy: prev.selectedStrategies[0] || 'عصف ذهني', question: '', answer: ''},
      ],
    }));
  };

  const handleRemoveActivity = (index: number) => {
    onChange((prev) => ({
      ...prev,
      activities: prev.activities.filter((_, i) => i !== index),
    }));
  };

  const handleAssessmentChange = (
    index: number,
    field: keyof AssessmentQuestion,
    value: string,
  ) => {
    onChange((prev) => {
      const next = [...prev.assessmentQuestions];
      while (next.length <= index) {
        next.push({question: '', answer: ''});
      }
      next[index] = {...next[index], [field]: value};
      return {...prev, assessmentQuestions: next};
    });
  };

  const handlePagePointChange = (pageIndex: number, pointIndex: number, value: string) => {
    onChange((prev) => {
      const nextPages: PageAnalysis[] = prev.images.map((_, idx) => {
        const existing = prev.pageAnalyses[idx];
        return (
          existing ?? {
            pageNumber: idx + 1,
            pageSummaryTitle: `محتوى الدرس - صفحة ${idx + 1}`,
            points: [''],
          }
        );
      });
      const target = {...nextPages[pageIndex]};
      const points = [...target.points];
      points[pointIndex] = value;
      target.points = points;
      nextPages[pageIndex] = target;
      return {...prev, pageAnalyses: nextPages};
    });
  };

  const handleAddPagePoint = (pageIndex: number) => {
    onChange((prev) => {
      const nextPages: PageAnalysis[] = prev.images.map((_, idx) => {
        const existing = prev.pageAnalyses[idx];
        return (
          existing ?? {
            pageNumber: idx + 1,
            pageSummaryTitle: `محتوى الدرس - صفحة ${idx + 1}`,
            points: [],
          }
        );
      });
      nextPages[pageIndex] = {
        ...nextPages[pageIndex],
        points: [...nextPages[pageIndex].points, ''],
      };
      return {...prev, pageAnalyses: nextPages};
    });
  };

  const handleRemovePagePoint = (pageIndex: number, pointIndex: number) => {
    onChange((prev) => {
      const nextPages = [...prev.pageAnalyses];
      if (!nextPages[pageIndex]) return prev;
      nextPages[pageIndex] = {
        ...nextPages[pageIndex],
        points: nextPages[pageIndex].points.filter((_, i) => i !== pointIndex),
      };
      return {...prev, pageAnalyses: nextPages};
    });
  };

  const activitiesToRender =
    lesson.activities.length > 0
      ? lesson.activities
      : [
          {strategy: lesson.selectedStrategies[0] || 'عصف ذهني', question: '', answer: ''},
          {strategy: lesson.selectedStrategies[1] || 'تعاوني', question: '', answer: ''},
        ];

  return (
    <section
      aria-labelledby="lesson-details-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 id="lesson-details-heading" className="text-xl font-bold text-slate-900">
            2. محتوى الشرائح (موجز وجاهز للطلاب)
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            يتعبى تلقائياً من الصور، ويمكنك تعديل أي جملة قبل توليد الشرائح.
          </p>
        </div>
        {lesson.hasAnalyzed && (
          <span className="text-xs font-semibold text-teal-800">
            تم التعبئة من الصور · قابل للتعديل
          </span>
        )}
      </div>

      {/* Basic Metadata Grid */}
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <label htmlFor="lesson-title" className="mb-1.5 block text-sm font-semibold text-slate-800">
            اسم الدرس (يظهر في الغلاف بخط ضخم)
          </label>
          <input
            id="lesson-title"
            type="text"
            value={lesson.lessonTitle}
            onChange={(e) => onChange((prev) => ({...prev, lessonTitle: e.target.value}))}
            placeholder="يُستخرج تلقائياً من الصور"
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="lesson-subject" className="mb-1.5 block text-sm font-semibold text-slate-800">
            المادة
          </label>
          <select
            id="lesson-subject"
            value={lesson.subject}
            onChange={(e) =>
              onChange((prev) => ({...prev, subject: e.target.value as SubjectOption}))
            }
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
          >
            {SUBJECTS.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
            {lesson.subject && !SUBJECTS.includes(lesson.subject as (typeof SUBJECTS)[number]) && (
              <option value={lesson.subject}>{lesson.subject}</option>
            )}
          </select>
        </div>

        <div>
          <label htmlFor="lesson-grade" className="mb-1.5 block text-sm font-semibold text-slate-800">
            الصف الدراسي
          </label>
          <select
            id="lesson-grade"
            value={lesson.grade}
            onChange={(e) =>
              onChange((prev) => ({...prev, grade: e.target.value as GradeOption}))
            }
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
          >
            {GRADES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
            {lesson.grade && !GRADES.includes(lesson.grade as (typeof GRADES)[number]) && (
              <option value={lesson.grade}>{lesson.grade}</option>
            )}
          </select>
        </div>

        <div className="sm:col-span-2 lg:col-span-1">
          <label
            htmlFor="lesson-duration"
            className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-800"
          >
            <Clock className="h-4 w-4 text-slate-500" />
            مدة الحصة
          </label>
          <input
            id="lesson-duration"
            type="text"
            value={lesson.duration}
            onChange={(e) => onChange((prev) => ({...prev, duration: e.target.value}))}
            placeholder="مثال: 45 دقيقة"
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
          />
        </div>

        {/* Theme Quick Picker */}
        <div className="sm:col-span-2 lg:col-span-3">
          <span className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-800">
            <Layers className="h-4 w-4 text-slate-500" />
            قالب التصميم والألوان
          </span>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {(Object.keys(TEMPLATES) as TemplateId[]).map((tplId) => {
              const tpl = TEMPLATES[tplId];
              const isSelected = lesson.templateId === tplId;
              return (
                <button
                  key={tplId}
                  type="button"
                  onClick={() => onChange((prev) => ({...prev, templateId: tplId}))}
                  className={`flex min-h-[44px] items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-right transition-colors ${
                    isSelected
                      ? 'border-teal-700 bg-teal-50/70 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900">{tpl.name}</div>
                    <div className="truncate text-xs text-slate-500">{tpl.subtitle}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <span
                      className="h-4 w-4 rounded-full border border-slate-300"
                      style={{backgroundColor: tpl.slideBg}}
                    />
                    <span
                      className="h-4 w-4 rounded-full"
                      style={{backgroundColor: tpl.primary}}
                    />
                    <span
                      className="h-4 w-4 rounded-full"
                      style={{backgroundColor: tpl.accent}}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3 Learning Objectives */}
      <div className="mt-7 border-t border-slate-100 pt-6">
        <div className="flex items-center gap-2">
          <ListChecks className="h-5 w-5 text-teal-700" />
          <h3 className="text-base font-bold text-slate-900">أهداف الدرس (3 أهداف قصيرة)</h3>
        </div>
        <div className="mt-3 space-y-2.5">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="flex items-center gap-2.5">
              <span className="tabular-nums-ar flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-700">
                {idx + 1}
              </span>
              <input
                type="text"
                value={lesson.objectives[idx] ?? ''}
                onChange={(e) => handleObjectiveChange(idx, e.target.value)}
                placeholder={`الهدف ${idx + 1}`}
                aria-label={`الهدف ${idx + 1}`}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Pre-Assessment & Hook Questions (Each splits into Question Slide -> Answer Slide) */}
      <div className="mt-7 border-t border-slate-100 pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-orange-600" />
            <h3 className="text-base font-bold text-slate-900">
              التقويم القبلي وسؤال التهيئة (سؤال في شريحة ← إجابة في الشريحة التالية)
            </h3>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* التقويم القبلي */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="text-sm font-bold text-teal-800">التقويم القبلي</div>
            <div>
              <label
                htmlFor="pre-assessment-q"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                سؤال التقويم القبلي
              </label>
              <textarea
                id="pre-assessment-q"
                rows={2}
                value={lesson.warmup.preAssessmentQuestion}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    warmup: {...prev.warmup, preAssessmentQuestion: e.target.value},
                  }))
                }
                placeholder="سؤال محدد يقيس المعلومة السابقة..."
                className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="pre-assessment-answer"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                إجابة التقويم القبلي
              </label>
              <input
                id="pre-assessment-answer"
                type="text"
                value={lesson.warmup.preAssessmentCorrectAnswer}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    warmup: {...prev.warmup, preAssessmentCorrectAnswer: e.target.value},
                  }))
                }
                placeholder="الإجابة الصحيحة المختصرة..."
                className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          {/* سؤال التهيئة */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="text-sm font-bold text-orange-700">سؤال التهيئة</div>
            <div>
              <label
                htmlFor="hook-question"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                سؤال التهيئة المشوق
              </label>
              <textarea
                id="hook-question"
                rows={2}
                value={lesson.warmup.hookQuestion}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    hookQuestion: e.target.value,
                    warmup: {...prev.warmup, hookQuestion: e.target.value},
                  }))
                }
                placeholder="سؤال يثير حماس الطلاب لبداية الدرس..."
                className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="hook-answer"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                إجابة سؤال التهيئة
              </label>
              <input
                id="hook-answer"
                type="text"
                value={lesson.warmup.hookAnswer}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    warmup: {...prev.warmup, hookAnswer: e.target.value},
                  }))
                }
                placeholder="الإجابة المشوقة المختصرة..."
                className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Per-page extracted short points */}
      {lesson.images.length > 0 && (
        <div className="mt-7 border-t border-slate-100 pt-6">
          <h3 className="text-base font-bold text-slate-900">محتوى الدرس (نقاط قصيرة لكل صورة)</h3>
          <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
            {lesson.images.map((img, pIdx) => {
              const pageData = lesson.pageAnalyses[pIdx] ?? {
                pageNumber: pIdx + 1,
                pageSummaryTitle: `صفحة ${pIdx + 1}`,
                points: [],
              };
              return (
                <div
                  key={img.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="tabular-nums-ar text-sm font-bold text-slate-900">
                      محتوى الدرس - صفحة {pIdx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleAddPagePoint(pIdx)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      نقطة
                    </button>
                  </div>
                  <div className="mt-2.5 space-y-2">
                    {pageData.points.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        تتعبى تلقائياً عند التحليل، أو أضف نقطة يدوياً.
                      </p>
                    ) : (
                      pageData.points.map((pt, ptIdx) => (
                        <div key={ptIdx} className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={pt}
                            onChange={(e) => handlePagePointChange(pIdx, ptIdx, e.target.value)}
                            placeholder={`نقطة ${ptIdx + 1}`}
                            className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemovePagePoint(pIdx, ptIdx)}
                            aria-label="حذف النقطة"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Strategies quick tag */}
      <div className="mt-7 border-t border-slate-100 pt-6">
        <h3 className="text-base font-bold text-slate-900">الاستراتيجيات (تظهر بكلمة واحدة مع الأنشطة)</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {Array.from(
            new Set([
              ...STRATEGIES,
              ...lesson.selectedStrategies,
            ]),
          )
            .filter(Boolean)
            .map((strategy) => {
              const active = lesson.selectedStrategies.includes(strategy);
              return (
                <button
                  key={strategy}
                  type="button"
                  onClick={() => toggleStrategy(strategy)}
                  aria-pressed={active}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 py-1.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  {active && <Check className="h-4 w-4 shrink-0" />}
                  <span>{strategy}</span>
                </button>
              );
            })}
        </div>
      </div>

      {/* Classroom Activities (1-word strategy + Question -> Answer) */}
      <div className="mt-7 border-t border-slate-100 pt-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-teal-700" />
            <h3 className="text-base font-bold text-slate-900">
              الأنشطة التفاعلية (سؤال نشاط ← إجابة النشاط)
            </h3>
          </div>
          <button
            type="button"
            onClick={handleAddActivity}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            إضافة نشاط
          </button>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {activitiesToRender.map((act, idx) => (
            <div
              key={idx}
              className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="tabular-nums-ar text-xs font-bold text-teal-800">
                  نشاط {idx + 1}
                </span>
                {activitiesToRender.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveActivity(idx)}
                    aria-label="حذف النشاط"
                    className="rounded-lg p-1 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <input
                type="text"
                value={act.strategy}
                onChange={(e) => handleActivityChange(idx, 'strategy', e.target.value)}
                placeholder="الاستراتيجية بكلمة واحدة (مثال: تعاوني)"
                className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-teal-900 focus:border-teal-600 focus:outline-none"
              />
              <textarea
                rows={2}
                value={act.question}
                onChange={(e) => handleActivityChange(idx, 'question', e.target.value)}
                placeholder={`سؤال النشاط ${idx + 1}`}
                className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
              <input
                type="text"
                value={act.answer}
                onChange={(e) => handleActivityChange(idx, 'answer', e.target.value)}
                placeholder="إجابة النشاط"
                className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Assessment Questions (3 items, each Question -> Answer) */}
      <div className="mt-7 border-t border-slate-100 pt-6">
        <h3 className="text-base font-bold text-slate-900">
          أسئلة التقويم (كل سؤال في شريحة ← وإجابته في الشريحة التالية)
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {[0, 1, 2].map((idx) => {
            const q = lesson.assessmentQuestions[idx] ?? {question: '', answer: ''};
            return (
              <div
                key={idx}
                className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="tabular-nums-ar text-xs font-bold text-teal-800">
                  سؤال التقويم {idx + 1}
                </div>
                <textarea
                  rows={2}
                  value={q.question}
                  onChange={(e) => handleAssessmentChange(idx, 'question', e.target.value)}
                  placeholder={`سؤال التقويم ${idx + 1}`}
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
                <input
                  type="text"
                  value={q.answer}
                  onChange={(e) => handleAssessmentChange(idx, 'answer', e.target.value)}
                  placeholder="الإجابة الصحيحة"
                  className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Closing Summary: Strictly 4 short points */}
      <div className="mt-7 border-t border-slate-100 pt-6">
        <h3 className="text-base font-bold text-slate-900">خلاصة الدرس (4 نقاط رئيسية فقط)</h3>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="tabular-nums-ar flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-700">
                {idx + 1}
              </span>
              <input
                type="text"
                value={lesson.keyPoints[idx] ?? ''}
                onChange={(e) => handleKeyPointChange(idx, e.target.value)}
                placeholder={`نقطة الخلاصة ${idx + 1}`}
                className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Optional Media Section 1: External Links / YouTube ONLY */}
      <div className="mt-7 border-t border-slate-100 pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link2 className="h-5 w-5 text-teal-700" />
            <h3 className="text-base font-bold text-slate-900">
              رابط أو فيديو من الإنترنت - اختياري
            </h3>
          </div>
          {lesson.externalLinks.length > 0 && (
            <span className="tabular-nums-ar text-xs font-bold text-teal-800">
              تمت إضافة {lesson.externalLinks.length} رابط
            </span>
          )}
        </div>
        <p className="mt-1 text-xs text-slate-600">
          يقبل رابط يوتيوب، ورابط موقع، ورابط مقطع فيديو. سيظهر كل رابط في شريحة مستقلة قبل الختام.
        </p>

        <div className="mt-3 grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label htmlFor="external-link-url" className="mb-1 block text-xs font-semibold text-slate-700">
              الرابط (يوتيوب أو موقع أو فيديو)
            </label>
            <input
              id="external-link-url"
              type="url"
              dir="ltr"
              value={linkUrlInput}
              onChange={(e) => {
                setLinkUrlInput(e.target.value);
                if (linkError) setLinkError(null);
              }}
              placeholder="https://www.youtube.com/watch?v=..."
              className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-left text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-4">
            <label htmlFor="external-link-title" className="mb-1 block text-xs font-semibold text-slate-700">
              عنوان الرابط
            </label>
            <input
              id="external-link-title"
              type="text"
              value={linkTitleInput}
              onChange={(e) => setLinkTitleInput(e.target.value)}
              placeholder='مثال: "شاهد الفيديو" أو "لعبة تعليمية" أو "موقع إضافي"'
              className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="flex items-end sm:col-span-3">
            <button
              type="button"
              onClick={handleAddExternalLink}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-teal-800 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              إضافة رابط
            </button>
          </div>
        </div>

        {linkError && (
          <div
            role="alert"
            className="mt-2.5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-900"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-red-700" />
            <span>{linkError}</span>
          </div>
        )}

        {lesson.externalLinks.length > 0 && (
          <div className="mt-3 space-y-2">
            {lesson.externalLinks.map((link, idx) => (
              <div
                key={link.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums-ar text-xs font-bold text-teal-800">
                      {idx + 1}.
                    </span>
                    <span className="text-sm font-bold text-slate-900">{link.title}</span>
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                      {link.youtubeId ? 'يوتيوب' : 'رابط خارجي'}
                    </span>
                  </div>
                  <p dir="ltr" className="truncate text-left text-xs text-slate-500">
                    {link.url}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveExternalLink(link.id)}
                  aria-label={`حذف الرابط ${link.title}`}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  حذف
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Optional Media Section 2: Local MP4 Videos ONLY */}
      <div className="mt-7 border-t border-slate-100 pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-2">
            <Film className="h-5 w-5 text-orange-600" />
            <h3 className="text-base font-bold text-slate-900">
              مقاطع فيديو من جهازي - اختياري
            </h3>
          </div>
          <span className="tabular-nums-ar text-sm font-semibold text-teal-800">
            تم رفع {lesson.localVideos.length} مقطع فيديو
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          يدعم اختيار أكثر من مقطع فيديو بصيغة MP4 فقط، وتظهر شرائح الفيديو بعد الروابط وقبل الختام.
        </p>

        <input
          ref={videoInputRef}
          type="file"
          accept=".mp4,video/mp4"
          multiple
          onChange={(e) => {
            void handleVideoFilesSelected(e.target.files);
            e.target.value = '';
          }}
          className="sr-only"
          id="local-videos-input"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-700">
              {isProcessingVideos ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Video className="h-5 w-5" />
              )}
            </div>
            <div className="text-xs text-slate-600 sm:text-sm">
              <p className="font-bold text-slate-900">أضف مقاطع فيديو تعليمية من جهازك</p>
              <p>بصيغة MP4 فقط · لا يعمل تلقائياً في الحصة إلا عند الضغط</p>
            </div>
          </div>

          <button
            type="button"
            disabled={isProcessingVideos}
            onClick={() => videoInputRef.current?.click()}
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-orange-700 disabled:opacity-60 whitespace-nowrap"
          >
            <Video className="h-4 w-4" />
            {isProcessingVideos ? 'جاري تجهيز المقطع...' : 'اختر مقطع فيديو من جهازك'}
          </button>
        </div>

        {hasAnyOversizeVideo && (
          <div
            role="status"
            className="mt-3 flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-950"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
            <span>المقطع كبير، حاول مقطع أصغر من 50 ميجا عشان ما يثقل العرض</span>
          </div>
        )}

        {videoErrors.length > 0 && (
          <div
            role="alert"
            className="mt-3 space-y-1 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-900"
          >
            {videoErrors.map((err, i) => (
              <div key={i} className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-700" />
                <span>{err}</span>
              </div>
            ))}
          </div>
        )}

        {lesson.localVideos.length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {lesson.localVideos.map((vid, idx) => (
              <div
                key={vid.id}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-slate-100">
                  <img
                    src={vid.thumbnailDataUrl}
                    alt={vid.title || vid.name}
                    className="h-full w-full object-cover"
                  />
                  <span className="tabular-nums-ar absolute bottom-2 left-2 rounded-lg bg-slate-900/80 px-2 py-0.5 text-[11px] font-bold text-white">
                    {vid.durationLabel}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
                  <div className="space-y-1">
                    <input
                      type="text"
                      value={vid.title}
                      onChange={(e) => handleVideoTitleChange(vid.id, e.target.value)}
                      aria-label={`عنوان مقطع الفيديو ${idx + 1}`}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="truncate" title={vid.name}>
                        {vid.name}
                      </span>
                      <span className="tabular-nums-ar shrink-0 font-semibold">
                        {vid.durationLabel}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 border-t border-slate-100 pt-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveVideo(idx, 'forward')}
                        disabled={idx === 0}
                        aria-label={`تقديم المقطع ${idx + 1}`}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                        تقديم
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveVideo(idx, 'backward')}
                        disabled={idx === lesson.localVideos.length - 1}
                        aria-label={`تأخير المقطع ${idx + 1}`}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                      >
                        تأخير
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveVideo(vid.id)}
                      aria-label={`حذف المقطع ${vid.title || vid.name}`}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      حذف
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Generate Slides Action */}
      <div className="mt-7 flex flex-col items-stretch justify-between gap-4 border-t border-slate-200 pt-6 sm:flex-row sm:items-center">
        <div className="text-sm text-slate-600">
          الترتيب التفاعلي: الغلاف، الأهداف، تقويم قبلي (سؤال ← إجابة)، تهيئة (سؤال ← إجابة)، صفحات الدرس، الأنشطة، التقويم، والـ 4 نقاط للخلاصة.
        </div>
        <button
          type="button"
          onClick={onGenerateSlides}
          className="inline-flex min-h-[50px] shrink-0 items-center justify-center gap-2.5 rounded-xl bg-teal-700 px-8 py-3 text-base font-bold text-white shadow-sm transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
        >
          <Presentation className="h-5 w-5" />
          صمّم العرض الآن
        </button>
      </div>

      {generateError && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-950"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-amber-700" />
          <span>{generateError}</span>
        </div>
      )}
    </section>
  );
};
