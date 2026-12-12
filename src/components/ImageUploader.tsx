import React, {useRef, useState} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  ImagePlus,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type {UploadedImage} from '../types/lesson';
import {AI_STUDIO_KEY_URL, MISSING_KEY_MESSAGE} from '../utils/geminiClient';
import {processImageFiles} from '../utils/imageProcessor';

interface ImageUploaderProps {
  images: UploadedImage[];
  onImagesChange: (nextImages: UploadedImage[]) => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
  analyzeError: string | null;
  hasAnalyzed: boolean;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  images,
  onImagesChange,
  onAnalyze,
  isAnalyzing,
  analyzeError,
  hasAnalyzed,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessingFiles, setIsProcessingFiles] = useState(false);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);

  const handleFilesSelected = async (fileList: FileList | File[] | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadErrors([]);
    setIsProcessingFiles(true);
    try {
      const {images: processed, errors} = await processImageFiles(fileList);
      if (errors.length > 0) {
        setUploadErrors(errors);
      }
      if (processed.length > 0) {
        onImagesChange([...images, ...processed]);
      }
    } catch (err) {
      setUploadErrors([
        err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء قراءة الصور.',
      ]);
    } finally {
      setIsProcessingFiles(false);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    void handleFilesSelected(e.target.files);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void handleFilesSelected(e.dataTransfer.files);
    } else {
      setUploadErrors(['لم يتم العثور على ملفات صور صالحة أثناء السحب والإفلات.']);
    }
  };

  const handleMove = (index: number, direction: 'forward' | 'backward') => {
    const targetIndex = direction === 'forward' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= images.length) return;
    const copy = [...images];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, moved);
    onImagesChange(copy);
  };

  const handleRemove = (id: string) => {
    onImagesChange(images.filter((img) => img.id !== id));
  };

  return (
    <section
      aria-labelledby="upload-section-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 id="upload-section-heading" className="text-xl font-bold text-slate-900">
            1. صور صفحات الدرس
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            ارفع صور الكتاب أو صفحات الدرس مباشرة من جهازك، ويمكنك ترتيبها قبل التحليل.
          </p>
        </div>
        <span className="tabular-nums-ar text-sm font-semibold text-teal-800">
          تم رفع {images.length} صورة
        </span>
      </div>

      {/* Dropzone & Primary File Picker */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(false);
        }}
        onDrop={handleDrop}
        className={`mt-5 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors sm:p-8 ${
          isDragging
            ? 'border-teal-600 bg-teal-50/70'
            : 'border-slate-300 bg-slate-50/70 hover:border-teal-500'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFileInputChange}
          className="sr-only"
          id="lesson-images-input"
        />

        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
          {isProcessingFiles ? (
            <Loader2 className="h-7 w-7 animate-spin" />
          ) : (
            <Upload className="h-7 w-7" />
          )}
        </div>

        <p className="mt-4 text-base font-semibold text-slate-900">
          اسحب صور صفحات الدرس وأفلتها هنا
        </p>
        <p className="mt-1 text-sm text-slate-500">
          يدعم اختيار أكثر من صورة دفعة واحدة (JPG، PNG، WEBP، صور الآيفون)
        </p>

        <button
          type="button"
          disabled={isProcessingFiles}
          onClick={() => fileInputRef.current?.click()}
          className="mt-5 inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl bg-teal-700 px-7 py-3 text-base font-bold text-white shadow-sm transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60 whitespace-nowrap"
        >
          <ImagePlus className="h-5 w-5" />
          {isProcessingFiles ? 'جاري تجهيز الصور...' : 'اختر صور من جهازك'}
        </button>
      </div>

      {/* Upload Errors */}
      {uploadErrors.length > 0 && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
          <div className="space-y-1">
            <p className="font-bold">تعذر رفع بعض الملفات:</p>
            <ul className="list-disc space-y-0.5 pr-4">
              {uploadErrors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Uploaded Thumbnails Grid */}
      {images.length > 0 && (
        <div className="mt-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {images.map((img, index) => (
              <div
                key={img.id}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-white">
                  <img
                    src={img.dataUrl}
                    alt={`صفحة الدرس رقم ${index + 1}`}
                    className="h-full w-full object-contain"
                  />
                </div>

                <div className="flex flex-col gap-2.5 border-t border-slate-200 bg-white p-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="tabular-nums-ar font-bold text-slate-900">
                      صفحة رقم {index + 1}
                    </span>
                    <span className="truncate text-slate-500" title={img.name}>
                      {img.name}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleMove(index, 'forward')}
                        disabled={index === 0}
                        title="تقديم الصورة"
                        aria-label={`تقديم الصفحة ${index + 1}`}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                        تقديم
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMove(index, 'backward')}
                        disabled={index === images.length - 1}
                        title="تأخير الصورة"
                        aria-label={`تأخير الصفحة ${index + 1}`}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                      >
                        تأخير
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemove(img.id)}
                      title="حذف الصورة"
                      aria-label={`حذف الصفحة ${index + 1}`}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      حذف
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Analyze Button */}
          <div className="mt-6 flex flex-col items-stretch justify-between gap-4 border-t border-slate-200 pt-5 sm:flex-row sm:items-center">
            <p className="text-sm text-slate-600">
              {hasAnalyzed
                ? 'تم تحليل الصور وتعبئة بيانات الدرس بالأسفل. يمكنك إعادة التحليل في أي وقت إذا أضفت صوراً جديدة.'
                : 'اضغط على الزر ليقرأ الذكاء الاصطناعي كل الصور ويستخرج الأهداف والاستراتيجيات والأسئلة.'}
            </p>
            <button
              type="button"
              onClick={onAnalyze}
              disabled={isAnalyzing}
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2.5 rounded-xl bg-orange-600 px-6 py-3 text-base font-bold text-white shadow-sm transition-colors hover:bg-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:opacity-60 whitespace-nowrap"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  جاري قراءة الصور وتحليل الدرس...
                </>
              ) : (
                <>
                  <Sparkles className="h-5 w-5" />
                  {hasAnalyzed ? 'إعادة تحليل الدرس بالذكاء الاصطناعي' : 'حلّل الدرس بالذكاء الاصطناعي'}
                </>
              )}
            </button>
          </div>

          {analyzeError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-slate-900"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div>
                <p className="font-bold">
                  {analyzeError === MISSING_KEY_MESSAGE ? 'مطلوب مفتاح Gemini API:' : 'لم يكتمل تحليل الدرس:'}
                </p>
                <p className="mt-0.5">{analyzeError}</p>
                {analyzeError === MISSING_KEY_MESSAGE && (
                  <a
                    href={AI_STUDIO_KEY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-teal-800 underline underline-offset-4 hover:text-teal-900"
                  >
                    طريقة استخراج المفتاح مجاناً من Google AI Studio
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
