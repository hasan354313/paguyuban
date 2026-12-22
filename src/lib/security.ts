import crypto from "crypto";

function getSessionSecret(): string {
  const base =
    process.env.SESSION_SECRET ||
    process.env.AUTH_SECRET ||
    process.env.DATABASE_URL ||
    "paguyuban-patrem-local-dev-secret-change-in-prod";
  return crypto
    .createHash("sha256")
    .update(`patrem-hmac-v1:${base}`)
    .digest("hex");
}

export function signSessionToken(userId: string): string {
  const cleanId = userId.trim();
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(cleanId)
    .digest("base64url");
  return `${cleanId}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): string | null {
  if (!token || !token.includes(".")) return null;
  const lastDot = token.lastIndexOf(".");
  const userId = token.slice(0, lastDot);
  const sig = token.slice(lastDot + 1);
  if (!userId || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(userId)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  return userId;
}

/**
 * Validasi URL gambar/nota untuk mencegah XSS (javascript:, data:text/html, svg+xml).
 */
export function isSafeImageUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");

  const lower = trimmed.toLowerCase();
  if (lower.startsWith("https://") || lower.startsWith("http://")) {
    return true;
  }
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }
  return false;
}

const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_IMAGE_EXT = new Set(["jpg", "jpeg", "png", "webp"]);
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

/**
 * Validasi file upload (ukuran, MIME, ekstensi, dan magic bytes) untuk mencegah Malicious File Upload.
 */
export async function validateUploadedImageFile(
  file: File
): Promise<{ valid: true } | { valid: false; error: string }> {
  if (!file || file.size <= 0) {
    return { valid: false, error: "File kosong atau tidak valid." };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { valid: false, error: "Ukuran file maksimal 2 MB." };
  }
  if (!ALLOWED_IMAGE_MIME.has(file.type)) {
    return { valid: false, error: "Tipe file harus JPG, PNG, atau WEBP." };
  }
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  if (!ALLOWED_IMAGE_EXT.has(ext)) {
    return { valid: false, error: "Ekstensi file tidak diizinkan." };
  }

  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  const isPng =
    header[0] === 0x89 &&
    header[1] === 0x50 &&
    header[2] === 0x4e &&
    header[3] === 0x47;
  const isWebp =
    header[0] === 0x52 &&
    header[1] === 0x49 &&
    header[2] === 0x46 &&
    header[3] === 0x46 &&
    header[8] === 0x57 &&
    header[9] === 0x45 &&
    header[10] === 0x42 &&
    header[11] === 0x50;

  if (!isJpeg && !isPng && !isWebp) {
    return { valid: false, error: "Isi file tidak sesuai format gambar yang sah." };
  }

  return { valid: true };
}
