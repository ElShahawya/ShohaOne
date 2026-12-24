/**
 * SHAHA ONE — Client & Edge File Upload Security Validator (OWASP ASVS V12)
 * Verifies real binary magic bytes (JPEG, PNG, WebP, GIF, AVIF), blocks disguised
 * SVG/HTML/JS XSS payloads, and enforces strict extension + size limits.
 */

export type DetectedImageFormat = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif' | 'image/avif';

const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif']);
const DANGEROUS_TEXT_MARKERS = ['<svg', '<!doctype', '<html', '<script', 'javascript:', 'onload=', 'onerror='];

export function verifyImageMagicBytes(bytes: Uint8Array): { valid: boolean; detectedType?: DetectedImageFormat; error?: string } {
  if (!bytes || bytes.length < 12) {
    return { valid: false, error: 'الملف تالف أو فارغ ولا يطابق صيغة صورة صالحة.' };
  }

  // Block text/XML/SVG/HTML payloads disguised with an image extension
  const headText = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, Math.min(bytes.length, 256))).toLowerCase();
  if (DANGEROUS_TEXT_MARKERS.some(marker => headText.includes(marker))) {
    return { valid: false, error: 'تم حظر الملف لأسباب أمنية (يحتوي على أكواد SVG أو HTML غير مسموح بها).' };
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { valid: true, detectedType: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { valid: true, detectedType: 'image/png' };
  }

  // GIF: GIF87a / GIF89a
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return { valid: true, detectedType: 'image/gif' };
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { valid: true, detectedType: 'image/webp' };
  }

  // AVIF: ....ftypavif or ....ftypavis
  if (
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70 &&
    bytes[8] === 0x61 &&
    bytes[9] === 0x76 &&
    bytes[10] === 0x69
  ) {
    return { valid: true, detectedType: 'image/avif' };
  }

  return { valid: false, error: 'البصمة الثنائية للملف لا تطابق صورة حقيقية (JPG, PNG, WebP, GIF, AVIF).' };
}

export function validateFilenameExtension(filename: string): boolean {
  if (!filename) return false;
  const parts = filename.trim().toLowerCase().split('.');
  if (parts.length < 2) return false;
  const ext = parts[parts.length - 1];
  return ALLOWED_EXTENSIONS.has(ext);
}

export async function verifyUploadedImageFile(
  file: File,
  maxBytes = 15 * 1024 * 1024
): Promise<{ valid: boolean; detectedType?: DetectedImageFormat; error?: string }> {
  if (!file) return { valid: false, error: 'لم يتم اختيار ملف.' };
  if (file.size <= 0 || file.size > maxBytes) {
    return { valid: false, error: 'حجم الملف خارج الحد المسموح به.' };
  }
  if (file.name && !validateFilenameExtension(file.name)) {
    return { valid: false, error: 'امتداد الملف غير مسموح به. الامتدادات المسموحة: JPG, PNG, WebP, GIF, AVIF.' };
  }
  try {
    const slice = file.slice(0, 256);
    const buf = await slice.arrayBuffer();
    return verifyImageMagicBytes(new Uint8Array(buf));
  } catch {
    return { valid: false, error: 'تعذر فحص البصمة الأمنية للملف.' };
  }
}
