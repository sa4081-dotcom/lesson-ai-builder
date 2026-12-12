import type {UploadedImage} from '../types/lesson';

const MAX_DIMENSION = 1600;
const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25MB

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `img_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('تعذر قراءة بيانات الصورة.'));
      }
    };
    reader.onerror = () => reject(new Error(`تعذر قراءة الملف "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('الصيغة غير مدعومة أو الصورة تالفة.'));
    img.src = src;
  });
}

export async function processImageFiles(files: FileList | File[]): Promise<{
  images: UploadedImage[];
  errors: string[];
}> {
  const fileArray = Array.from(files);
  const images: UploadedImage[] = [];
  const errors: string[] = [];

  for (const file of fileArray) {
    const isImageMime = file.type.startsWith('image/');
    const hasImageExt = /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(file.name);

    if (!isImageMime && !hasImageExt) {
      errors.push(`الملف "${file.name}" ليس صورة صالحة. يرجى اختيار صور فقط.`);
      continue;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      errors.push(`حجم الصورة "${file.name}" كبير جداً (أكبر من 25 ميجابايت).`);
      continue;
    }

    try {
      const rawDataUrl = await readFileAsDataUrl(file);
      const img = await loadImageElement(rawDataUrl);

      let targetW = img.naturalWidth || img.width;
      let targetH = img.naturalHeight || img.height;

      if (targetW === 0 || targetH === 0) {
        errors.push(`تعذر تحديد أبعاد الصورة "${file.name}".`);
        continue;
      }

      if (targetW > MAX_DIMENSION || targetH > MAX_DIMENSION) {
        if (targetW >= targetH) {
          targetH = Math.round((targetH * MAX_DIMENSION) / targetW);
          targetW = MAX_DIMENSION;
        } else {
          targetW = Math.round((targetW * MAX_DIMENSION) / targetH);
          targetH = MAX_DIMENSION;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        errors.push(`تعذر معالجة الصورة "${file.name}" في المتصفح.`);
        continue;
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const outputMime = 'image/jpeg';
      const compressedDataUrl = canvas.toDataURL(outputMime, 0.86);

      images.push({
        id: generateId(),
        name: file.name,
        mimeType: outputMime,
        dataUrl: compressedDataUrl,
        width: targetW,
        height: targetH,
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'تعذر معالجة الصورة.';
      errors.push(`فشل رفع "${file.name}": ${reason}`);
    }
  }

  return {images, errors};
}
