import React, {useEffect, useState} from 'react';
import {Check, ExternalLink, Eye, EyeOff, KeyRound, Trash2} from 'lucide-react';
import {AI_STUDIO_KEY_URL, MISSING_KEY_MESSAGE} from '../utils/geminiClient';

interface GeminiKeyBarProps {
  savedKey: string;
  onSaveKey: (key: string) => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

export const GeminiKeyBar: React.FC<GeminiKeyBarProps> = ({
  savedKey,
  onSaveKey,
  inputRef,
}) => {
  const [draftKey, setDraftKey] = useState(savedKey);
  const [showKey, setShowKey] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    setDraftKey(savedKey);
  }, [savedKey]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftKey.trim();
    onSaveKey(cleaned);
    if (cleaned) {
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 2500);
    }
  };

  const handleClear = () => {
    setDraftKey('');
    onSaveKey('');
    setJustSaved(false);
  };

  const hasSavedKey = savedKey.trim().length > 0;

  return (
    <section
      aria-label="إعداد مفتاح Gemini API"
      className={`rounded-2xl border p-4 transition-colors sm:px-5 sm:py-4 ${
        hasSavedKey
          ? 'border-teal-200 bg-white'
          : 'border-amber-300 bg-amber-50/70'
      }`}
    >
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              hasSavedKey ? 'bg-teal-50 text-teal-700' : 'bg-amber-100 text-amber-800'
            }`}
          >
            <KeyRound className="h-4 w-4" />
          </div>
          <div>
            <label
              htmlFor="gemini-api-key-input"
              className="block text-sm font-extrabold text-slate-900"
            >
              مفتاح Gemini API
            </label>
            <p className="text-xs font-semibold text-slate-600">
              {hasSavedKey
                ? 'المفتاح محفوظ على جهازك فقط ويعمل التحليل من المتصفح مباشرة.'
                : MISSING_KEY_MESSAGE}
            </p>
          </div>
        </div>

        <div className="flex flex-1 flex-wrap items-center gap-2 lg:max-w-xl lg:justify-end">
          <div className="relative min-w-[200px] flex-1">
            <input
              ref={inputRef}
              id="gemini-api-key-input"
              type={showKey ? 'text' : 'password'}
              dir="ltr"
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
              placeholder="AIzaSy..."
              autoComplete="off"
              spellCheck={false}
              className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-left text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none sm:text-sm"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              aria-label={showKey ? 'إخفاء المفتاح' : 'إظهار المفتاح'}
              className="absolute inset-y-0 left-2 flex items-center text-slate-500 hover:text-slate-800"
            >
              {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          <button
            type="submit"
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-teal-800 whitespace-nowrap sm:text-sm"
          >
            {justSaved ? (
              <>
                <Check className="h-4 w-4" />
                تم الحفظ
              </>
            ) : (
              'حفظ المفتاح'
            )}
          </button>

          {hasSavedKey && (
            <button
              type="button"
              onClick={handleClear}
              title="مسح المفتاح المحفوظ"
              aria-label="مسح المفتاح المحفوظ"
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
              مسح
            </button>
          )}
        </div>
      </form>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5 text-xs">
        <span className="text-slate-600">
          يُحفظ المفتاح محلياً في متصفحك فقط ولا يُرسل لأي خادم خارجي.
        </span>
        <a
          href={AI_STUDIO_KEY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-bold text-teal-800 underline decoration-teal-400 underline-offset-4 hover:text-teal-900"
        >
          طريقة استخراج المفتاح مجاناً من Google AI Studio
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </section>
  );
};
