import PptxGenJS from 'pptxgenjs';
import {TEMPLATES, type SlideData, type TemplateId} from '../types/lesson';

function sanitizeFileName(name: string): string {
  const cleaned = name
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || 'عرض-الدرس';
}

function addTopBar(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  colors: (typeof TEMPLATES)[TemplateId]['pptx'],
  headerLabel: string,
  slideNumber: number,
  totalSlides: number,
) {
  slide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 10,
    h: 0.48,
    fill: {color: colors.primary},
    line: {color: colors.primary, pt: 0},
  });

  slide.addText(headerLabel, {
    x: 5.2,
    y: 0.06,
    w: 4.4,
    h: 0.36,
    fontFace: 'Cairo',
    fontSize: 11,
    bold: true,
    color: colors.primaryText,
    align: 'right',
    valign: 'middle',
    rtlMode: true,
  });

  slide.addText(`شريحة ${slideNumber} من ${totalSlides}`, {
    x: 0.4,
    y: 0.06,
    w: 2.5,
    h: 0.36,
    fontFace: 'Tajawal',
    fontSize: 11,
    bold: true,
    color: colors.primaryText,
    align: 'left',
    valign: 'middle',
    rtlMode: true,
  });
}

export async function exportSlidesToPptx(
  slides: SlideData[],
  templateId: TemplateId,
  lessonTitle: string,
): Promise<void> {
  if (!slides || slides.length === 0) {
    throw new Error('لا توجد شرائح لتصديرها. اضغط على "صمّم العرض الآن" أولاً.');
  }

  const theme = TEMPLATES[templateId];
  const colors = theme.pptx;
  const pptx = new PptxGenJS();

  pptx.layout = 'LAYOUT_16x9';
  pptx.rtlMode = true;
  pptx.title = lessonTitle.trim() || 'مصمم الدروس';
  pptx.author = 'مصمم الدروس';

  const totalSlides = slides.length;

  slides.forEach((s, idx) => {
    const slide = pptx.addSlide();
    slide.background = {color: colors.slideBg};

    const headerLabel = [s.metaSubject, s.metaGrade].filter(Boolean).join(' · ') || 'مصمم الدروس';
    addTopBar(pptx, slide, colors, headerLabel, idx + 1, totalSlides);

    if (s.kind === 'cover') {
      const metaText = [s.metaSubject, s.metaGrade, s.metaDuration]
        .filter((v) => v && v.trim().length > 0)
        .join('  ·  ');

      slide.addShape(pptx.ShapeType.roundRect, {
        x: 5.3,
        y: 1.05,
        w: 4.1,
        h: 0.46,
        rectRadius: 0.08,
        fill: {color: colors.accentSoft},
        line: {color: colors.accentSoft, pt: 0},
      });

      slide.addText(metaText || 'عرض تعليمي', {
        x: 5.4,
        y: 1.07,
        w: 3.9,
        h: 0.42,
        fontFace: 'Tajawal',
        fontSize: 13,
        bold: true,
        color: colors.textMain,
        align: 'right',
        valign: 'middle',
        rtlMode: true,
      });

      slide.addText(s.title || 'درس تعليمي', {
        x: 0.6,
        y: 1.75,
        w: 8.8,
        h: 1.3,
        fontFace: 'Cairo',
        fontSize: 32,
        bold: true,
        color: colors.textMain,
        align: 'right',
        valign: 'middle',
        rtlMode: true,
      });

      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.6,
        y: 3.25,
        w: 8.8,
        h: 1.65,
        rectRadius: 0.1,
        fill: {color: colors.cardBg},
        line: {color: colors.cardBorder, pt: 1.2},
      });

      slide.addText(s.subtitle || '', {
        x: 0.85,
        y: 3.4,
        w: 8.3,
        h: 1.35,
        fontFace: 'Tajawal',
        fontSize: 16,
        color: colors.textMuted,
        align: 'right',
        valign: 'middle',
        rtlMode: true,
      });
    } else if (s.kind === 'objectives') {
      slide.addText(s.title, {
        x: 0.6,
        y: 0.7,
        w: 8.8,
        h: 0.6,
        fontFace: 'Cairo',
        fontSize: 24,
        bold: true,
        color: colors.primary,
        align: 'right',
        rtlMode: true,
      });

      if (s.subtitle) {
        slide.addText(s.subtitle, {
          x: 0.6,
          y: 1.3,
          w: 8.8,
          h: 0.35,
          fontFace: 'Tajawal',
          fontSize: 14,
          color: colors.textMuted,
          align: 'right',
          rtlMode: true,
        });
      }

      s.bullets.slice(0, 4).forEach((obj, bIdx) => {
        const cardY = 1.85 + bIdx * 0.9;
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 0.6,
          y: cardY,
          w: 8.8,
          h: 0.76,
          rectRadius: 0.08,
          fill: {color: colors.cardBg},
          line: {color: colors.cardBorder, pt: 1},
        });

        slide.addShape(pptx.ShapeType.roundRect, {
          x: 8.68,
          y: cardY + 0.13,
          w: 0.52,
          h: 0.5,
          rectRadius: 0.06,
          fill: {color: colors.primary},
          line: {color: colors.primary, pt: 0},
        });

        slide.addText(`${bIdx + 1}`, {
          x: 8.68,
          y: cardY + 0.13,
          w: 0.52,
          h: 0.5,
          fontFace: 'Cairo',
          fontSize: 15,
          bold: true,
          color: colors.primaryText,
          align: 'center',
          valign: 'middle',
        });

        slide.addText(obj, {
          x: 0.8,
          y: cardY + 0.08,
          w: 7.7,
          h: 0.6,
          fontFace: 'Tajawal',
          fontSize: 15,
          bold: true,
          color: colors.textMain,
          align: 'right',
          valign: 'middle',
          rtlMode: true,
        });
      });
    } else if (s.kind === 'strategies') {
      slide.addText(s.title, {
        x: 0.6,
        y: 0.7,
        w: 8.8,
        h: 0.6,
        fontFace: 'Cairo',
        fontSize: 24,
        bold: true,
        color: colors.primary,
        align: 'right',
        rtlMode: true,
      });

      if (s.subtitle) {
        slide.addText(s.subtitle, {
          x: 0.6,
          y: 1.3,
          w: 8.8,
          h: 0.35,
          fontFace: 'Tajawal',
          fontSize: 14,
          color: colors.textMuted,
          align: 'right',
          rtlMode: true,
        });
      }

      const items = (s.strategies ?? []).slice(0, 3);
      const count = Math.max(items.length, 1);
      const gap = 0.25;
      const totalW = 8.8;
      const cardW = (totalW - gap * (count - 1)) / count;

      items.forEach((st, stIdx) => {
        // Place cards from right to left
        const cardX = 0.6 + (count - 1 - stIdx) * (cardW + gap);
        slide.addShape(pptx.ShapeType.roundRect, {
          x: cardX,
          y: 1.85,
          w: cardW,
          h: 3.1,
          rectRadius: 0.1,
          fill: {color: colors.cardBg},
          line: {color: colors.cardBorder, pt: 1.2},
        });

        slide.addShape(pptx.ShapeType.roundRect, {
          x: cardX + cardW - 1.55,
          y: 2.05,
          w: 1.35,
          h: 0.36,
          rectRadius: 0.06,
          fill: {color: colors.accentSoft},
          line: {color: colors.accentSoft, pt: 0},
        });

        slide.addText(`استراتيجية ${stIdx + 1}`, {
          x: cardX + cardW - 1.55,
          y: 2.05,
          w: 1.35,
          h: 0.36,
          fontFace: 'Tajawal',
          fontSize: 11,
          bold: true,
          color: colors.textMain,
          align: 'center',
          valign: 'middle',
          rtlMode: true,
        });

        slide.addText(st.name, {
          x: cardX + 0.2,
          y: 2.55,
          w: cardW - 0.4,
          h: 0.55,
          fontFace: 'Cairo',
          fontSize: 17,
          bold: true,
          color: colors.primary,
          align: 'right',
          rtlMode: true,
        });

        slide.addText(st.reason, {
          x: cardX + 0.2,
          y: 3.15,
          w: cardW - 0.4,
          h: 1.6,
          fontFace: 'Tajawal',
          fontSize: 13,
          color: colors.textMuted,
          align: 'right',
          valign: 'top',
          rtlMode: true,
        });
      });
    } else if (s.kind === 'warmup') {
      const w = s.warmup ?? {
        preAssessmentQuestion: '',
        preAssessmentSkillMeasured: '',
        preAssessmentCorrectAnswer: '',
        preAssessmentRemediation: '',
        hookQuestion: s.body || '',
        hookPresentationMethod: '',
        introduction: '',
      };

      slide.addText(s.title || 'التهيئة', {
        x: 5.5,
        y: 0.56,
        w: 3.9,
        h: 0.45,
        fontFace: 'Cairo',
        fontSize: 22,
        bold: true,
        color: colors.primary,
        align: 'right',
        rtlMode: true,
      });

      slide.addText('تقويم قبلي ← سؤال انطلاق ← مقدمة', {
        x: 0.6,
        y: 0.62,
        w: 4.5,
        h: 0.35,
        fontFace: 'Tajawal',
        fontSize: 12,
        color: colors.textMuted,
        align: 'left',
        rtlMode: true,
      });

      // 1. أولاً: سؤال التقويم القبلي
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.55,
        y: 1.08,
        w: 8.9,
        h: 1.72,
        rectRadius: 0.08,
        fill: {color: colors.cardBg},
        line: {color: colors.cardBorder, pt: 1.1},
      });

      slide.addShape(pptx.ShapeType.roundRect, {
        x: 7.4,
        y: 1.18,
        w: 1.9,
        h: 0.3,
        rectRadius: 0.05,
        fill: {color: colors.primary},
        line: {color: colors.primary, pt: 0},
      });

      slide.addText('1. سؤال التقويم القبلي', {
        x: 7.4,
        y: 1.18,
        w: 1.9,
        h: 0.3,
        fontFace: 'Tajawal',
        fontSize: 10.5,
        bold: true,
        color: colors.primaryText,
        align: 'center',
        valign: 'middle',
        rtlMode: true,
      });

      slide.addText(w.preAssessmentQuestion || '', {
        x: 0.72,
        y: 1.5,
        w: 8.55,
        h: 0.48,
        fontFace: 'Cairo',
        fontSize: 13.5,
        bold: true,
        color: colors.textMain,
        align: 'right',
        valign: 'top',
        rtlMode: true,
      });

      const preDetails = [
        `يقيس: ${w.preAssessmentSkillMeasured}`,
        `الإجابة الصحيحة: ${w.preAssessmentCorrectAnswer}`,
        `عند الخطأ: ${w.preAssessmentRemediation}`,
      ].join('  |  ');

      slide.addText(preDetails, {
        x: 0.72,
        y: 2.02,
        w: 8.55,
        h: 0.7,
        fontFace: 'Tajawal',
        fontSize: 10.5,
        color: colors.textMuted,
        align: 'right',
        valign: 'top',
        rtlMode: true,
      });

      // 2. ثانياً: سؤال التهيئة / سؤال الانطلاق
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.55,
        y: 2.9,
        w: 8.9,
        h: 1.18,
        rectRadius: 0.08,
        fill: {color: colors.cardBg},
        line: {color: colors.accent, pt: 1.5},
      });

      slide.addShape(pptx.ShapeType.roundRect, {
        x: 7.1,
        y: 2.99,
        w: 2.2,
        h: 0.3,
        rectRadius: 0.05,
        fill: {color: colors.accentSoft},
        line: {color: colors.accentSoft, pt: 0},
      });

      slide.addText('2. سؤال التهيئة / الانطلاق', {
        x: 7.1,
        y: 2.99,
        w: 2.2,
        h: 0.3,
        fontFace: 'Tajawal',
        fontSize: 10.5,
        bold: true,
        color: colors.textMain,
        align: 'center',
        valign: 'middle',
        rtlMode: true,
      });

      slide.addText(w.hookQuestion || '', {
        x: 0.72,
        y: 3.31,
        w: 8.55,
        h: 0.42,
        fontFace: 'Cairo',
        fontSize: 13,
        bold: true,
        color: colors.textMain,
        align: 'right',
        valign: 'top',
        rtlMode: true,
      });

      slide.addText(`طريقة العرض والمدة: ${w.hookPresentationMethod}`, {
        x: 0.72,
        y: 3.74,
        w: 8.55,
        h: 0.28,
        fontFace: 'Tajawal',
        fontSize: 10.5,
        color: colors.textMuted,
        align: 'right',
        valign: 'middle',
        rtlMode: true,
      });

      // 3. ثالثاً: المقدمة
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.55,
        y: 4.18,
        w: 8.9,
        h: 1.24,
        rectRadius: 0.08,
        fill: {color: colors.cardBg},
        line: {color: colors.cardBorder, pt: 1.1},
      });

      slide.addText('3. المقدمة:', {
        x: 8.15,
        y: 4.26,
        w: 1.15,
        h: 0.3,
        fontFace: 'Cairo',
        fontSize: 11.5,
        bold: true,
        color: colors.primary,
        align: 'right',
        valign: 'middle',
        rtlMode: true,
      });

      slide.addText(w.introduction || '', {
        x: 0.72,
        y: 4.54,
        w: 8.55,
        h: 0.82,
        fontFace: 'Tajawal',
        fontSize: 11.5,
        color: colors.textMain,
        align: 'right',
        valign: 'top',
        rtlMode: true,
      });
    } else if (s.kind === 'page') {
      // Right column: title + bullets; Left column: embedded uploaded photo
      slide.addText(s.title, {
        x: 5.1,
        y: 0.68,
        w: 4.4,
        h: 0.55,
        fontFace: 'Cairo',
        fontSize: 21,
        bold: true,
        color: colors.primary,
        align: 'right',
        rtlMode: true,
      });

      if (s.subtitle) {
        slide.addText(s.subtitle, {
          x: 5.1,
          y: 1.22,
          w: 4.4,
          h: 0.35,
          fontFace: 'Tajawal',
          fontSize: 13,
          bold: true,
          color: colors.textMuted,
          align: 'right',
          rtlMode: true,
        });
      }

      const startY = s.subtitle ? 1.65 : 1.35;
      const bulletsToRender = s.bullets.slice(0, 5);
      const boxH = Math.min(0.82, (3.6) / Math.max(bulletsToRender.length, 1) - 0.1);

      bulletsToRender.forEach((pt, bIdx) => {
        const y = startY + bIdx * (boxH + 0.1);
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 5.1,
          y,
          w: 4.4,
          h: boxH,
          rectRadius: 0.07,
          fill: {color: colors.cardBg},
          line: {color: colors.cardBorder, pt: 0.9},
        });

        slide.addText(`•  ${pt}`, {
          x: 5.25,
          y: y + 0.04,
          w: 4.1,
          h: boxH - 0.08,
          fontFace: 'Tajawal',
          fontSize: 13,
          color: colors.textMain,
          align: 'right',
          valign: 'middle',
          rtlMode: true,
        });
      });

      // Embedded Photo Frame on Left
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.45,
        y: 0.72,
        w: 4.4,
        h: 4.45,
        rectRadius: 0.1,
        fill: {color: colors.cardBg},
        line: {color: colors.cardBorder, pt: 1},
      });

      if (s.imageDataUrl) {
        slide.addImage({
          data: s.imageDataUrl,
          x: 0.58,
          y: 0.85,
          w: 4.14,
          h: 4.19,
          sizing: {type: 'contain', w: 4.14, h: 4.19},
        });
      }
    } else if (s.kind === 'assessment') {
      slide.addText(s.title, {
        x: 0.6,
        y: 0.68,
        w: 8.8,
        h: 0.55,
        fontFace: 'Cairo',
        fontSize: 23,
        bold: true,
        color: colors.primary,
        align: 'right',
        rtlMode: true,
      });

      if (s.subtitle) {
        slide.addText(s.subtitle, {
          x: 0.6,
          y: 1.24,
          w: 8.8,
          h: 0.35,
          fontFace: 'Tajawal',
          fontSize: 13,
          color: colors.textMuted,
          align: 'right',
          rtlMode: true,
        });
      }

      const items = (s.qaItems ?? []).slice(0, 3);
      const count = Math.max(items.length, 1);
      const gap = 0.25;
      const cardW = (8.8 - gap * (count - 1)) / count;

      items.forEach((qa, qIdx) => {
        const cardX = 0.6 + (count - 1 - qIdx) * (cardW + gap);
        slide.addShape(pptx.ShapeType.roundRect, {
          x: cardX,
          y: 1.75,
          w: cardW,
          h: 3.35,
          rectRadius: 0.1,
          fill: {color: colors.cardBg},
          line: {color: colors.cardBorder, pt: 1.1},
        });

        slide.addShape(pptx.ShapeType.roundRect, {
          x: cardX + cardW - 1.2,
          y: 1.92,
          w: 1.0,
          h: 0.34,
          rectRadius: 0.06,
          fill: {color: colors.accentSoft},
          line: {color: colors.accentSoft, pt: 0},
        });

        slide.addText(`السؤال ${qIdx + 1}`, {
          x: cardX + cardW - 1.2,
          y: 1.92,
          w: 1.0,
          h: 0.34,
          fontFace: 'Tajawal',
          fontSize: 11,
          bold: true,
          color: colors.textMain,
          align: 'center',
          valign: 'middle',
          rtlMode: true,
        });

        slide.addText(qa.question, {
          x: cardX + 0.18,
          y: 2.38,
          w: cardW - 0.36,
          h: 1.4,
          fontFace: 'Tajawal',
          fontSize: 13,
          bold: true,
          color: colors.textMain,
          align: 'right',
          valign: 'top',
          rtlMode: true,
        });

        slide.addShape(pptx.ShapeType.roundRect, {
          x: cardX + 0.16,
          y: 3.88,
          w: cardW - 0.32,
          h: 1.05,
          rectRadius: 0.07,
          fill: {color: colors.slideBg},
          line: {color: colors.cardBorder, pt: 0.6},
        });

        slide.addText(`الإجابة: ${qa.answer}`, {
          x: cardX + 0.24,
          y: 3.94,
          w: cardW - 0.48,
          h: 0.92,
          fontFace: 'Tajawal',
          fontSize: 11.5,
          color: colors.textMuted,
          align: 'right',
          valign: 'top',
          rtlMode: true,
        });
      });
    } else {
      // summary or custom slide
      slide.addText(s.title, {
        x: 0.6,
        y: 0.68,
        w: 8.8,
        h: 0.58,
        fontFace: 'Cairo',
        fontSize: 23,
        bold: true,
        color: colors.primary,
        align: 'right',
        rtlMode: true,
      });

      let nextY = 1.32;
      if (s.subtitle) {
        slide.addText(s.subtitle, {
          x: 0.6,
          y: nextY,
          w: 8.8,
          h: 0.45,
          fontFace: 'Tajawal',
          fontSize: 14,
          color: colors.textMuted,
          align: 'right',
          rtlMode: true,
        });
        nextY += 0.52;
      }

      if (s.body) {
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 0.6,
          y: nextY,
          w: 8.8,
          h: 1.0,
          rectRadius: 0.08,
          fill: {color: colors.cardBg},
          line: {color: colors.cardBorder, pt: 1},
        });
        slide.addText(s.body, {
          x: 0.8,
          y: nextY + 0.08,
          w: 8.4,
          h: 0.84,
          fontFace: 'Tajawal',
          fontSize: 13.5,
          color: colors.textMain,
          align: 'right',
          valign: 'middle',
          rtlMode: true,
        });
        nextY += 1.12;
      }

      const bullets = s.bullets.slice(0, 5);
      const availH = Math.max(5.1 - nextY, 1.5);
      const rowH = Math.min(0.75, availH / Math.max(bullets.length, 1) - 0.1);

      bullets.forEach((pt, bIdx) => {
        const y = nextY + bIdx * (rowH + 0.1);
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 0.6,
          y,
          w: 8.8,
          h: rowH,
          rectRadius: 0.08,
          fill: {color: colors.cardBg},
          line: {color: colors.cardBorder, pt: 1},
        });
        slide.addText(`${bIdx + 1}.  ${pt}`, {
          x: 0.8,
          y: y + 0.05,
          w: 8.4,
          h: rowH - 0.1,
          fontFace: 'Tajawal',
          fontSize: 14,
          color: colors.textMain,
          align: 'right',
          valign: 'middle',
          rtlMode: true,
        });
      });
    }
  });

  const fileName = `${sanitizeFileName(lessonTitle)}.pptx`;
  await pptx.writeFile({fileName});
}
