import type {LessonState, SlideData} from '../types/lesson';

function createSlideId(prefix: string, idx: number): string {
  return `${prefix}_${idx}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function generatePresentationSlides(lesson: LessonState): SlideData[] {
  const title = lesson.lessonTitle.trim() || 'درس تعليمي';
  const objectives = lesson.objectives
    .map((o) => o.trim())
    .filter((o) => o.length > 0);

  const strategiesList = lesson.selectedStrategies.map((name) => ({
    name,
    reason: lesson.strategyReasons[name] || 'استراتيجية تدريسية مناسبة لمحتوى الدرس وتفاعل الطلاب.',
  }));

  const hookQuestion =
    lesson.hookQuestion.trim() ||
    `ما الذي تتوقعه من عنوان درسنا اليوم: ${title}؟`;

  const slides: SlideData[] = [];

  // 1. الغلاف
  slides.push({
    id: createSlideId('cover', 1),
    kind: 'cover',
    title,
    subtitle: lesson.simplifiedExplanation.trim() || 'عرض تعليمي تفاعلي جاهز للحصة',
    bullets: [],
    metaSubject: lesson.subject,
    metaGrade: lesson.grade,
    metaDuration: lesson.duration.trim() || '45 دقيقة',
  });

  // 2. أهداف التعلم
  slides.push({
    id: createSlideId('objectives', 2),
    kind: 'objectives',
    title: 'أهداف التعلم',
    subtitle: 'بنهاية هذا الدرس يتوقع من الطالب أن:',
    bullets:
      objectives.length > 0
        ? objectives
        : ['أضف أو عدّل هدف التعلم الأول', 'أضف أو عدّل هدف التعلم الثاني', 'أضف أو عدّل هدف التعلم الثالث'],
  });

  // 3. استراتيجيات التعلم
  slides.push({
    id: createSlideId('strategies', 3),
    kind: 'strategies',
    title: 'استراتيجيات التعلم',
    subtitle: 'الأساليب التدريسية المعتمدة لتنفيذ الدرس',
    bullets: [],
    strategies:
      strategiesList.length > 0
        ? strategiesList
        : [{name: 'التعلم النشط', reason: 'إشراك الطلاب في فهم محتوى الدرس ومناقشة أفكاره.'}],
  });

  const warmupData = {
    preAssessmentQuestion: lesson.warmup.preAssessmentQuestion.trim(),
    preAssessmentSkillMeasured: lesson.warmup.preAssessmentSkillMeasured.trim(),
    preAssessmentCorrectAnswer: lesson.warmup.preAssessmentCorrectAnswer.trim(),
    preAssessmentRemediation: lesson.warmup.preAssessmentRemediation.trim(),
    hookQuestion: lesson.warmup.hookQuestion.trim() || hookQuestion,
    hookPresentationMethod: lesson.warmup.hookPresentationMethod.trim(),
    introduction: lesson.warmup.introduction.trim(),
  };

  // 4. التهيئة (تقويم قبلي -> سؤال انطلاق -> مقدمة)
  slides.push({
    id: createSlideId('warmup', 4),
    kind: 'warmup',
    title: 'التهيئة',
    subtitle: 'تقويم قبلي ← سؤال انطلاق ← مقدمة',
    body: warmupData.hookQuestion,
    warmup: warmupData,
    bullets: [],
  });

  // 5. شريحة لكل صورة مرفوعة
  lesson.images.forEach((img, idx) => {
    const analysis = lesson.pageAnalyses[idx];
    const pagePoints =
      analysis?.points?.map((p) => p.trim()).filter((p) => p.length > 0) ?? [];
    const fallbackPoints =
      pagePoints.length > 0
        ? pagePoints
        : lesson.keyPoints.slice(0, 3).filter((p) => p.trim().length > 0);

    slides.push({
      id: createSlideId('page', idx + 1),
      kind: 'page',
      title: `محتوى الدرس - صفحة ${idx + 1}`,
      subtitle: analysis?.pageSummaryTitle?.trim() || '',
      bullets:
        fallbackPoints.length > 0
          ? fallbackPoints
          : ['اضغط هنا لإضافة أو تعديل النقاط الرئيسية لهذه الصفحة'],
      imageId: img.id,
      imageDataUrl: img.dataUrl,
      imageAspect: img.width / Math.max(img.height, 1),
    });
  });

  // 6. نشاط تطبيقي / تقويم سريع
  const qaItems = lesson.assessmentQuestions
    .map((q) => ({
      question: q.question.trim(),
      answer: q.answer.trim(),
    }))
    .filter((q) => q.question.length > 0);

  slides.push({
    id: createSlideId('assessment', 6),
    kind: 'assessment',
    title: 'نشاط تطبيقي / تقويم سريع',
    subtitle: 'أجب عن الأسئلة التالية للتحقق من فهم الدرس',
    bullets: [],
    qaItems:
      qaItems.length > 0
        ? qaItems
        : [
            {question: 'السؤال الأول: اذكر الفكرة الرئيسة في الدرس.', answer: 'إجابة الطالب.'},
            {question: 'السؤال الثاني: وضّح مفهوماً ورد في صفحات الدرس.', answer: 'إجابة الطالب.'},
            {question: 'السؤال الثالث: أعطِ مثالاً تطبيقياً من واقعك.', answer: 'إجابة الطالب.'},
          ],
  });

  // 7. ملخص وخاتمة
  const summaryBullets = lesson.keyPoints
    .map((k) => k.trim())
    .filter((k) => k.length > 0)
    .slice(0, 4);

  slides.push({
    id: createSlideId('summary', 7),
    kind: 'summary',
    title: 'ملخص وخاتمة الدرس',
    subtitle: lesson.closingSummary.trim() || 'أبرز ما تعلمناه في درس اليوم',
    bullets:
      summaryBullets.length > 0
        ? summaryBullets
        : ['شكراً لتفاعلكم ومشاركتكم المميزة في الدرس'],
  });

  return slides;
}
