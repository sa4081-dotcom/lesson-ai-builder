import React, {useEffect, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FilePlus2,
  HelpCircle,
  Link2,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  Sparkles,
  Target,
  Trash2,
  Video,
} from 'lucide-react';
import {
  TEMPLATES,
  type SlideData,
  type TemplateId,
  type TemplateTheme,
} from '../types/lesson';
import {getYouTubeEmbedUrl} from '../utils/mediaUtils';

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
  onMoveSlide: (direction: 'forward' | 'backward') => void;
  onExportPptx: () => Promise<void>;
  isExporting: boolean;
  exportMessage: {type: 'success' | 'error'; text: string} | null;
}

interface EditableFieldProps {
  value: string;
  onChange: (val: string) => void;
  multiline?: boolean;
  readOnly?: boolean;
  centered?: boolean;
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
  centered = false,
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
          className={`w-full rounded-xl border-2 border-teal-600 bg-white px-3 py-2 text-slate-900 shadow-sm focus:outline-none ${
            centered ? 'text-center' : 'text-right'
          } ${className}`}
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
        className={`w-full rounded-xl border-2 border-teal-600 bg-white px-3 py-1.5 text-slate-900 shadow-sm focus:outline-none ${
          centered ? 'text-center' : 'text-right'
        } ${className}`}
        style={{...style, color: '#0F172A'}}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      title="اضغط لتعديل النص"
      className={`group/edit w-full cursor-text rounded-xl border border-transparent px-2 py-1 transition-colors hover:border-dashed hover:border-slate-400/70 hover:bg-black/[0.03] ${
        centered ? 'text-center' : 'text-right'
      } ${className}`}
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
  onChangeSlide: (updated: SlideData) => void;
  onRevealAnswer?: () => void;
}

const SlideCanvas: React.FC<SlideCanvasProps> = ({
  slide,
  slideIndex,
  totalSlides,
  theme,
  readOnly = false,
  onChangeSlide,
  onRevealAnswer,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    setIsVideoPlaying(false);
    setCopiedUrl(false);
  }, [slide.id]);

  const updateField = <K extends keyof SlideData>(key: K, val: SlideData[K]) => {
    onChangeSlide({...slide, [key]: val});
  };

  const updateBullet = (idx: number, val: string) => {
    const next = [...slide.bullets];
    next[idx] = val;
    onChangeSlide({...slide, bullets: next});
  };

  const addBullet = () => {
    onChangeSlide({...slide, bullets: [...slide.bullets, 'نقطة جديدة']});
  };

  const removeBullet = (idx: number) => {
    onChangeSlide({...slide, bullets: slide.bullets.filter((_, i) => i !== idx)});
  };

  const handleTogglePlayVideo = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      void vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  };

  const handleFullscreenVideo = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.requestFullscreen) {
      void vid.requestFullscreen().catch(() => {});
    }
  };

  const handleCopyExternalUrl = (url: string) => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(url).then(() => {
        setCopiedUrl(true);
        window.setTimeout(() => setCopiedUrl(false), 2000);
      });
    }
  };

  const canRevealNext =
    slide.kind === 'question' &&
    slideIndex < totalSlides - 1 &&
    typeof onRevealAnswer === 'function';

  return (
    <div
      dir="rtl"
      className="relative flex w-full flex-col overflow-hidden rounded-2xl border shadow-sm transition-colors"
      style={{
        backgroundColor: theme.slideBg,
        borderColor: theme.cardBorder,
        color: theme.textMain,
        minHeight: '460px',
      }}
    >
      {/* Top Colored Header Strip */}
      <div
        className="flex items-center justify-between gap-4 px-6 py-3"
        style={{backgroundColor: theme.primary, color: theme.primaryText}}
      >
        <div className="flex items-center gap-2 text-sm font-bold opacity-95">
          <span>{slide.metaSubject || 'عرض الدرس'}</span>
          {slide.metaGrade && (
            <>
              <span aria-hidden="true">·</span>
              <span>{slide.metaGrade}</span>
            </>
          )}
        </div>
        <div className="tabular-nums-ar text-sm font-bold opacity-95">
          شريحة {slideIndex + 1} من {totalSlides}
        </div>
      </div>

      {/* Animated Slide Content Area */}
      <AnimatePresence mode="wait">
        <motion.div
          key={slide.id}
          initial={
            slide.kind === 'answer'
              ? {opacity: 0, y: 48, scale: 0.9}
              : {opacity: 0, y: 12, scale: 0.985}
          }
          animate={{opacity: 1, y: 0, scale: 1}}
          exit={{opacity: 0, y: -12, scale: 0.985}}
          transition={
            slide.kind === 'answer'
              ? {type: 'spring', stiffness: 260, damping: 22}
              : {duration: 0.24, ease: 'easeOut'}
          }
          className="flex flex-1 flex-col justify-between p-6 sm:p-10"
        >
          {/* 1. COVER SLIDE: Lesson title ONLY in huge bold font */}
          {slide.kind === 'cover' && (
            <div className="my-auto flex flex-col items-center justify-center space-y-6 py-8 text-center">
              <div
                className="inline-flex items-center gap-2.5 rounded-2xl px-5 py-2 text-base font-bold"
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
                centered
                ariaLabel="اسم الدرس"
                className="font-display text-4xl font-extrabold leading-tight sm:text-6xl"
                style={{color: theme.textMain}}
              />

              <div className="space-y-0.5 pt-3 text-center">
                <p className="text-sm font-bold sm:text-base" style={{color: theme.textMuted}}>
                  تطوير الأستاذ سليمان المحمودي
                </p>
                <p dir="ltr" className="text-xs font-semibold sm:text-sm" style={{color: theme.textMuted}}>
                  Developed by Teacher Suleiman Al-Mahmoudi
                </p>
                <p dir="ltr" className="text-xs font-semibold sm:text-sm">
                  <a
                    href="mailto:sa4081@gmail.com"
                    className="underline underline-offset-4 hover:opacity-80"
                    style={{color: theme.primary}}
                  >
                    sa4081@gmail.com
                  </a>
                </p>
              </div>
            </div>
          )}

          {/* 2. OBJECTIVES SLIDE: 3 objectives in large bold cards */}
          {slide.kind === 'objectives' && (
            <div className="my-auto space-y-6">
              <div className="flex items-center gap-3">
                <Target className="h-8 w-8 shrink-0" style={{color: theme.accent}} />
                <EditableField
                  value={slide.title}
                  onChange={(v) => updateField('title', v)}
                  readOnly={readOnly}
                  className="font-display text-3xl font-extrabold sm:text-4xl"
                  style={{color: theme.primary}}
                />
              </div>

              <div className="space-y-4">
                {slide.bullets.slice(0, 3).map((obj, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-4 rounded-2xl border-2 p-5 shadow-xs"
                    style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
                  >
                    <div
                      className="tabular-nums-ar flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xl font-extrabold"
                      style={{backgroundColor: theme.primary, color: theme.primaryText}}
                    >
                      {i + 1}
                    </div>
                    <div className="flex-1">
                      <EditableField
                        value={obj}
                        onChange={(v) => updateBullet(i, v)}
                        readOnly={readOnly}
                        className="text-xl font-extrabold leading-snug sm:text-2xl"
                        style={{color: theme.textMain}}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3, 5, 8a, 9a. QUESTION SLIDE: Question ONLY in huge bold centered typography + "أظهر الإجابة" button */}
          {slide.kind === 'question' && (
            <div className="my-auto flex flex-1 flex-col items-center justify-between gap-6 py-4 text-center">
              <div className="flex flex-wrap items-center justify-center gap-3">
                <span
                  className="inline-flex items-center gap-2 rounded-2xl px-5 py-2 text-base font-extrabold"
                  style={{backgroundColor: theme.accentSoft, color: theme.textMain}}
                >
                  <HelpCircle className="h-5 w-5" style={{color: theme.accent}} />
                  {slide.questionBadge || 'سؤال'}
                </span>

                {slide.strategyTag && (
                  <span
                    className="inline-flex items-center gap-1.5 rounded-2xl px-5 py-2 text-base font-extrabold"
                    style={{backgroundColor: theme.primary, color: theme.primaryText}}
                  >
                    <Sparkles className="h-4 w-4" />
                    {slide.strategyTag}
                  </span>
                )}
              </div>

              <div
                className="flex w-full flex-1 items-center justify-center rounded-3xl border-2 px-6 py-10 shadow-xs sm:px-10"
                style={{backgroundColor: theme.cardBg, borderColor: theme.accent}}
              >
                <EditableField
                  value={slide.title}
                  onChange={(v) => updateField('title', v)}
                  multiline
                  readOnly={readOnly}
                  centered
                  ariaLabel="نص السؤال"
                  className="font-display text-3xl font-extrabold leading-snug sm:text-5xl"
                  style={{color: theme.textMain}}
                />
              </div>

              {canRevealNext && (
                <button
                  type="button"
                  onClick={onRevealAnswer}
                  className="inline-flex min-h-[54px] items-center justify-center gap-2.5 rounded-2xl px-8 py-3.5 text-lg font-extrabold shadow-md transition-transform hover:scale-[1.03] active:scale-[0.98]"
                  style={{backgroundColor: theme.accent, color: '#FFFFFF'}}
                >
                  <Eye className="h-6 w-6" />
                  أظهر الإجابة
                </button>
              )}
            </div>
          )}

          {/* 4, 6, 8b, 9b. ANSWER SLIDE: Answer ONLY with large green checkmark & zoom/upward entrance */}
          {slide.kind === 'answer' && (
            <div className="my-auto flex flex-1 flex-col items-center justify-center gap-6 py-4 text-center">
              <div className="flex flex-wrap items-center justify-center gap-3">
                <span
                  className="inline-flex items-center gap-2 rounded-2xl px-5 py-2 text-base font-extrabold"
                  style={{backgroundColor: '#DCFCE7', color: '#14532D'}}
                >
                  {slide.questionBadge || 'الإجابة الصحيحة'}
                </span>

                {slide.strategyTag && (
                  <span
                    className="inline-flex items-center gap-1.5 rounded-2xl px-5 py-2 text-base font-extrabold"
                    style={{backgroundColor: theme.accentSoft, color: theme.textMain}}
                  >
                    {slide.strategyTag}
                  </span>
                )}
              </div>

              <motion.div
                initial={{scale: 0.6, opacity: 0}}
                animate={{scale: 1, opacity: 1}}
                transition={{type: 'spring', stiffness: 320, damping: 18, delay: 0.08}}
                className="flex flex-col items-center gap-5 w-full rounded-3xl border-2 px-6 py-10 shadow-sm sm:px-10"
                style={{backgroundColor: theme.cardBg, borderColor: '#16A34A'}}
              >
                <div
                  className="flex h-20 w-20 items-center justify-center rounded-full"
                  style={{backgroundColor: '#DCFCE7'}}
                >
                  <CheckCircle2 className="h-12 w-12 text-emerald-600" />
                </div>

                <EditableField
                  value={slide.title}
                  onChange={(v) => updateField('title', v)}
                  multiline
                  readOnly={readOnly}
                  centered
                  ariaLabel="نص الإجابة"
                  className="font-display text-3xl font-extrabold leading-snug sm:text-5xl"
                  style={{color: theme.textMain}}
                />
              </motion.div>
            </div>
          )}

          {/* 7. PAGE CONTENT SLIDE: Large uploaded photo + large short bullets */}
          {slide.kind === 'page' && (
            <div className="grid flex-1 grid-cols-1 items-center gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-6">
                <EditableField
                  value={slide.title}
                  onChange={(v) => updateField('title', v)}
                  readOnly={readOnly}
                  className="font-display text-2xl font-extrabold sm:text-3xl"
                  style={{color: theme.primary}}
                />

                <div className="space-y-3">
                  {slide.bullets.map((pt, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-3 rounded-2xl border-2 p-4"
                      style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
                    >
                      <span
                        className="mt-2 h-3 w-3 shrink-0 rounded-full"
                        style={{backgroundColor: theme.accent}}
                      />
                      <div className="flex-1">
                        <EditableField
                          value={pt}
                          onChange={(v) => updateBullet(i, v)}
                          multiline
                          readOnly={readOnly}
                          className="text-lg font-bold leading-snug sm:text-xl"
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
                          <Trash2 className="h-4 w-4" />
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

              <div className="lg:col-span-6">
                {slide.imageDataUrl ? (
                  <div
                    className="overflow-hidden rounded-2xl border-2 p-2"
                    style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
                  >
                    <img
                      src={slide.imageDataUrl}
                      alt={slide.title}
                      className="max-h-[420px] w-full rounded-xl object-contain"
                    />
                  </div>
                ) : (
                  <div
                    className="flex h-60 items-center justify-center rounded-2xl border border-dashed text-base font-bold"
                    style={{borderColor: theme.cardBorder, color: theme.textMuted}}
                  >
                    لا توجد صورة مرفقة
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 8b. EXTERNAL LINK / YOUTUBE SLIDE */}
          {slide.kind === 'external_link' && (
            <div className="my-auto flex flex-1 flex-col items-center justify-center gap-5 py-2 text-center">
              <span
                className="inline-flex items-center gap-2 rounded-2xl px-4 py-1.5 text-sm font-extrabold"
                style={{backgroundColor: theme.accentSoft, color: theme.textMain}}
              >
                <Link2 className="h-4 w-4" style={{color: theme.accent}} />
                {slide.youtubeId ? 'فيديو يوتيوب' : 'رابط تعليمي خارجي'}
              </span>

              <EditableField
                value={slide.title}
                onChange={(v) => updateField('title', v)}
                readOnly={readOnly}
                centered
                ariaLabel="عنوان الرابط"
                className="font-display text-3xl font-extrabold leading-snug sm:text-4xl"
                style={{color: theme.textMain}}
              />

              {slide.youtubeId ? (
                <div
                  className="w-full max-w-2xl overflow-hidden rounded-2xl border-2 shadow-sm"
                  style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
                >
                  <div className="aspect-video w-full">
                    <iframe
                      src={getYouTubeEmbedUrl(slide.youtubeId)}
                      title={slide.title}
                      className="h-full w-full"
                      allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  </div>
                </div>
              ) : (
                slide.externalUrl && (
                  <a
                    href={slide.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[58px] items-center justify-center gap-3 rounded-2xl px-8 py-4 text-xl font-extrabold shadow-md transition-transform hover:scale-[1.03] active:scale-[0.98]"
                    style={{backgroundColor: theme.primary, color: theme.primaryText}}
                  >
                    <ExternalLink className="h-6 w-6" />
                    اضغط هنا لفتح الرابط
                  </a>
                )
              )}

              {slide.externalUrl && (
                <div
                  className="flex max-w-2xl flex-wrap items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm"
                  style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
                >
                  <a
                    href={slide.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    dir="ltr"
                    className="break-all font-mono font-semibold underline underline-offset-4"
                    style={{color: theme.primary}}
                  >
                    {slide.externalUrl}
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopyExternalUrl(slide.externalUrl || '')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        تم النسخ
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        نسخ
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 8c. LOCAL MP4 VIDEO SLIDE (Never auto-plays) */}
          {slide.kind === 'local_video' && (
            <div className="my-auto flex flex-1 flex-col items-center justify-center gap-4 py-2 text-center">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span
                  className="inline-flex items-center gap-2 rounded-2xl px-4 py-1.5 text-sm font-extrabold"
                  style={{backgroundColor: theme.accentSoft, color: theme.textMain}}
                >
                  <Video className="h-4 w-4" style={{color: theme.accent}} />
                  مقطع فيديو من الجهاز
                </span>
                {slide.videoDuration && (
                  <span
                    className="tabular-nums-ar rounded-2xl px-3.5 py-1.5 text-sm font-bold"
                    style={{backgroundColor: theme.cardBg, color: theme.textMuted}}
                  >
                    {slide.videoDuration}
                  </span>
                )}
              </div>

              <EditableField
                value={slide.title}
                onChange={(v) => updateField('title', v)}
                readOnly={readOnly}
                centered
                ariaLabel="عنوان الفيديو"
                className="font-display text-3xl font-extrabold leading-snug sm:text-4xl"
                style={{color: theme.textMain}}
              />

              {slide.videoUrl ? (
                <div
                  className="w-full max-w-2xl overflow-hidden rounded-2xl border-2 p-2 shadow-sm"
                  style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
                >
                  <video
                    ref={videoRef}
                    src={slide.videoUrl}
                    poster={slide.videoThumbnailUrl}
                    controls
                    playsInline
                    preload="metadata"
                    onPlay={() => setIsVideoPlaying(true)}
                    onPause={() => setIsVideoPlaying(false)}
                    onEnded={() => setIsVideoPlaying(false)}
                    className="aspect-video max-h-[360px] w-full rounded-xl bg-slate-100"
                  />
                  <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleTogglePlayVideo}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2 text-sm font-bold transition-colors"
                      style={{backgroundColor: theme.primary, color: theme.primaryText}}
                    >
                      {isVideoPlaying ? (
                        <>
                          <Pause className="h-4 w-4" />
                          إيقاف مؤقت
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4" />
                          تشغيل الفيديو
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleFullscreenVideo}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold"
                      style={{
                        backgroundColor: theme.cardBg,
                        borderColor: theme.cardBorder,
                        color: theme.textMain,
                      }}
                    >
                      <Maximize2 className="h-4 w-4" />
                      تكبير الشاشة
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className="flex h-52 w-full max-w-xl flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6"
                  style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
                >
                  {slide.videoThumbnailUrl && (
                    <img
                      src={slide.videoThumbnailUrl}
                      alt={slide.title}
                      className="max-h-28 rounded-lg object-contain"
                    />
                  )}
                  <p className="text-sm font-bold" style={{color: theme.textMuted}}>
                    أعد رفع مقطع الفيديو من قسم &quot;مقاطع فيديو من جهازي&quot; لتشغيله هنا
                  </p>
                </div>
              )}
            </div>
          )}

          {/* 10. SUMMARY SLIDE (4 big bold points) & CUSTOM SLIDE */}
          {(slide.kind === 'summary' || slide.kind === 'custom') && (
            <div className="my-auto space-y-5">
              <EditableField
                value={slide.title}
                onChange={(v) => updateField('title', v)}
                readOnly={readOnly}
                className="font-display text-3xl font-extrabold sm:text-4xl"
                style={{color: theme.primary}}
              />

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {slide.bullets.slice(0, slide.kind === 'summary' ? 4 : 6).map((pt, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3.5 rounded-2xl border-2 p-5"
                    style={{backgroundColor: theme.cardBg, borderColor: theme.cardBorder}}
                  >
                    <span
                      className="tabular-nums-ar flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-extrabold"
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
                        className="text-lg font-extrabold leading-snug sm:text-xl"
                        style={{color: theme.textMain}}
                      />
                    </div>
                    {!readOnly && slide.bullets.length > 1 && slide.kind === 'custom' && (
                      <button
                        type="button"
                        onClick={() => removeBullet(i)}
                        aria-label="حذف النقطة"
                        className="rounded-lg p-1 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {!readOnly && slide.kind === 'custom' && (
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
          )}

          {(slide.kind === 'summary' || slideIndex === totalSlides - 1) && slide.kind !== 'cover' && (
            <div className="mt-5 space-y-0.5 text-center">
              <p className="text-xs font-bold sm:text-sm" style={{color: theme.textMuted}}>
                تطوير الأستاذ سليمان المحمودي
              </p>
              <p dir="ltr" className="text-[11px] font-semibold sm:text-xs" style={{color: theme.textMuted}}>
                Developed by Teacher Suleiman Al-Mahmoudi
              </p>
              <p dir="ltr" className="text-[11px] font-semibold sm:text-xs">
                <a
                  href="mailto:sa4081@gmail.com"
                  className="underline underline-offset-4 hover:opacity-80"
                  style={{color: theme.primary}}
                >
                  sa4081@gmail.com
                </a>
              </p>
            </div>
          )}

          {/* Footer Strip */}
          <div
            className="mt-6 flex items-center justify-between border-t pt-3 text-xs font-semibold"
            style={{borderColor: theme.cardBorder, color: theme.textMuted}}
          >
            <span>{readOnly ? 'وضع العرض التفاعلي للطلاب' : 'اضغط على أي نص لتعديله مباشرة'}</span>
            <span style={{color: theme.primary}}>قالب {theme.name}</span>
          </div>
        </motion.div>
      </AnimatePresence>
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
  onMoveSlide,
  onExportPptx,
  isExporting,
  exportMessage,
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);

  const safeIndex = Math.min(Math.max(activeSlideIndex, 0), Math.max(slides.length - 1, 0));
  const currentSlide = slides[safeIndex];
  const theme = TEMPLATES[templateId];

  useEffect(() => {
    if (!isFullscreen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
      if ((e.key === 'ArrowLeft' || e.key === ' ') && safeIndex < slides.length - 1) {
        e.preventDefault();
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
            onClick={() => onMoveSlide('forward')}
            disabled={safeIndex === 0}
            title="تقديم الشريحة في الترتيب"
            className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
          >
            <ArrowRight className="h-4 w-4 text-slate-600" />
            تقديم
          </button>

          <button
            type="button"
            onClick={() => onMoveSlide('backward')}
            disabled={safeIndex >= slides.length - 1}
            title="تأخير الشريحة في الترتيب"
            className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
          >
            تأخير
            <ArrowLeft className="h-4 w-4 text-slate-600" />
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
          slide={currentSlide}
          slideIndex={safeIndex}
          totalSlides={slides.length}
          theme={theme}
          onChangeSlide={(updated) => onUpdateSlide(safeIndex, updated)}
          onRevealAnswer={() => onSelectSlide(Math.min(slides.length - 1, safeIndex + 1))}
        />
      </div>

      {/* Clickable Slide Thumbnails Strip */}
      <div className="mt-5">
        <p className="mb-2 text-xs font-bold text-slate-600">جميع الشرائح ({slides.length}):</p>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {slides.map((s, idx) => {
            const isSelected = idx === safeIndex;
            const kindTag =
              s.kind === 'question'
                ? s.questionBadge || 'سؤال'
                : s.kind === 'answer'
                  ? s.questionBadge || 'إجابة'
                  : s.kind === 'external_link'
                    ? s.youtubeId
                      ? 'يوتيوب'
                      : 'رابط'
                    : s.kind === 'local_video'
                      ? 'فيديو'
                      : s.imageDataUrl
                        ? 'صورة'
                        : '';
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
                  {kindTag && (
                    <span className={s.kind === 'answer' ? 'text-emerald-700' : 'text-teal-700'}>
                      {kindTag}
                    </span>
                  )}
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

            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white"
            >
              <Minimize2 className="h-4 w-4" />
              إنهاء العرض
            </button>
          </div>

          <div className="mx-auto my-auto w-full max-w-5xl overflow-y-auto py-4">
            <SlideCanvas
              slide={currentSlide}
              slideIndex={safeIndex}
              totalSlides={slides.length}
              theme={theme}
              readOnly
              onChangeSlide={() => {}}
              onRevealAnswer={() => onSelectSlide(Math.min(slides.length - 1, safeIndex + 1))}
            />
          </div>
        </div>
      )}
    </section>
  );
};
