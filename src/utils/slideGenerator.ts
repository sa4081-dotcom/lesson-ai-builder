import type {LessonState, SlideData} from '../types/lesson';

function createSlideId(prefix: string, idx: number): string {
  return `${prefix}_${idx}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function oneWordStrategy(raw: string): string {
  const cleaned = raw
    .replace(/التعلم\s+ال/g, '')
    .replace(/التعلم\s+ب/g, '')
    .replace(/^ال/g, '')
    .trim();
  if (!cleaned) return 'تعاوني';
  return cleaned.split(/\s+/).slice(0, 2).join(' ');
}

export function generatePresentationSlides(lesson: LessonState): SlideData[] {
  const title = lesson.lessonTitle.trim() || 'درس اليوم';
  const metaSubject = lesson.subject;
  const metaGrade = lesson.grade;
  const metaDuration = lesson.duration.trim() || '45 دقيقة';

  const slides: SlideData[] = [];

  // 1. الغلاف: اسم الدرس فقط بخط ضخم وجميل
  slides.push({
    id: createSlideId('cover', 1),
    kind: 'cover',
    title,
    bullets: [],
    metaSubject,
    metaGrade,
    metaDuration,
  });

  // 2. الأهداف: 3 أهداف، كل هدف في بطاقة، بدون شرح طويل
  const cleanObjectives = lesson.objectives
    .map((o) => o.trim())
    .filter((o) => o.length > 0)
    .slice(0, 3);
  const defaultObjectives = [
    `أن يتعرف الطالب على مفهوم ${title}`,
    `أن يطبق الطالب مهارات الدرس بوضوح`,
    `أن يستنتج الطالب الفكرة الرئيسة للدرس`,
  ];
  const objectives = [0, 1, 2].map((i) => cleanObjectives[i] || defaultObjectives[i]);

  slides.push({
    id: createSlideId('objectives', 2),
    kind: 'objectives',
    title: 'أهداف الدرس',
    bullets: objectives,
    metaSubject,
    metaGrade,
  });

  // 3. سؤال التقويم القبلي (شريحة سؤال)
  const preQ =
    lesson.warmup.preAssessmentQuestion.trim() ||
    `ما القاعدة الأساسية التي درسناها سابقاً وترتبط بدرس ${title}؟`;
  const preA =
    lesson.warmup.preAssessmentCorrectAnswer.trim() ||
    `تحديد المفهوم السابق وتطبيقه بشكل صحيح.`;

  slides.push({
    id: createSlideId('pre_q', 3),
    kind: 'question',
    questionBadge: 'التقويم القبلي',
    title: preQ,
    bullets: [],
    metaSubject,
    metaGrade,
  });

  // 4. إجابة التقويم القبلي (شريحة إجابة)
  slides.push({
    id: createSlideId('pre_a', 4),
    kind: 'answer',
    questionBadge: 'إجابة التقويم القبلي',
    title: preA,
    bullets: [],
    metaSubject,
    metaGrade,
  });

  // 5. سؤال التهيئة (شريحة سؤال)
  const hookQ =
    lesson.warmup.hookQuestion.trim() ||
    lesson.hookQuestion.trim() ||
    `تخيل موقفاً من حياتك اليومية: أين نرى ${title}؟`;
  const hookA =
    lesson.warmup.hookAnswer.trim() ||
    `نراه في المواقف والتطبيقات العملية المرتبطة بدرسنا اليوم.`;

  slides.push({
    id: createSlideId('hook_q', 5),
    kind: 'question',
    questionBadge: 'سؤال التهيئة',
    title: hookQ,
    bullets: [],
    metaSubject,
    metaGrade,
  });

  // 6. إجابة التهيئة (شريحة إجابة)
  slides.push({
    id: createSlideId('hook_a', 6),
    kind: 'answer',
    questionBadge: 'إجابة التهيئة',
    title: hookA,
    bullets: [],
    metaSubject,
    metaGrade,
  });

  // 7. محتوى الدرس: شريحة لكل صورة، الصورة كبيرة وواضحة، مع نقاط قصيرة
  lesson.images.forEach((img, idx) => {
    const analysis = lesson.pageAnalyses[idx];
    const pagePoints =
      analysis?.points
        ?.map((p) => p.trim())
        .filter((p) => p.length > 0)
        .slice(0, 4) ?? [];

    const fallbackPoints =
      pagePoints.length > 0
        ? pagePoints
        : [
            `الفكرة الرئيسة في الصفحة ${idx + 1}`,
            `أبرز المفاهيم والأمثلة`,
            `تطبيق عملي من الصفحة`,
          ];

    slides.push({
      id: createSlideId('page', idx + 1),
      kind: 'page',
      title: analysis?.pageSummaryTitle?.trim() || `محتوى الدرس - صفحة ${idx + 1}`,
      bullets: fallbackPoints,
      imageId: img.id,
      imageDataUrl: img.dataUrl,
      imageAspect: img.width / Math.max(img.height, 1),
      metaSubject,
      metaGrade,
    });
  });

  // 8. الأنشطة: كل نشاط (سؤال في شريحة مع الاستراتيجية بكلمة واحدة + إجابة في الشريحة التالية)
  const rawActivities = lesson.activities
    .map((a) => ({
      strategy: oneWordStrategy(a.strategy),
      question: a.question.trim(),
      answer: a.answer.trim(),
    }))
    .filter((a) => a.question.length > 0 || a.answer.length > 0);

  const defaultActivities = [
    {
      strategy: oneWordStrategy(lesson.selectedStrategies[0] || 'عصف ذهني'),
      question: `ما أبرز مثال عملي يوضح فكرة ${title}؟`,
      answer: lesson.keyPoints[0]?.trim() || `تطبيق عملي مباشر من محتوى الدرس.`,
    },
    {
      strategy: oneWordStrategy(lesson.selectedStrategies[1] || 'تعاوني'),
      question: `مع مجموعتك: استخرج أهم عنصرين في درس ${title}.`,
      answer: lesson.keyPoints[1]?.trim() || `العناصر الأساسية المستخرجة من صفحات الدرس.`,
    },
  ];

  const activities = rawActivities.length > 0 ? rawActivities : defaultActivities;

  activities.forEach((act, idx) => {
    const strategyWord = oneWordStrategy(act.strategy);
    const qText = act.question || `نشاط ${idx + 1}: طبّق فكرة ${title}`;
    const aText = act.answer || `إجابة النشاط ${idx + 1}`;

    slides.push({
      id: createSlideId('act_q', idx + 1),
      kind: 'question',
      questionBadge: `نشاط ${idx + 1}`,
      strategyTag: strategyWord,
      title: qText,
      bullets: [],
      metaSubject,
      metaGrade,
    });

    slides.push({
      id: createSlideId('act_a', idx + 1),
      kind: 'answer',
      questionBadge: `إجابة نشاط ${idx + 1}`,
      strategyTag: strategyWord,
      title: aText,
      bullets: [],
      metaSubject,
      metaGrade,
    });
  });

  // 9. أسئلة التقويم: كل سؤال في شريحة، وإجابته في الشريحة اللي بعدها
  const rawAssessments = lesson.assessmentQuestions
    .map((q) => ({
      question: q.question.trim(),
      answer: q.answer.trim(),
    }))
    .filter((q) => q.question.length > 0 || q.answer.length > 0);

  const defaultAssessments = [
    {
      question: `ما الفكرة الرئيسة في درس ${title}؟`,
      answer: lesson.keyPoints[0]?.trim() || `استيعاب المفهوم الأساسي للدرس وتطبيقه.`,
    },
    {
      question: `اذكر نقطة مهمة تعلمتها من الدرس اليوم.`,
      answer: lesson.keyPoints[1]?.trim() || `التمييز بين العناصر والأمثلة الرئيسة.`,
    },
    {
      question: `كيف نطبق درس ${title} بشكل صحيح؟`,
      answer: lesson.keyPoints[2]?.trim() || `بتطبيق الخطوات والمهارات في الأمثلة اليومية.`,
    },
  ];

  const assessments =
    rawAssessments.length > 0 ? rawAssessments.slice(0, 3) : defaultAssessments;

  assessments.forEach((qa, idx) => {
    const qText = qa.question || `سؤال التقويم ${idx + 1}`;
    const aText = qa.answer || `إجابة التقويم ${idx + 1}`;

    slides.push({
      id: createSlideId('eval_q', idx + 1),
      kind: 'question',
      questionBadge: `سؤال التقويم ${idx + 1}`,
      title: qText,
      bullets: [],
      metaSubject,
      metaGrade,
    });

    slides.push({
      id: createSlideId('eval_a', idx + 1),
      kind: 'answer',
      questionBadge: `إجابة التقويم ${idx + 1}`,
      title: aText,
      bullets: [],
      metaSubject,
      metaGrade,
    });
  });

  // 10. روابط ومقاطع من الإنترنت (اختياري - قبل الختام)
  lesson.externalLinks.forEach((link, idx) => {
    slides.push({
      id: createSlideId('ext_link', idx + 1),
      kind: 'external_link',
      title: link.title.trim() || (link.youtubeId ? 'شاهد الفيديو' : 'رابط إضافي'),
      bullets: [],
      externalUrl: link.url,
      youtubeId: link.youtubeId,
      metaSubject,
      metaGrade,
    });
  });

  // 11. مقاطع فيديو من الجهاز (اختياري - بعد الروابط وقبل الختام)
  lesson.localVideos.forEach((vid, idx) => {
    slides.push({
      id: createSlideId('local_vid', idx + 1),
      kind: 'local_video',
      title: vid.title.trim() || vid.name.replace(/\.mp4$/i, '') || `فيديو ${idx + 1}`,
      bullets: [],
      videoId: vid.id,
      videoUrl: vid.objectUrl,
      videoThumbnailUrl: vid.thumbnailDataUrl,
      videoDuration: vid.durationLabel,
      metaSubject,
      metaGrade,
    });
  });

  // 12. خلاصة الدرس: 4 نقاط فقط بخط كبير
  const cleanSummary = lesson.keyPoints
    .map((k) => k.trim())
    .filter((k) => k.length > 0)
    .slice(0, 4);
  const defaultSummary = [
    `المفهوم الأساسي لدرس ${title}`,
    `العناصر والأفكار الرئيسة`,
    `الأمثلة والتطبيقات العملية`,
    `توظيف الدرس في حياتنا اليومية`,
  ];
  const fourPoints = [0, 1, 2, 3].map((i) => cleanSummary[i] || defaultSummary[i]);

  slides.push({
    id: createSlideId('summary', 10),
    kind: 'summary',
    title: 'خلاصة الدرس',
    bullets: fourPoints,
    metaSubject,
    metaGrade,
  });

  return slides;
}
