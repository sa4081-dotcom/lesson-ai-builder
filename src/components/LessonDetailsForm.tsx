import React from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Clock,
  HelpCircle,
  Layers,
  ListChecks,
  Plus,
  Presentation,
  Trash2,
} from 'lucide-react';
import {
  GRADES,
  STRATEGIES,
  SUBJECTS,
  TEMPLATES,
  type AssessmentQuestion,
  type GradeOption,
  type LessonState,
  type PageAnalysis,
  type StrategyOption,
  type SubjectOption,
  type TemplateId,
} from '../types/lesson';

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
      next[index] = value;
      return {...prev, keyPoints: next};
    });
  };

  const handleAddKeyPoint = () => {
    onChange((prev) => ({
      ...prev,
      keyPoints: [...prev.keyPoints, ''],
    }));
  };

  const handleRemoveKeyPoint = (index: number) => {
    onChange((prev) => ({
      ...prev,
      keyPoints: prev.keyPoints.filter((_, i) => i !== index),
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

  const recommendedEntries = Object.entries(lesson.strategyReasons).filter(
    ([, reason]) => reason && reason.trim().length > 0,
  );

  return (
    <section
      aria-labelledby="lesson-details-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 id="lesson-details-heading" className="text-xl font-bold text-slate-900">
            2. بيانات الدرس والمحتوى التعليمي
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            تتعبأ تلقائياً بعد تحليل الصور، ويمكنك تعديل أي خانة بحرية قبل تصميم الشرائح.
          </p>
        </div>
        {lesson.hasAnalyzed && (
          <span className="text-xs font-semibold text-teal-800">
            تم التعبئة من محتوى الصور · قابل للتعديل
          </span>
        )}
      </div>

      {/* Basic Metadata Grid */}
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <label htmlFor="lesson-title" className="mb-1.5 block text-sm font-semibold text-slate-800">
            اسم الدرس
          </label>
          <input
            id="lesson-title"
            type="text"
            value={lesson.lessonTitle}
            onChange={(e) => onChange((prev) => ({...prev, lessonTitle: e.target.value}))}
            placeholder="يُستخرج تلقائياً من الصور أو اكتب عنوان الدرس هنا"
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
          <label htmlFor="lesson-duration" className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-800">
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

      {/* Learning Objectives */}
      <div className="mt-7 border-t border-slate-100 pt-6">
        <div className="flex items-center gap-2">
          <ListChecks className="h-5 w-5 text-teal-700" />
          <h3 className="text-base font-bold text-slate-900">أهداف التعلم (3 أهداف)</h3>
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
                placeholder={`هدف التعلم رقم ${idx + 1}`}
                aria-label={`هدف التعلم رقم ${idx + 1}`}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Teaching Strategies Multi-Select */}
      <div className="mt-7 border-t border-slate-100 pt-6">
        <h3 className="text-base font-bold text-slate-900">استراتيجيات التعلم المناسبة</h3>
        <p className="mt-0.5 text-xs text-slate-500">
          يختار الذكاء الاصطناعي الأنسب تلقائياً بعد التحليل، ويمكنك تفعيل أو إلغاء أي استراتيجية.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {Array.from(
            new Set([
              ...STRATEGIES,
              ...lesson.selectedStrategies,
              ...Object.keys(lesson.strategyReasons),
            ]),
          )
            .filter(Boolean)
            .map((strategy) => {
              const active = lesson.selectedStrategies.includes(strategy);
              const isRecommended = Boolean(lesson.strategyReasons[strategy]);
              return (
                <button
                  key={strategy}
                  type="button"
                  onClick={() => toggleStrategy(strategy)}
                  aria-pressed={active}
                  className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  {active && <Check className="h-4 w-4 shrink-0" />}
                  <span>{strategy}</span>
                  {isRecommended && !active && (
                    <span className="text-xs font-normal text-orange-700">(مقترحة)</span>
                  )}
                </button>
              );
            })}
        </div>

        {recommendedEntries.length > 0 && (
          <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-bold text-slate-700">
              لماذا اختار الذكاء الاصطناعي هذه الاستراتيجيات؟
            </p>
            {recommendedEntries.map(([name, reason]) => (
              <div key={name} className="text-sm text-slate-700">
                <span className="font-bold text-teal-800">{name}: </span>
                <span>{reason}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Simplified Explanation & Closing Summary */}
      <div className="mt-7 grid grid-cols-1 gap-5 border-t border-slate-100 pt-6 lg:grid-cols-2">
        <div>
          <label
            htmlFor="simplified-explanation"
            className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-slate-900"
          >
            <BookOpen className="h-4 w-4 text-teal-700" />
            شرح مبسط للدرس للطلاب
          </label>
          <textarea
            id="simplified-explanation"
            rows={4}
            value={lesson.simplifiedExplanation}
            onChange={(e) =>
              onChange((prev) => ({...prev, simplifiedExplanation: e.target.value}))
            }
            placeholder="ملخص مبسط بلغة سهلة للطلاب..."
            className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="closing-summary"
            className="mb-1.5 block text-sm font-bold text-slate-900"
          >
            ملخص وخاتمة الدرس
          </label>
          <textarea
            id="closing-summary"
            rows={4}
            value={lesson.closingSummary}
            onChange={(e) =>
              onChange((prev) => ({...prev, closingSummary: e.target.value}))
            }
            placeholder="خلاصة ختامية للدرس..."
            className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Mandatory 3-Step Warmup Section: Pre-Assessment -> Hook -> Introduction */}
      <div className="mt-7 border-t border-slate-100 pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-orange-600" />
            <h3 className="text-base font-bold text-slate-900">
              التهيئة الكاملة (تقويم قبلي ← سؤال انطلاق ← مقدمة)
            </h3>
          </div>
          <span className="text-xs font-semibold text-orange-700">
            سؤال التقويم القبلي إجباري · يتعبى تلقائياً من الصور
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* 1. سؤال التقويم القبلي */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="text-sm font-bold text-teal-800">
              1. سؤال التقويم القبلي (إجباري)
            </div>

            <div>
              <label
                htmlFor="pre-assessment-q"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                السؤال (يقيس معلومة سابقة محددة)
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
                placeholder="سؤال محدد من الدرس السابق مرتبط بالدرس الجديد..."
                className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="pre-assessment-skill"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                المعلومة السابقة التي يقيسها السؤال
              </label>
              <input
                id="pre-assessment-skill"
                type="text"
                value={lesson.warmup.preAssessmentSkillMeasured}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    warmup: {...prev.warmup, preAssessmentSkillMeasured: e.target.value},
                  }))
                }
                placeholder="المهارة أو المعلومة السابقة المقاسة..."
                className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="pre-assessment-answer"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                الإجابة الصحيحة المتوقعة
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
                placeholder="الإجابة الصحيحة المتوقعة من الطلاب..."
                className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="pre-assessment-remediation"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                إذا أجاب الطلاب خطأ، وش أسوي؟
              </label>
              <input
                id="pre-assessment-remediation"
                type="text"
                value={lesson.warmup.preAssessmentRemediation}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    warmup: {...prev.warmup, preAssessmentRemediation: e.target.value},
                  }))
                }
                placeholder="جملة واحدة لمعالجة النقص قبل البدء..."
                className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          {/* 2. سؤال التهيئة / سؤال الانطلاق */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="text-sm font-bold text-orange-700">
              2. سؤال التهيئة / سؤال الانطلاق
            </div>

            <div>
              <label
                htmlFor="hook-question"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                السؤال المشوق (يربط التقويم القبلي بالدرس الجديد)
              </label>
              <textarea
                id="hook-question"
                rows={4}
                value={lesson.warmup.hookQuestion}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    hookQuestion: e.target.value,
                    warmup: {...prev.warmup, hookQuestion: e.target.value},
                  }))
                }
                placeholder="سؤال مشوق يربط بين إجابة التقويم القبلي وفكرة الدرس الجديد..."
                className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="hook-presentation"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                كيف أعرضه على الطلاب، وكم دقيقة أعطيهم؟
              </label>
              <textarea
                id="hook-presentation"
                rows={3}
                value={lesson.warmup.hookPresentationMethod}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    warmup: {...prev.warmup, hookPresentationMethod: e.target.value},
                  }))
                }
                placeholder="طريقة العرض والمدة بالدقائق..."
                className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs leading-relaxed text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          {/* 3. المقدمة */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="text-sm font-bold text-slate-900">
              3. المقدمة (3 إلى 4 أسطر)
            </div>

            <div>
              <label
                htmlFor="warmup-intro"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                المقدمة التي تُقال بعد التقويم القبلي للربط بالدرس الجديد
              </label>
              <textarea
                id="warmup-intro"
                rows={8}
                value={lesson.warmup.introduction}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    warmup: {...prev.warmup, introduction: e.target.value},
                  }))
                }
                placeholder="مقدمة قصيرة تربط بين ما يعرفه الطلاب وما سيتعلمونه اليوم..."
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm leading-relaxed text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Key Points */}
      <div className="mt-7 border-t border-slate-100 pt-6">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-bold text-slate-900">النقاط الرئيسية في الدرس</h3>
          <button
            type="button"
            onClick={handleAddKeyPoint}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            إضافة نقطة
          </button>
        </div>
        {lesson.keyPoints.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            ستظهر أهم النقاط المستخرجة هنا بعد تحليل الصور، أو يمكنك إضافة نقاط يدوياً.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {lesson.keyPoints.map((pt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  value={pt}
                  onChange={(e) => handleKeyPointChange(idx, e.target.value)}
                  placeholder={`النقطة ${idx + 1}`}
                  className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveKeyPoint(idx)}
                  aria-label={`حذف النقطة ${idx + 1}`}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Per-page extracted points */}
      {lesson.images.length > 0 && (
        <div className="mt-7 border-t border-slate-100 pt-6">
          <h3 className="text-base font-bold text-slate-900">نقاط كل صفحة مرفوعة</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            كل صورة ستحصل على شريحة مستقلة بعنوان &quot;محتوى الدرس - صفحة X&quot; مع هذه النقاط.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
            {lesson.images.map((img, pIdx) => {
              const pageData = lesson.pageAnalyses[pIdx] ?? {
                pageNumber: pIdx + 1,
                pageSummaryTitle: `محتوى الدرس - صفحة ${pIdx + 1}`,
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
                        اضغط &quot;حلّل الدرس بالذكاء الاصطناعي&quot; لاستخراج نقاط هذه الصفحة أو أضف نقطة يدوياً.
                      </p>
                    ) : (
                      pageData.points.map((pt, ptIdx) => (
                        <div key={ptIdx} className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={pt}
                            onChange={(e) => handlePagePointChange(pIdx, ptIdx, e.target.value)}
                            placeholder={`نقطة ${ptIdx + 1} لصفحة ${pIdx + 1}`}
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

      {/* Assessment Questions */}
      <div className="mt-7 border-t border-slate-100 pt-6">
        <h3 className="text-base font-bold text-slate-900">أسئلة التقويم (3 أسئلة مع الإجابات)</h3>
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
                  placeholder={`اكتب سؤال التقويم ${idx + 1}`}
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
                <input
                  type="text"
                  value={q.answer}
                  onChange={(e) => handleAssessmentChange(idx, 'answer', e.target.value)}
                  placeholder="الإجابة النموذجية"
                  className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Generate Slides Action */}
      <div className="mt-7 flex flex-col items-stretch justify-between gap-4 border-t border-slate-200 pt-6 sm:flex-row sm:items-center">
        <div className="text-sm text-slate-600">
          سيتم توليد شرائح العرض بالترتيب: الغلاف، الأهداف، الاستراتيجيات، التهيئة، شريحة لكل صورة، التقويم، والخاتمة.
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
