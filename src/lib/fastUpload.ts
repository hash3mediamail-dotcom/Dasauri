import { API_BASE, getAuthToken } from './api';

/**
 * Compresses oversized phone photos on the client (max 1440px edge, ~0.82 quality)
 * and normalizes Android WebView generic/HEIC photo blobs into WebP/JPEG when possible.
 */
async function compressImageIfNeeded(file: File, maxEdge = 1440, quality = 0.82): Promise<Blob> {
  if (file.type === 'image/gif') {
    return file;
  }
  const isStandardWebImage =
    file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/webp';
  if (isStandardWebImage && file.size < 260 * 1024) {
    return file;
  }
  try {
    const objectUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('decode failed'));
      el.src = objectUrl;
    });
    URL.revokeObjectURL(objectUrl);

    let { width, height } = img;
    if (width > maxEdge || height > maxEdge) {
      if (width >= height) {
        height = Math.round((height * maxEdge) / width);
        width = maxEdge;
      } else {
        width = Math.round((width * maxEdge) / height);
        height = maxEdge;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', quality)
    );
    if (blob && blob.size > 0 && (blob.size < file.size || !isStandardWebImage)) {
      return blob;
    }
    const jpgBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality)
    );
    if (jpgBlob && jpgBlob.size > 0 && (jpgBlob.size < file.size || !isStandardWebImage)) {
      return jpgBlob;
    }
    return file;
  } catch {
    return file;
  }
}

function blobToDataUrl(blob: Blob, fallbackMime: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      if (!raw) {
        reject(new Error('Could not read selected file.'));
        return;
      }
      if (raw.startsWith('data:application/octet-stream;') || raw.startsWith('data:;')) {
        const commaIdx = raw.indexOf(',');
        resolve(`data:${fallbackMime};base64,${commaIdx >= 0 ? raw.slice(commaIdx + 1) : ''}`);
        return;
      }
      resolve(raw);
    };
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(blob);
  });
}

function resolveUploadContentType(
  payloadBlob: Blob,
  file: File,
  kind: 'photo' | 'video' | 'audio'
): string {
  const candidate = (payloadBlob.type || file.type || '').trim().toLowerCase();
  if (candidate && candidate !== 'application/octet-stream') {
    return candidate;
  }
  const name = (file.name || '').toLowerCase();
  if (kind === 'video' || /\.(mp4|mov|webm|m4v|3gp|mkv)$/i.test(name)) {
    if (name.endsWith('.webm')) return 'video/webm';
    if (name.endsWith('.mov')) return 'video/quicktime';
    if (name.endsWith('.3gp')) return 'video/3gpp';
    return 'video/mp4';
  }
  if (kind === 'audio' || /\.(mp3|m4a|wav|ogg|aac)$/i.test(name)) {
    if (name.endsWith('.m4a')) return 'audio/mp4';
    if (name.endsWith('.wav')) return 'audio/wav';
    if (name.endsWith('.ogg')) return 'audio/ogg';
    return 'audio/mpeg';
  }
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.webp')) return 'image/webp';
  if (name.endsWith('.gif')) return 'image/gif';
  return 'image/jpeg';
}

/**
 * Fast binary upload to /api/upload/raw with automatic photo optimization, cookie credentials,
 * and automatic JSON fallback (/api/upload) for Android WebViews where binary upload fails.
 * Returns the uploaded `/media/...` URL.
 */
export async function fastUploadFile(
  file: File,
  kind: 'photo' | 'video' | 'audio'
): Promise<string> {
  const payloadBlob = kind === 'photo' ? await compressImageIfNeeded(file) : file;
  const contentType = resolveUploadContentType(payloadBlob, file, kind);

  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': contentType,
    'X-Upload-Kind': kind,
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  let lastError = 'Upload failed.';
  try {
    const res = await fetch(`${API_BASE}/api/upload/raw`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: payloadBlob,
    });

    if (res.ok) {
      const data = (await res.json()) as { url: string };
      return data.url;
    }

    const errData = await res.json().catch(() => ({} as { error?: string }));
    lastError = errData.error || `Upload failed (${res.status}).`;
    if (res.status === 401) {
      throw new Error(lastError);
    }
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('sign in')) {
      throw err;
    }
    lastError = err instanceof Error ? err.message : lastError;
  }

  // Fallback to base64 JSON upload (/api/upload) up to 5.5 MB binary (stays under 8 MB server cap)
  if (payloadBlob.size <= 5.5 * 1024 * 1024) {
    const dataUrl = await blobToDataUrl(payloadBlob, contentType);
    const jsonHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) jsonHeaders.Authorization = `Bearer ${token}`;

    const fallbackRes = await fetch(`${API_BASE}/api/upload`, {
      method: 'POST',
      credentials: 'include',
      headers: jsonHeaders,
      body: JSON.stringify({ dataUrl, kind }),
    });
    if (fallbackRes.ok) {
      const data = (await fallbackRes.json()) as { url: string };
      return data.url;
    }
    const errData = await fallbackRes.json().catch(() => ({} as { error?: string }));
    throw new Error(errData.error || lastError);
  }

  throw new Error(lastError);
}
