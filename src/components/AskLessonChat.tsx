import React, {useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageSquareText,
  PlusSquare,
  Send,
} from 'lucide-react';
import type {ChatMessage, UploadedImage} from '../types/lesson';
import {AI_STUDIO_KEY_URL, MISSING_KEY_MESSAGE} from '../utils/geminiClient';

interface AskLessonChatProps {
  images: UploadedImage[];
  lessonTitle: string;
  subject: string;
  grade: string;
  messages: ChatMessage[];
  onSendQuestion: (question: string) => Promise<void>;
  onAddAnswerToSlides: (message: ChatMessage) => void;
  isAsking: boolean;
  askError: string | null;
}

const QUICK_PROMPTS = [
  'اشرح لي هذي الصفحة',
  'عطني مثال',
  'كيف أبسط هذي الفكرة للطلاب؟',
  'سوي لي سؤال صعب',
  'سوي لي سؤال سهل',
];

export const AskLessonChat: React.FC<AskLessonChatProps> = ({
  images,
  messages,
  onSendQuestion,
  onAddAnswerToSlides,
  isAsking,
  askError,
}) => {
  const [input, setInput] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || isAsking) return;
    setInput('');
    await onSendQuestion(q);
  };

  const handleQuickPrompt = async (prompt: string) => {
    if (isAsking) return;
    await onSendQuestion(prompt);
  };

  return (
    <section
      aria-labelledby="ask-lesson-heading"
      className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <MessageSquareText className="h-5 w-5 text-teal-700" />
          <h2 id="ask-lesson-heading" className="text-xl font-bold text-slate-900">
            اسأل عن الدرس
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          اسأل الذكاء الاصطناعي أي سؤال عن محتوى الصور التي رفعتها، ويمكنك تحويل أي إجابة إلى شريحة جديدة في العرض.
        </p>
      </div>

      {/* Quick Prompt Suggestions */}
      <div className="mt-4 flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={isAsking || images.length === 0}
            onClick={() => void handleQuickPrompt(prompt)}
            className="min-h-[38px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-teal-500 hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Chat Messages History */}
      <div className="mt-4 max-h-[420px] min-h-[200px] flex-1 space-y-3 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        {messages.length === 0 ? (
          <div className="flex h-full min-h-[150px] flex-col items-center justify-center text-center text-sm text-slate-500">
            {images.length === 0 ? (
              <p>ارفع صور صفحات الدرس أولاً ثم اكتب سؤالك هنا ليقرأ الذكاء الاصطناعي الصور ويجيبك.</p>
            ) : (
              <p>اكتب أي سؤال عن الدرس أو اضغط على أحد الأسئلة السريعة أعلاه للبدء.</p>
            )}
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-start' : 'items-end'}`}
            >
              <div
                className={`max-w-[92%] rounded-2xl border p-3.5 text-sm leading-relaxed sm:max-w-[85%] ${
                  msg.role === 'user'
                    ? 'border-teal-200 bg-teal-50 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-900 shadow-2xs'
                }`}
              >
                <div className="mb-1 text-xs font-bold text-slate-500">
                  {msg.role === 'user' ? 'سؤالك' : 'إجابة الذكاء الاصطناعي من صور الدرس'}
                </div>
                <div className="whitespace-pre-line">{msg.content}</div>

                {msg.role === 'assistant' && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                    <button
                      type="button"
                      onClick={() => onAddAnswerToSlides(msg)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-teal-800 whitespace-nowrap"
                    >
                      <PlusSquare className="h-4 w-4" />
                      أضف الإجابة للعرض
                    </button>
                    {msg.addedToSlides && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800">
                        <CheckCircle2 className="h-4 w-4" />
                        تمت الإضافة للشرائح
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {isAsking && (
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700">
            <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
            <span>جاري قراءة صور الدرس وصياغة الإجابة...</span>
          </div>
        )}
      </div>

      {askError && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-slate-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <span>{askError}</span>
            {askError === MISSING_KEY_MESSAGE && (
              <div>
                <a
                  href={AI_STUDIO_KEY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-teal-800 underline underline-offset-4 hover:text-teal-900"
                >
                  طريقة استخراج المفتاح مجاناً من Google AI Studio
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Message Input Form */}
      <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 flex gap-2.5">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isAsking}
          placeholder={
            images.length === 0
              ? 'ارفع صورة واحدة على الأقل لتفعيل المحادثة...'
              : 'اكتب سؤالك عن الدرس هنا (مثال: عطني مثال مبسط للطلاب)...'
          }
          aria-label="اكتب سؤالك عن الدرس"
          className="min-h-[46px] flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none disabled:bg-slate-50"
        />
        <button
          type="submit"
          disabled={isAsking || !input.trim()}
          className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
        >
          <Send className="h-4 w-4" />
          إرسال
        </button>
      </form>
    </section>
  );
};
