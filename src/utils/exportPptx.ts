import PptxGenJS from 'pptxgenjs';
import {TEMPLATES, type SlideData, type TemplateId} from '../types/lesson';
import {fetchImageUrlAsDataUrl, getYouTubeThumbnailUrl} from './mediaUtils';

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
    fontSize: 12,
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
    fontSize: 12,
    bold: true,
    color: colors.primaryText,
    align: 'left',
    valign: 'middle',
    rtlMode: true,
  });
}

function addDeveloperCredit(
  slide: PptxGenJS.Slide,
  colors: (typeof TEMPLATES)[TemplateId]['pptx'],
  startY: number,
) {
  slide.addText('تطوير الأستاذ سليمان المحمودي', {
    x: 1,
    y: startY,
    w: 8,
    h: 0.28,
    fontFace: 'Tajawal',
    fontSize: 12,
    bold: true,
    color: colors.textMuted,
    align: 'center',
    valign: 'middle',
    rtlMode: true,
  });

  slide.addText('Developed by Teacher Suleiman Al-Mahmoudi', {
    x: 1,
    y: startY + 0.26,
    w: 8,
    h: 0.26,
    fontFace: 'Calibri',
    fontSize: 11,
    bold: true,
    color: colors.textMuted,
    align: 'center',
    valign: 'middle',
    rtlMode: false,
  });

  slide.addText('sa4081@gmail.com', {
    x: 1,
    y: startY + 0.5,
    w: 8,
    h: 0.26,
    fontFace: 'Calibri',
    fontSize: 11,
    bold: true,
    color: colors.primary,
    underline: {style: 'sng'},
    align: 'center',
    valign: 'middle',
    rtlMode: false,
    hyperlink: {url: 'mailto:sa4081@gmail.com', tooltip: 'sa4081@gmail.com'},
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

  // Pre-fetch YouTube thumbnails safely (never fail export if offline/blocked)
  const ytThumbMap = new Map<string, string>();
  const ytIds = Array.from(
    new Set(
      slides
        .map((s) => (s.kind === 'external_link' ? s.youtubeId : undefined))
        .filter((id): id is string => Boolean(id)),
    ),
  );
  await Promise.all(
    ytIds.map(async (ytId) => {
      const dataUrl = await fetchImageUrlAsDataUrl(getYouTubeThumbnailUrl(ytId));
      if (dataUrl) {
        ytThumbMap.set(ytId, dataUrl);
      }
    }),
  );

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
        x: 2.6,
        y: 1.25,
        w: 4.8,
        h: 0.52,
        rectRadius: 0.1,
        fill: {color: colors.accentSoft},
        line: {color: colors.accentSoft, pt: 0},
      });

      slide.addText(metaText || 'عرض الدرس', {
        x: 2.7,
        y: 1.27,
        w: 4.6,
        h: 0.48,
        fontFace: 'Tajawal',
        fontSize: 15,
        bold: true,
        color: colors.textMain,
        align: 'center',
        valign: 'middle',
        rtlMode: true,
      });

      slide.addText(s.title || 'درس اليوم', {
        x: 0.6,
        y: 1.95,
        w: 8.8,
        h: 2.05,
        fontFace: 'Cairo',
        fontSize: 42,
        bold: true,
        color: colors.textMain,
        align: 'center',
        valign: 'middle',
        rtlMode: true,
      });

      addDeveloperCredit(slide, colors, 4.35);
    } else if (s.kind === 'objectives') {
      slide.addText(s.title || 'أهداف الدرس', {
        x: 0.6,
        y: 0.72,
        w: 8.8,
        h: 0.65,
        fontFace: 'Cairo',
        fontSize: 28,
        bold: true,
        color: colors.primary,
        align: 'right',
        rtlMode: true,
      });

      s.bullets.slice(0, 3).forEach((obj, bIdx) => {
        const cardY = 1.62 + bIdx * 1.18;
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 0.6,
          y: cardY,
          w: 8.8,
          h: 0.98,
          rectRadius: 0.1,
          fill: {color: colors.cardBg},
          line: {color: colors.cardBorder, pt: 1.4},
        });

        slide.addShape(pptx.ShapeType.roundRect, {
          x: 8.58,
          y: cardY + 0.19,
          w: 0.6,
          h: 0.6,
          rectRadius: 0.08,
          fill: {color: colors.primary},
          line: {color: colors.primary, pt: 0},
        });

        slide.addText(`${bIdx + 1}`, {
          x: 8.58,
          y: cardY + 0.19,
          w: 0.6,
          h: 0.6,
          fontFace: 'Cairo',
          fontSize: 18,
          bold: true,
          color: colors.primaryText,
          align: 'center',
          valign: 'middle',
        });

        slide.addText(obj, {
          x: 0.8,
          y: cardY + 0.1,
          w: 7.6,
          h: 0.78,
          fontFace: 'Tajawal',
          fontSize: 19,
          bold: true,
          color: colors.textMain,
          align: 'right',
          valign: 'middle',
          rtlMode: true,
        });
      });
    } else if (s.kind === 'question') {
      const hasStrategy = Boolean(s.strategyTag && s.strategyTag.trim());
      if (hasStrategy) {
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 5.15,
          y: 0.72,
          w: 2.5,
          h: 0.48,
          rectRadius: 0.08,
          fill: {color: colors.accentSoft},
          line: {color: colors.accentSoft, pt: 0},
        });
        slide.addText(s.questionBadge || 'سؤال', {
          x: 5.15,
          y: 0.72,
          w: 2.5,
          h: 0.48,
          fontFace: 'Cairo',
          fontSize: 15,
          bold: true,
          color: colors.textMain,
          align: 'center',
          valign: 'middle',
          rtlMode: true,
        });

        slide.addShape(pptx.ShapeType.roundRect, {
          x: 2.35,
          y: 0.72,
          w: 2.5,
          h: 0.48,
          rectRadius: 0.08,
          fill: {color: colors.primary},
          line: {color: colors.primary, pt: 0},
        });
        slide.addText(s.strategyTag || '', {
          x: 2.35,
          y: 0.72,
          w: 2.5,
          h: 0.48,
          fontFace: 'Cairo',
          fontSize: 15,
          bold: true,
          color: colors.primaryText,
          align: 'center',
          valign: 'middle',
          rtlMode: true,
        });
      } else {
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 3.3,
          y: 0.72,
          w: 3.4,
          h: 0.48,
          rectRadius: 0.08,
          fill: {color: colors.accentSoft},
          line: {color: colors.accentSoft, pt: 0},
        });
        slide.addText(s.questionBadge || 'سؤال', {
          x: 3.3,
          y: 0.72,
          w: 3.4,
          h: 0.48,
          fontFace: 'Cairo',
          fontSize: 15,
          bold: true,
          color: colors.textMain,
          align: 'center',
          valign: 'middle',
          rtlMode: true,
        });
      }

      // Main big centered question card
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.6,
        y: 1.4,
        w: 8.8,
        h: 3.05,
        rectRadius: 0.14,
        fill: {color: colors.cardBg},
        line: {color: colors.accent, pt: 2.2},
      });

      slide.addText(s.title, {
        x: 0.9,
        y: 1.55,
        w: 8.2,
        h: 2.75,
        fontFace: 'Cairo',
        fontSize: 30,
        bold: true,
        color: colors.textMain,
        align: 'center',
        valign: 'middle',
        rtlMode: true,
      });

      // Action button at bottom linking directly to the Answer slide
      if (idx + 1 < totalSlides) {
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 3.4,
          y: 4.68,
          w: 3.2,
          h: 0.58,
          rectRadius: 0.12,
          fill: {color: colors.accent},
          line: {color: colors.accent, pt: 0},
          hyperlink: {slide: idx + 2, tooltip: 'أظهر الإجابة'},
        });

        slide.addText('أظهر الإجابة', {
          x: 3.4,
          y: 4.68,
          w: 3.2,
          h: 0.58,
          fontFace: 'Cairo',
          fontSize: 16,
          bold: true,
          color: 'FFFFFF',
          align: 'center',
          valign: 'middle',
          rtlMode: true,
          hyperlink: {slide: idx + 2, tooltip: 'أظهر الإجابة'},
        });
      }
    } else if (s.kind === 'answer') {
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 3.1,
        y: 0.72,
        w: 3.8,
        h: 0.48,
        rectRadius: 0.08,
        fill: {color: 'DCFCE7'},
        line: {color: '16A34A', pt: 1},
      });

      slide.addText(s.questionBadge || 'الإجابة الصحيحة', {
        x: 3.1,
        y: 0.72,
        w: 3.8,
        h: 0.48,
        fontFace: 'Cairo',
        fontSize: 15,
        bold: true,
        color: '14532D',
        align: 'center',
        valign: 'middle',
        rtlMode: true,
      });

      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.6,
        y: 1.4,
        w: 8.8,
        h: 3.75,
        rectRadius: 0.14,
        fill: {color: colors.cardBg},
        line: {color: '16A34A', pt: 2.2},
      });

      slide.addShape(pptx.ShapeType.ellipse, {
        x: 4.55,
        y: 1.62,
        w: 0.9,
        h: 0.9,
        fill: {color: 'DCFCE7'},
        line: {color: '16A34A', pt: 1.5},
      });

      slide.addText('✓', {
        x: 4.55,
        y: 1.62,
        w: 0.9,
        h: 0.9,
        fontFace: 'Cairo',
        fontSize: 28,
        bold: true,
        color: '16A34A',
        align: 'center',
        valign: 'middle',
      });

      slide.addText(s.title, {
        x: 0.9,
        y: 2.6,
        w: 8.2,
        h: 2.35,
        fontFace: 'Cairo',
        fontSize: 29,
        bold: true,
        color: colors.textMain,
        align: 'center',
        valign: 'middle',
        rtlMode: true,
      });
    } else if (s.kind === 'page') {
      slide.addText(s.title, {
        x: 5.05,
        y: 0.7,
        w: 4.45,
        h: 0.65,
        fontFace: 'Cairo',
        fontSize: 22,
        bold: true,
        color: colors.primary,
        align: 'right',
        rtlMode: true,
      });

      const bulletsToRender = s.bullets.slice(0, 4);
      const boxH = Math.min(0.92, 3.65 / Math.max(bulletsToRender.length, 1) - 0.12);

      bulletsToRender.forEach((pt, bIdx) => {
        const y = 1.5 + bIdx * (boxH + 0.12);
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 5.05,
          y,
          w: 4.45,
          h: boxH,
          rectRadius: 0.08,
          fill: {color: colors.cardBg},
          line: {color: colors.cardBorder, pt: 1.1},
        });

        slide.addText(`•  ${pt}`, {
          x: 5.2,
          y: y + 0.05,
          w: 4.15,
          h: boxH - 0.1,
          fontFace: 'Tajawal',
          fontSize: 16,
          bold: true,
          color: colors.textMain,
          align: 'right',
          valign: 'middle',
          rtlMode: true,
        });
      });

      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.45,
        y: 0.72,
        w: 4.4,
        h: 4.5,
        rectRadius: 0.1,
        fill: {color: colors.cardBg},
        line: {color: colors.cardBorder, pt: 1.2},
      });

      if (s.imageDataUrl) {
        slide.addImage({
          data: s.imageDataUrl,
          x: 0.56,
          y: 0.83,
          w: 4.18,
          h: 4.28,
          sizing: {type: 'contain', w: 4.18, h: 4.28},
        });
      }
    } else if (s.kind === 'external_link') {
      const linkUrl = (s.externalUrl || '').trim();
      const ytThumb = s.youtubeId ? ytThumbMap.get(s.youtubeId) : undefined;

      slide.addText(s.title || 'مصدر إضافي', {
        x: 0.6,
        y: 0.72,
        w: 8.8,
        h: 0.7,
        fontFace: 'Cairo',
        fontSize: 30,
        bold: true,
        color: colors.primary,
        align: 'center',
        valign: 'middle',
        rtlMode: true,
      });

      if (s.youtubeId) {
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 2.35,
          y: 1.55,
          w: 5.3,
          h: 2.95,
          rectRadius: 0.12,
          fill: {color: colors.cardBg},
          line: {color: colors.cardBorder, pt: 1.5},
        });

        if (ytThumb) {
          try {
            slide.addImage({
              data: ytThumb,
              x: 2.45,
              y: 1.63,
              w: 5.1,
              h: 2.79,
              sizing: {type: 'contain', w: 5.1, h: 2.79},
              hyperlink: linkUrl ? {url: linkUrl, tooltip: s.title} : undefined,
            });
          } catch {
            // Fallback silently if thumbnail embedding fails
          }
        } else {
          slide.addText('▶  فيديو يوتيوب', {
            x: 2.5,
            y: 2.6,
            w: 5,
            h: 0.8,
            fontFace: 'Cairo',
            fontSize: 24,
            bold: true,
            color: colors.accent,
            align: 'center',
            valign: 'middle',
            rtlMode: true,
          });
        }

        if (linkUrl) {
          slide.addText(linkUrl, {
            x: 0.6,
            y: 4.65,
            w: 8.8,
            h: 0.52,
            fontFace: 'Calibri',
            fontSize: 13,
            bold: true,
            color: colors.primary,
            underline: {style: 'sng'},
            align: 'center',
            valign: 'middle',
            rtlMode: false,
            hyperlink: {url: linkUrl, tooltip: linkUrl},
          });
        }
      } else {
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 1.2,
          y: 1.7,
          w: 7.6,
          h: 2.7,
          rectRadius: 0.14,
          fill: {color: colors.cardBg},
          line: {color: colors.cardBorder, pt: 1.6},
        });

        if (linkUrl) {
          slide.addShape(pptx.ShapeType.roundRect, {
            x: 3.1,
            y: 2.05,
            w: 3.8,
            h: 0.72,
            rectRadius: 0.12,
            fill: {color: colors.primary},
            line: {color: colors.primary, pt: 0},
            hyperlink: {url: linkUrl, tooltip: s.title},
          });

          slide.addText('اضغط هنا لفتح الرابط', {
            x: 3.1,
            y: 2.05,
            w: 3.8,
            h: 0.72,
            fontFace: 'Cairo',
            fontSize: 18,
            bold: true,
            color: colors.primaryText,
            align: 'center',
            valign: 'middle',
            rtlMode: true,
            hyperlink: {url: linkUrl, tooltip: s.title},
          });

          slide.addText(linkUrl, {
            x: 1.4,
            y: 3.05,
            w: 7.2,
            h: 0.9,
            fontFace: 'Calibri',
            fontSize: 14,
            bold: true,
            color: colors.primary,
            underline: {style: 'sng'},
            align: 'center',
            valign: 'middle',
            rtlMode: false,
            hyperlink: {url: linkUrl, tooltip: linkUrl},
          });
        }
      }
    } else if (s.kind === 'local_video') {
      slide.addText(s.title || 'مقطع فيديو', {
        x: 0.6,
        y: 0.72,
        w: 8.8,
        h: 0.7,
        fontFace: 'Cairo',
        fontSize: 30,
        bold: true,
        color: colors.primary,
        align: 'center',
        valign: 'middle',
        rtlMode: true,
      });

      slide.addShape(pptx.ShapeType.roundRect, {
        x: 2.1,
        y: 1.55,
        w: 5.8,
        h: 2.95,
        rectRadius: 0.12,
        fill: {color: colors.cardBg},
        line: {color: colors.cardBorder, pt: 1.5},
      });

      if (s.videoThumbnailUrl) {
        try {
          slide.addImage({
            data: s.videoThumbnailUrl,
            x: 2.22,
            y: 1.65,
            w: 5.56,
            h: 2.75,
            sizing: {type: 'contain', w: 5.56, h: 2.75},
          });
        } catch {
          // Never stop export if video thumbnail fails
        }
      }

      slide.addShape(pptx.ShapeType.roundRect, {
        x: 2.1,
        y: 4.65,
        w: 5.8,
        h: 0.56,
        rectRadius: 0.1,
        fill: {color: colors.accentSoft},
        line: {color: colors.accent, pt: 1.2},
      });

      slide.addText('شغّل المقطع الأصلي من جهازك هنا', {
        x: 2.2,
        y: 4.65,
        w: 5.6,
        h: 0.56,
        fontFace: 'Cairo',
        fontSize: 16,
        bold: true,
        color: colors.textMain,
        align: 'center',
        valign: 'middle',
        rtlMode: true,
      });
    } else {
      // summary (4 short points in huge font) or custom
      slide.addText(s.title, {
        x: 0.6,
        y: 0.72,
        w: 8.8,
        h: 0.65,
        fontFace: 'Cairo',
        fontSize: 28,
        bold: true,
        color: colors.primary,
        align: 'right',
        rtlMode: true,
      });

      const bullets = s.bullets.slice(0, s.kind === 'summary' ? 4 : 5);
      if (s.kind === 'summary') {
        bullets.forEach((pt, bIdx) => {
          const col = bIdx % 2;
          const row = Math.floor(bIdx / 2);
          const cardW = 4.25;
          const cardH = 1.4;
          const cardX = col === 0 ? 5.15 : 0.6;
          const cardY = 1.42 + row * 1.56;

          slide.addShape(pptx.ShapeType.roundRect, {
            x: cardX,
            y: cardY,
            w: cardW,
            h: cardH,
            rectRadius: 0.1,
            fill: {color: colors.cardBg},
            line: {color: colors.cardBorder, pt: 1.3},
          });

          slide.addShape(pptx.ShapeType.roundRect, {
            x: cardX + cardW - 0.72,
            y: cardY + 0.14,
            w: 0.52,
            h: 0.52,
            rectRadius: 0.08,
            fill: {color: colors.accentSoft},
            line: {color: colors.accentSoft, pt: 0},
          });

          slide.addText(`${bIdx + 1}`, {
            x: cardX + cardW - 0.72,
            y: cardY + 0.14,
            w: 0.52,
            h: 0.52,
            fontFace: 'Cairo',
            fontSize: 16,
            bold: true,
            color: colors.textMain,
            align: 'center',
            valign: 'middle',
          });

          slide.addText(pt, {
            x: cardX + 0.2,
            y: cardY + 0.68,
            w: cardW - 0.4,
            h: 0.64,
            fontFace: 'Tajawal',
            fontSize: 17,
            bold: true,
            color: colors.textMain,
            align: 'right',
            valign: 'top',
            rtlMode: true,
          });
        });
      } else {
        const availH = idx === totalSlides - 1 ? 2.9 : 3.5;
        const rowH = Math.min(0.8, availH / Math.max(bullets.length, 1) - 0.1);
        bullets.forEach((pt, bIdx) => {
          const y = 1.5 + bIdx * (rowH + 0.12);
          slide.addShape(pptx.ShapeType.roundRect, {
            x: 0.6,
            y,
            w: 8.8,
            h: rowH,
            rectRadius: 0.08,
            fill: {color: colors.cardBg},
            line: {color: colors.cardBorder, pt: 1.1},
          });
          slide.addText(`${bIdx + 1}.  ${pt}`, {
            x: 0.8,
            y: y + 0.05,
            w: 8.4,
            h: rowH - 0.1,
            fontFace: 'Tajawal',
            fontSize: 17,
            bold: true,
            color: colors.textMain,
            align: 'right',
            valign: 'middle',
            rtlMode: true,
          });
        });
      }
    }

    if ((s.kind === 'summary' || idx === totalSlides - 1) && s.kind !== 'cover') {
      addDeveloperCredit(slide, colors, 4.62);
    }
  });

  const fileName = `${sanitizeFileName(lessonTitle)}.pptx`;
  await pptx.writeFile({fileName});
}
