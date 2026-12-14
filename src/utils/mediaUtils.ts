import type {UploadedVideo} from '../types/lesson';

export const MAX_RECOMMENDED_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB

export function normalizeExternalUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function extractYouTubeId(rawUrl: string): string | null {
  const normalized = normalizeExternalUrl(rawUrl);
  if (!normalized) return null;
  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      const vParam = parsed.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{6,20}$/.test(vParam)) {
        return vParam;
      }
      const segments = parsed.pathname.split('/').filter(Boolean);
      if (
        segments.length >= 2 &&
        (segments[0] === 'embed' || segments[0] === 'shorts' || segments[0] === 'live')
      ) {
        const id = segments[1];
        return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function getYouTubeThumbnailUrl(youtubeId: string): string {
  return `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
}

export function getYouTubeEmbedUrl(youtubeId: string): string {
  return `https://www.youtube.com/embed/${youtubeId}?rel=0`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '00:00';
  const total = Math.round(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

function createPlaceholderVideoThumbnail(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 270;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(0, 0, 480, 270);
    ctx.fillStyle = '#0D9488';
    ctx.beginPath();
    ctx.arc(240, 135, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(226, 114);
    ctx.lineTo(226, 156);
    ctx.lineTo(264, 135);
    ctx.closePath();
    ctx.fill();
  }
  return canvas.toDataURL('image/jpeg', 0.85);
}

function readVideoMetadataAndThumbnail(
  file: File,
  objectUrl: string,
): Promise<{durationSeconds: number; thumbnailDataUrl: string}> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    let finished = false;
    const finish = (durationSeconds: number, thumbnailDataUrl?: string) => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timeoutId);
      video.onloadedmetadata = null;
      video.onseeked = null;
      video.onloadeddata = null;
      video.onerror = null;
      video.removeAttribute('src');
      video.load();
      resolve({
        durationSeconds: Number.isFinite(durationSeconds) ? durationSeconds : 0,
        thumbnailDataUrl: thumbnailDataUrl || createPlaceholderVideoThumbnail(),
      });
    };

    const timeoutId = window.setTimeout(() => {
      finish(video.duration || 0);
    }, 3500);

    const captureFrame = () => {
      try {
        const w = video.videoWidth || 480;
        const h = video.videoHeight || 270;
        const maxW = 480;
        const scale = w > maxW ? maxW / w : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(160, Math.round(w * scale));
        canvas.height = Math.max(90, Math.round(h * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
          finish(video.duration || 0, dataUrl);
          return;
        }
      } catch {
        // Ignore canvas draw failures
      }
      finish(video.duration || 0);
    };

    video.onloadedmetadata = () => {
      const targetTime = video.duration > 1 ? Math.min(1, video.duration / 2) : 0;
      try {
        video.currentTime = targetTime;
      } catch {
        captureFrame();
      }
    };

    video.onseeked = captureFrame;
    video.onloadeddata = () => {
      if (video.readyState >= 2 && video.currentTime === 0) {
        captureFrame();
      }
    };
    video.onerror = () => finish(0);

    video.src = objectUrl;
  });
}

export async function processMp4VideoFiles(
  fileList: FileList | File[],
): Promise<{
  videos: UploadedVideo[];
  errors: string[];
  hasOversizeWarning: boolean;
}> {
  const files = Array.from(fileList);
  const videos: UploadedVideo[] = [];
  const errors: string[] = [];
  let hasOversizeWarning = false;

  for (const file of files) {
    const lowerName = file.name.toLowerCase();
    const isMp4 =
      file.type === 'video/mp4' ||
      lowerName.endsWith('.mp4');

    if (!isMp4) {
      errors.push(`الملف "${file.name}" غير مدعوم. يدعم التطبيق مقاطع الفيديو بصيغة MP4 فقط.`);
      continue;
    }

    if (file.size > MAX_RECOMMENDED_VIDEO_BYTES) {
      hasOversizeWarning = true;
    }

    const objectUrl = URL.createObjectURL(file);
    const {durationSeconds, thumbnailDataUrl} = await readVideoMetadataAndThumbnail(
      file,
      objectUrl,
    );

    const cleanTitle = file.name.replace(/\.mp4$/i, '').trim() || 'مقطع فيديو';

    videos.push({
      id: `vid_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name: file.name,
      title: cleanTitle,
      mimeType: 'video/mp4',
      sizeBytes: file.size,
      durationSeconds,
      durationLabel: formatDuration(durationSeconds),
      thumbnailDataUrl,
      objectUrl,
      blob: file,
    });
  }

  return {videos, errors, hasOversizeWarning};
}

export async function fetchImageUrlAsDataUrl(
  url: string,
  timeoutMs = 3500,
): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    const response = await fetch(url, {mode: 'cors', signal: controller.signal});
    window.clearTimeout(timer);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}
