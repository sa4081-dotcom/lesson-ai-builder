import React, {useEffect, useState} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  FilePlus2,
  Lightbulb,
  Loader2,
  Maximize2,
  Minimize2,
  Plus,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import {
  TEMPLATES,
  type SlideData,
  type TemplateId,
  type TemplateTheme,
} from '../types/lesson';

interface SlideDeckEditorProps {
  slides: SlideData[];
  activeSlideIndex: number;
  templateId: TemplateId;
  onSelectTemplate: (id: TemplateId) => void;
  onSelectSlide: (index: number) => void;
  onUpdateSlide: (index: number, updated: SlideData) => void;
  onAddSlide: () => void;
  onDuplicateSlide: () => void;
  onDeleteSlide: () => void;
  onExportPptx: () => Promise<void>;
  isExporting: boolean;
  exportMessage: {type: 'success' | 'error'; text: string} | null;
}

interface EditableFieldProps {
  value: string;
  onChange: (val: string) => void;
  multiline?: boolean;
  readOnly?: boolean;
  className?: string;
  style?: React.CSSProperties;
  placeholder?: string;
  ariaLabel?: string;
}

const EditableField: React.FC<EditableFieldProps> = ({
  value,
  onChange,
  multiline = false,
  readOnly = false,
  className = '',
  style,
  placeholder = 'اضغط للتعديل...',
  ariaLabel,
}) => {
  const [editing, setEditing] = useState(false);

  if (readOnly) {
    return (
      <div className={className} style={style}>
        {value || placeholder}
      </div>
    );
  }

  if (editing) {
    if (multiline) {
      return (
        <textarea
          autoFocus
          rows={3}
          value={value}
          aria-label={ariaLabel}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => setEditing(false)}
          className={`w-full rounded-lg border-2 border-teal-600 bg-white/95 px-2.5 py-1.5 text-slate-900 shadow-sm focus:outline-none ${className}`}
          style={{...style, color: '#0F172A'}}
        />
      );
    }
    return (
      <input
        type="text"
        autoFocus
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => setEditing(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') setEditing(false);
        }}
        className={`w-full rounded-lg border-2 border-teal-600 bg-white/95 px-2.5 py-1 text-slate-900 shadow-sm focus:outline-none ${className}`}
        style={{...style, color: '#0F172A'}}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      title="اضغط لتعديل النص"
      className={`group/edit w-full cursor-text rounded-lg border border-transparent px-1.5 py-0.5 text-right transition-colors hover:border-dashed hover:border-slate-400/70 hover:bg-black/[0.03] ${className}`}
      style={style}
    >
      {value ? (
        <span>{value}</span>
      ) : (
        <span className="opacity-50">{placeholder}</span>
      )}
    </button>
  );
};

interface SlideCanvasProps {
  slide: SlideData;
  slideIndex: number;
  totalSlides: number;
  theme: TemplateTheme;
  readOnly?: boolean;
  showAnswers: boolean;
  onChangeSlide: (updated: SlideData) => void;
}

const SlideCanvas: React.FC<SlideCanvasProps> = ({
  slide,
  slideIndex,
  totalSlides,
  theme,
  readOnly = false,
  showAnswers,
  onChangeSlide,
}) => {
  const updateField = <K extends keyof SlideData>(key: K, val: SlideData[K]) => {
    onChangeSlide({...slide, [key]: val});
  };

  const updateBullet = (idx: number, val: string) => {
    const next = [...slide.bullets];
    next[idx] = val;
    onChangeSlide({...slide, bullets: next});
  };

  const addBullet = () => {
    onChangeSlide({...slide, bullets: [...slide.bullets, 'نقطة جديدة قابلة للتعديل']});
  };

  const removeBullet = (idx: number) => {
    onChangeSlide({...slide, bullets: slide.bullets.filter((_, i) => i !== idx)});
  };

  const updateStrategy = (idx: number, field: 'name' | 'reason', val: string) => {
    const list = [...(slide.strategies ?? [])];
    list[idx] = {...list[idx], [field]: val};
    onChangeSlide({...slide, strategies: list});
  };

  const updateQA = (idx: number, field: 'question' | 'answer', val: string) => {
    const list = [...(slide.qaItems ?? [])];
    list[idx] = {...list[idx], [field]: val};
    onChangeSlide({...slide, qaItems: list});
  };

  return (
    <div
      dir="rtl"
      className="relative flex w-full flex-col overflow-hidden rounded-2xl border shadow-sm transition-colors"
      style={{
        backgroundColor: theme.slideBg,
        borderColor: theme.cardBorder,
        color: theme.textMain,
        minHeight: '420px',
      }}
    >
      {/* Top Colored Header Strip */}
      <div
        className="flex items-center justify-between gap-4 px-6 py-3"
        style={{backgroundColor: theme.primary, color: theme.primaryText}}
      >
        <div className="flex items-center gap-2 text-xs font-bold opacity-95">
          <span>{slide.metaSubject || 'عرض الدرس التعليمي'}</span>
          {slide.metaGrade && (
            <>
              <span aria-hidden="true">·</span>
              <span>{slide.metaGrade}</span>
            </>
          )}
        </div>
        <div className="tabular-nums-ar text-xs font-bold opacity-95">
          شريحة {slideIndex + 1} من {totalSlides}
        </div>
      </div>

      {/* Slide Content Area */}
      <div className="flex flex-1 flex-col justify-between p-5 sm:p-8">
        {slide.kind === 'cover' && (
          <div className="my-auto flex flex-col justify-center space-y-6 py-4">
            <div
              className="inline-flex w-fit items-center gap-2 rounded-xl px-4 py-1.5 text-sm font-bold"
              style={{backgroundColor: theme.accentSoft, color: theme.textMain}}
            >
              <span>{slide.metaSubject || 'المادة'}</span>
              <span aria-hidden="true">·</span>
              <span>{slide.metaGrade || 'الصف'}</span>
              {slide.metaDuration && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{slide.metaDuration}</span>
                </>
              )}
            </div>

            <EditableField
              value={slide.title}
              onChange={(v) => updateField('title', v)}
              readOnly={readOnly}
              ariaLabel="عنوان الدرس"
              className="font-display text-2xl font-extrabold leading-snug sm:text-4xl"
              style={{color: theme.textMain}}
            />

            <div
              className="rounded-2xl border p-5"
              style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
            >
              <EditableField
                value={slide.subtitle || ''}
                onChange={(v) => updateField('subtitle', v)}
                multiline
                readOnly={readOnly}
                ariaLabel="ملخص الغلاف"
                className="text-base leading-relaxed sm:text-lg"
                style={{color: theme.textMuted}}
              />
            </div>

            {!readOnly && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div
                  className="rounded-xl border p-3"
                  style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
                >
                  <div className="text-xs font-bold" style={{color: theme.textMuted}}>
                    المادة
                  </div>
                  <EditableField
                    value={slide.metaSubject || ''}
                    onChange={(v) => updateField('metaSubject', v)}
                    className="mt-1 text-sm font-bold"
                    style={{color: theme.textMain}}
                  />
                </div>
                <div
                  className="rounded-xl border p-3"
                  style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
                >
                  <div className="text-xs font-bold" style={{color: theme.textMuted}}>
                    الصف
                  </div>
                  <EditableField
                    value={slide.metaGrade || ''}
                    onChange={(v) => updateField('metaGrade', v)}
                    className="mt-1 text-sm font-bold"
                    style={{color: theme.textMain}}
                  />
                </div>
                <div
                  className="rounded-xl border p-3"
                  style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
                >
                  <div className="text-xs font-bold" style={{color: theme.textMuted}}>
                    مدة الحصة
                  </div>
                  <EditableField
                    value={slide.metaDuration || ''}
                    onChange={(v) => updateField('metaDuration', v)}
                    className="mt-1 text-sm font-bold"
                    style={{color: theme.textMain}}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {slide.kind === 'objectives' && (
          <div className="space-y-5">
            <div>
              <div className="flex items-center gap-2.5">
                <Target className="h-6 w-6 shrink-0" style={{color: theme.accent}} />
                <EditableField
                  value={slide.title}
                  onChange={(v) => updateField('title', v)}
                  readOnly={readOnly}
                  className="font-display text-2xl font-bold sm:text-3xl"
                  style={{color: theme.textMain}}
                />
              </div>
              {slide.subtitle !== undefined && (
                <EditableField
                  value={slide.subtitle}
                  onChange={(v) => updateField('subtitle', v)}
                  readOnly={readOnly}
                  className="mt-1 text-sm sm:text-base"
                  style={{color: theme.textMuted}}
                />
              )}
            </div>

            <div className="space-y-3">
              {slide.bullets.map((obj, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3.5 rounded-2xl border p-4"
                  style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
                >
                  <div
                    className="tabular-nums-ar flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-base font-bold"
                    style={{backgroundColor: theme.primary, color: theme.primaryText}}
                  >
                    {i + 1}
                  </div>
                  <div className="flex-1">
                    <EditableField
                      value={obj}
                      onChange={(v) => updateBullet(i, v)}
                      readOnly={readOnly}
                      className="text-base font-semibold sm:text-lg"
                      style={{color: theme.textMain}}
                    />
                  </div>
                  {!readOnly && slide.bullets.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeBullet(i)}
                      aria-label="حذف الهدف"
                      className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
              {!readOnly && (
                <button
                  type="button"
                  onClick={addBullet}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-4 w-4" />
                  إضافة هدف
                </button>
              )}
            </div>
          </div>
        )}

        {slide.kind === 'strategies' && (
          <div className="space-y-5">
            <div>
              <div className="flex items-center gap-2.5">
                <Sparkles className="h-6 w-6 shrink-0" style={{color: theme.accent}} />
                <EditableField
                  value={slide.title}
                  onChange={(v) => updateField('title', v)}
                  readOnly={readOnly}
                  className="font-display text-2xl font-bold sm:text-3xl"
                  style={{color: theme.textMain}}
                />
              </div>
              {slide.subtitle !== undefined && (
                <EditableField
                  value={slide.subtitle}
                  onChange={(v) => updateField('subtitle', v)}
                  readOnly={readOnly}
                  className="mt-1 text-sm sm:text-base"
                  style={{color: theme.textMuted}}
                />
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {(slide.strategies ?? []).map((item, i) => (
                <div
                  key={i}
                  className="flex flex-col justify-between rounded-2xl border p-5"
                  style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
                >
                  <div>
                    <div
                      className="mb-3 inline-flex rounded-lg px-3 py-1 text-xs font-bold"
                      style={{backgroundColor: theme.accentSoft, color: theme.textMain}}
                    >
                      استراتيجية {i + 1}
                    </div>
                    <EditableField
                      value={item.name}
                      onChange={(v) => updateStrategy(i, 'name', v)}
                      readOnly={readOnly}
                      className="font-display text-lg font-bold"
                      style={{color: theme.primary}}
                    />
                    <EditableField
                      value={item.reason}
                      onChange={(v) => updateStrategy(i, 'reason', v)}
                      multiline
                      readOnly={readOnly}
                      className="mt-2 text-sm leading-relaxed"
                      style={{color: theme.textMuted}}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {slide.kind === 'warmup' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Lightbulb className="h-6 w-6 shrink-0" style={{color: theme.accent}} />
                <EditableField
                  value={slide.title}
                  onChange={(v) => updateField('title', v)}
                  readOnly={readOnly}
                  className="font-display text-2xl font-bold sm:text-3xl"
                  style={{color: theme.textMain}}
                />
              </div>
              {slide.subtitle !== undefined && (
                <EditableField
                  value={slide.subtitle}
                  onChange={(v) => updateField('subtitle', v)}
                  readOnly={readOnly}
                  className="text-xs font-semibold sm:text-sm"
                  style={{color: theme.textMuted}}
                />
              )}
            </div>

            {(() => {
              const w = slide.warmup ?? {
                preAssessmentQuestion: '',
                preAssessmentSkillMeasured: '',
                preAssessmentCorrectAnswer: '',
                preAssessmentRemediation: '',
                hookQuestion: slide.body || '',
                hookPresentationMethod: '',
                introduction: '',
              };
              const updateWarmup = (field: keyof typeof w, val: string) => {
                onChangeSlide({
                  ...slide,
                  body: field === 'hookQuestion' ? val : slide.body,
                  warmup: {...w, [field]: val},
                });
              };

              return (
                <div className="space-y-3">
                  {/* 1. أولاً: سؤال التقويم القبلي */}
                  <div
                    className="rounded-2xl border p-4"
                    style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span
                        className="rounded-lg px-2.5 py-1 text-xs font-bold"
                        style={{backgroundColor: theme.primary, color: theme.primaryText}}
                      >
                        1. سؤال التقويم القبلي
                      </span>
                    </div>

                    <EditableField
                      value={w.preAssessmentQuestion}
                      onChange={(v) => updateWarmup('preAssessmentQuestion', v)}
                      multiline
                      readOnly={readOnly}
                      placeholder="اكتب سؤال التقويم القبلي المحدد..."
                      className="font-display text-base font-bold leading-relaxed sm:text-lg"
                      style={{color: theme.textMain}}
                    />

                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <div
                        className="rounded-xl p-2.5 text-xs"
                        style={{backgroundColor: theme.slideBg}}
                      >
                        <div className="font-bold" style={{color: theme.primary}}>
                          المعلومة السابقة المقاسة:
                        </div>
                        <EditableField
                          value={w.preAssessmentSkillMeasured}
                          onChange={(v) => updateWarmup('preAssessmentSkillMeasured', v)}
                          multiline
                          readOnly={readOnly}
                          className="mt-0.5 text-xs leading-relaxed"
                          style={{color: theme.textMuted}}
                        />
                      </div>

                      {(showAnswers || !readOnly) && (
                        <div
                          className="rounded-xl p-2.5 text-xs"
                          style={{backgroundColor: theme.slideBg}}
                        >
                          <div className="font-bold" style={{color: theme.primary}}>
                            الإجابة الصحيحة المتوقعة:
                          </div>
                          <EditableField
                            value={w.preAssessmentCorrectAnswer}
                            onChange={(v) => updateWarmup('preAssessmentCorrectAnswer', v)}
                            multiline
                            readOnly={readOnly}
                            className="mt-0.5 text-xs leading-relaxed"
                            style={{color: theme.textMuted}}
                          />
                        </div>
                      )}

                      <div
                        className="rounded-xl p-2.5 text-xs"
                        style={{backgroundColor: theme.slideBg}}
                      >
                        <div className="font-bold" style={{color: theme.accent}}>
                          عند الخطأ (المعالجة):
                        </div>
                        <EditableField
                          value={w.preAssessmentRemediation}
                          onChange={(v) => updateWarmup('preAssessmentRemediation', v)}
                          multiline
                          readOnly={readOnly}
                          className="mt-0.5 text-xs leading-relaxed"
                          style={{color: theme.textMuted}}
                        />
                      </div>
                    </div>
                  </div>

                  {/* 2. ثانياً: سؤال التهيئة / سؤال الانطلاق */}
                  <div
                    className="rounded-2xl border-2 p-4"
                    style={{backgroundColor: theme.cardBg, borderColor: theme.accent}}
                  >
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <span
                        className="rounded-lg px-2.5 py-1 text-xs font-bold"
                        style={{backgroundColor: theme.accentSoft, color: theme.textMain}}
                      >
                        2. سؤال التهيئة / سؤال الانطلاق
                      </span>
                    </div>

                    <EditableField
                      value={w.hookQuestion}
                      onChange={(v) => updateWarmup('hookQuestion', v)}
                      multiline
                      readOnly={readOnly}
                      placeholder="سؤال الانطلاق المشوق..."
                      className="font-display text-base font-bold leading-relaxed sm:text-lg"
                      style={{color: theme.textMain}}
                    />

                    <div
                      className="mt-2 rounded-xl p-2.5 text-xs"
                      style={{backgroundColor: theme.slideBg}}
                    >
                      <span className="font-bold" style={{color: theme.accent}}>
                        طريقة العرض والمدة:{' '}
                      </span>
                      <EditableField
                        value={w.hookPresentationMethod}
                        onChange={(v) => updateWarmup('hookPresentationMethod', v)}
                        readOnly={readOnly}
                        className="text-xs leading-relaxed"
                        style={{color: theme.textMuted}}
                      />
                    </div>
                  </div>

                  {/* 3. ثالثاً: المقدمة */}
                  <div
                    className="rounded-2xl border p-4"
                    style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
                  >
                    <div className="mb-1.5">
                      <span
                        className="rounded-lg px-2.5 py-1 text-xs font-bold"
                        style={{backgroundColor: theme.slideBg, color: theme.primary}}
                      >
                        3. المقدمة
                      </span>
                    </div>

                    <EditableField
                      value={w.introduction}
                      onChange={(v) => updateWarmup('introduction', v)}
                      multiline
                      readOnly={readOnly}
                      placeholder="المقدمة التي تربط بين ما يعرفه الطلاب وما سيتعلمونه اليوم..."
                      className="text-sm font-medium leading-relaxed sm:text-base"
                      style={{color: theme.textMain}}
                    />
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {slide.kind === 'page' && (
          <div className="grid flex-1 grid-cols-1 items-center gap-6 lg:grid-cols-12">
            {/* Right side in RTL: Title & Key Points */}
            <div className="space-y-4 lg:col-span-6">
              <div>
                <EditableField
                  value={slide.title}
                  onChange={(v) => updateField('title', v)}
                  readOnly={readOnly}
                  className="font-display text-xl font-bold sm:text-2xl"
                  style={{color: theme.primary}}
                />
                {slide.subtitle && (
                  <EditableField
                    value={slide.subtitle}
                    onChange={(v) => updateField('subtitle', v)}
                    readOnly={readOnly}
                    className="mt-1 text-sm font-semibold"
                    style={{color: theme.textMuted}}
                  />
                )}
              </div>

              <div className="space-y-2.5">
                {slide.bullets.map((pt, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2.5 rounded-xl border p-3.5"
                    style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
                  >
                    <span
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{backgroundColor: theme.accent}}
                    />
                    <div className="flex-1">
                      <EditableField
                        value={pt}
                        onChange={(v) => updateBullet(i, v)}
                        multiline
                        readOnly={readOnly}
                        className="text-sm font-medium leading-relaxed sm:text-base"
                        style={{color: theme.textMain}}
                      />
                    </div>
                    {!readOnly && slide.bullets.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeBullet(i)}
                        aria-label="حذف النقطة"
                        className="rounded-lg p-1 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                {!readOnly && (
                  <button
                    type="button"
                    onClick={addBullet}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    إضافة نقطة
                  </button>
                )}
              </div>
            </div>

            {/* Left side in RTL: Large Clear Uploaded Lesson Photo */}
            <div className="lg:col-span-6">
              {slide.imageDataUrl ? (
                <div
                  className="overflow-hidden rounded-2xl border p-2"
                  style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
                >
                  <img
                    src={slide.imageDataUrl}
                    alt={slide.title}
                    className="max-h-[360px] w-full rounded-xl object-contain"
                  />
                </div>
              ) : (
                <div
                  className="flex h-52 items-center justify-center rounded-2xl border border-dashed text-sm"
                  style={{borderColor: theme.cardBorder, color: theme.textMuted}}
                >
                  لا توجد صورة مرفقة لهذه الشريحة
                </div>
              )}
            </div>
          </div>
        )}

        {slide.kind === 'assessment' && (
          <div className="space-y-4">
            <div>
              <EditableField
                value={slide.title}
                onChange={(v) => updateField('title', v)}
                readOnly={readOnly}
                className="font-display text-2xl font-bold sm:text-3xl"
                style={{color: theme.textMain}}
              />
              {slide.subtitle !== undefined && (
                <EditableField
                  value={slide.subtitle}
                  onChange={(v) => updateField('subtitle', v)}
                  readOnly={readOnly}
                  className="mt-1 text-sm sm:text-base"
                  style={{color: theme.textMuted}}
                />
              )}
            </div>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
              {(slide.qaItems ?? []).map((qa, i) => (
                <div
                  key={i}
                  className="flex flex-col justify-between gap-3 rounded-2xl border p-4"
                  style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
                >
                  <div>
                    <div
                      className="tabular-nums-ar mb-2 inline-block rounded-lg px-2.5 py-0.5 text-xs font-bold"
                      style={{backgroundColor: theme.accentSoft, color: theme.textMain}}
                    >
                      السؤال {i + 1}
                    </div>
                    <EditableField
                      value={qa.question}
                      onChange={(v) => updateQA(i, 'question', v)}
                      multiline
                      readOnly={readOnly}
                      className="text-sm font-bold leading-relaxed sm:text-base"
                      style={{color: theme.textMain}}
                    />
                  </div>
                  {(showAnswers || !readOnly) && (
                    <div
                      className="rounded-xl p-2.5 text-xs sm:text-sm"
                      style={{backgroundColor: theme.slideBg}}
                    >
                      <span className="font-bold" style={{color: theme.primary}}>
                        الإجابة:{' '}
                      </span>
                      <EditableField
                        value={qa.answer}
                        onChange={(v) => updateQA(i, 'answer', v)}
                        multiline
                        readOnly={readOnly}
                        className="text-xs sm:text-sm"
                        style={{color: theme.textMuted}}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {(slide.kind === 'summary' || slide.kind === 'custom') && (
          <div className="space-y-4">
            <div>
              <EditableField
                value={slide.title}
                onChange={(v) => updateField('title', v)}
                readOnly={readOnly}
                className="font-display text-2xl font-bold sm:text-3xl"
                style={{color: theme.primary}}
              />
              {slide.subtitle !== undefined && (
                <EditableField
                  value={slide.subtitle}
                  onChange={(v) => updateField('subtitle', v)}
                  multiline
                  readOnly={readOnly}
                  className="mt-1.5 text-sm leading-relaxed sm:text-base"
                  style={{color: theme.textMuted}}
                />
              )}
            </div>

            {slide.body && (
              <div
                className="rounded-2xl border p-4"
                style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
              >
                <EditableField
                  value={slide.body}
                  onChange={(v) => updateField('body', v)}
                  multiline
                  readOnly={readOnly}
                  className="text-sm leading-relaxed sm:text-base"
                  style={{color: theme.textMain}}
                />
              </div>
            )}

            <div className="space-y-2.5">
              {slide.bullets.map((pt, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 rounded-xl border p-3.5"
                  style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
                >
                  <span
                    className="tabular-nums-ar flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold"
                    style={{backgroundColor: theme.accentSoft, color: theme.textMain}}
                  >
                    {i + 1}
                  </span>
                  <div className="flex-1">
                    <EditableField
                      value={pt}
                      onChange={(v) => updateBullet(i, v)}
                      multiline
                      readOnly={readOnly}
                      className="text-sm font-medium leading-relaxed sm:text-base"
                      style={{color: theme.textMain}}
                    />
                  </div>
                  {!readOnly && slide.bullets.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeBullet(i)}
                      aria-label="حذف النقطة"
                      className="rounded-lg p-1 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {!readOnly && (
                <button
                  type="button"
                  onClick={addBullet}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-4 w-4" />
                  إضافة نقطة
                </button>
              )}
            </div>
          </div>
        )}

        {/* Footer Strip */}
        <div
          className="mt-6 flex items-center justify-between border-t pt-3 text-xs"
          style={{borderColor: theme.cardBorder, color: theme.textMuted}}
        >
          <span>{readOnly ? 'وضع العرض للطلاب' : 'اضغط على أي نص داخل الشريحة لتعديله مباشرة'}</span>
          <span className="font-semibold" style={{color: theme.primary}}>
            قالب {theme.name}
          </span>
        </div>
      </div>
    </div>
  );
};

export const SlideDeckEditor: React.FC<SlideDeckEditorProps> = ({
  slides,
  activeSlideIndex,
  templateId,
  onSelectTemplate,
  onSelectSlide,
  onUpdateSlide,
  onAddSlide,
  onDuplicateSlide,
  onDeleteSlide,
  onExportPptx,
  isExporting,
  exportMessage,
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showAnswers, setShowAnswers] = useState(true);

  const safeIndex = Math.min(Math.max(activeSlideIndex, 0), Math.max(slides.length - 1, 0));
  const currentSlide = slides[safeIndex];
  const theme = TEMPLATES[templateId];

  useEffect(() => {
    if (!isFullscreen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
      if (e.key === 'ArrowLeft' && safeIndex < slides.length - 1) {
        onSelectSlide(safeIndex + 1);
      }
      if (e.key === 'ArrowRight' && safeIndex > 0) {
        onSelectSlide(safeIndex - 1);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isFullscreen, safeIndex, slides.length, onSelectSlide]);

  if (slides.length === 0 || !currentSlide) {
    return (
      <section
        aria-labelledby="slides-section-heading"
        className="rounded-2xl border border-slate-200 bg-white p-6 text-center"
      >
        <h2 id="slides-section-heading" className="text-xl font-bold text-slate-900">
          3. معاينة وتعديل العرض التقديمي
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
          ارفع صور الدرس وحلّلها، ثم اضغط على زر <strong className="text-slate-900">&quot;صمّم العرض الآن&quot;</strong> لتوليد جميع الشرائح وتعديلها وتصديرها بصيغة PowerPoint.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="slides-section-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      {/* Header & Template Switcher */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 lg:flex-row lg:items-center">
        <div>
          <h2 id="slides-section-heading" className="text-xl font-bold text-slate-900">
            3. معاينة وتعديل العرض التقديمي
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            اختر القالب المناسب، واضغط على أي نص داخل الشريحة لتعديله قبل التصدير.
          </p>
        </div>

        {/* 3 Templates Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          {(Object.keys(TEMPLATES) as TemplateId[]).map((tplId) => {
            const tpl = TEMPLATES[tplId];
            const active = templateId === tplId;
            return (
              <button
                key={tplId}
                type="button"
                onClick={() => onSelectTemplate(tplId)}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'border-teal-700 bg-teal-50 text-teal-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-1">
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-slate-300"
                    style={{backgroundColor: tpl.slideBg}}
                  />
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{backgroundColor: tpl.primary}}
                  />
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{backgroundColor: tpl.accent}}
                  />
                </span>
                <span>قالب {tpl.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Controls Toolbar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectSlide(Math.max(0, safeIndex - 1))}
            disabled={safeIndex === 0}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
          >
            <ChevronRight className="h-4 w-4" />
            السابق
          </button>

          <span className="tabular-nums-ar px-2 text-sm font-bold text-slate-800">
            {safeIndex + 1} / {slides.length}
          </span>

          <button
            type="button"
            onClick={() => onSelectSlide(Math.min(slides.length - 1, safeIndex + 1))}
            disabled={safeIndex >= slides.length - 1}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
          >
            التالي
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(currentSlide.kind === 'assessment' || currentSlide.kind === 'warmup') && (
            <button
              type="button"
              onClick={() => setShowAnswers((v) => !v)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              {showAnswers ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              {showAnswers ? 'إخفاء الإجابات أثناء العرض' : 'إظهار الإجابات'}
            </button>
          )}

          <button
            type="button"
            onClick={onAddSlide}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <FilePlus2 className="h-4 w-4 text-teal-700" />
            إضافة شريحة
          </button>

          <button
            type="button"
            onClick={onDuplicateSlide}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <Copy className="h-4 w-4 text-slate-600" />
            تكرار شريحة
          </button>

          <button
            type="button"
            onClick={onDeleteSlide}
            disabled={slides.length <= 1}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
          >
            <Trash2 className="h-4 w-4" />
            حذف شريحة
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen(true)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <Maximize2 className="h-4 w-4" />
            عرض للطلاب
          </button>

          <button
            type="button"
            onClick={() => void onExportPptx()}
            disabled={isExporting}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap"
          >
            {isExporting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                جاري التصدير...
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                تصدير PowerPoint PPTX
              </>
            )}
          </button>
        </div>
      </div>

      {exportMessage && (
        <div
          role={exportMessage.type === 'error' ? 'alert' : 'status'}
          className={`mt-3 rounded-xl border p-3 text-sm font-semibold ${
            exportMessage.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-teal-200 bg-teal-50 text-teal-900'
          }`}
        >
          {exportMessage.text}
        </div>
      )}

      {/* Active Editable Slide Stage */}
      <div className="mt-5">
        <SlideCanvas
          key={currentSlide.id}
          slide={currentSlide}
          slideIndex={safeIndex}
          totalSlides={slides.length}
          theme={theme}
          showAnswers={true}
          onChangeSlide={(updated) => onUpdateSlide(safeIndex, updated)}
        />
      </div>

      {/* Clickable Slide Thumbnails Strip */}
      <div className="mt-5">
        <p className="mb-2 text-xs font-bold text-slate-600">جميع الشرائح ({slides.length}):</p>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {slides.map((s, idx) => {
            const isSelected = idx === safeIndex;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectSlide(idx)}
                className={`flex w-44 shrink-0 flex-col justify-between rounded-xl border p-3 text-right transition-colors ${
                  isSelected
                    ? 'border-2 border-teal-700 bg-teal-50/60'
                    : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-500">
                  <span className="tabular-nums-ar">شريحة {idx + 1}</span>
                  {s.imageDataUrl && <span className="text-teal-700">صورة</span>}
                </div>
                <div className="mt-1.5 line-clamp-2 text-xs font-bold text-slate-900">
                  {s.title || 'بدون عنوان'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Fullscreen Classroom Presenter Modal */}
      {isFullscreen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-between bg-slate-100 p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="عرض الشرائح للطلاب"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectSlide(Math.max(0, safeIndex - 1))}
                disabled={safeIndex === 0}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-800 disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
                السابق
              </button>
              <button
                type="button"
                onClick={() => onSelectSlide(Math.min(slides.length - 1, safeIndex + 1))}
                disabled={safeIndex >= slides.length - 1}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-800 disabled:opacity-40"
              >
                التالي
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="tabular-nums-ar px-2 text-sm font-bold text-slate-700">
                {safeIndex + 1} / {slides.length}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {(currentSlide.kind === 'assessment' || currentSlide.kind === 'warmup') && (
                <button
                  type="button"
                  onClick={() => setShowAnswers((v) => !v)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-bold text-slate-700"
                >
                  {showAnswers ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  {showAnswers ? 'إخفاء الإجابات' : 'إظهار الإجابات'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white"
              >
                <Minimize2 className="h-4 w-4" />
                إنهاء العرض
              </button>
            </div>
          </div>

          <div className="mx-auto my-auto w-full max-w-5xl overflow-y-auto py-4">
            <SlideCanvas
              slide={currentSlide}
              slideIndex={safeIndex}
              totalSlides={slides.length}
              theme={theme}
              readOnly
              showAnswers={showAnswers}
              onChangeSlide={() => {}}
            />
          </div>
        </div>
      )}
    </section>
  );
};
