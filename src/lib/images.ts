import "server-only";
import sharp from "sharp";
import path from "node:path";
import fs from "node:fs/promises";
import { createHash, randomBytes } from "node:crypto";

export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || "./storage/uploads");
export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // 12 MB per photo (before compression)
const ALLOWED = new Set(["jpeg", "png", "webp", "avif", "heif"]);
export const SIZES = [480, 1200] as const;

type CloudinaryConfig = { cloudName: string; apiKey: string; apiSecret: string };

function getCloudinaryConfig(): CloudinaryConfig | null {
  let cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  let apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  let apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  // Cloudinary integrations commonly expose one CLOUDINARY_URL secret.
  // Accept it alongside the three explicit variables used by this project.
  const cloudinaryUrl = process.env.CLOUDINARY_URL?.trim();
  if ((!cloudName || !apiKey || !apiSecret) && cloudinaryUrl) {
    try {
      const parsed = new URL(cloudinaryUrl);
      if (parsed.protocol === "cloudinary:") {
        cloudName = decodeURIComponent(parsed.hostname);
        apiKey = decodeURIComponent(parsed.username);
        apiSecret = decodeURIComponent(parsed.password);
      }
    } catch {}
  }
  if (!cloudName || !apiKey || !apiSecret) return null;
  return { cloudName, apiKey, apiSecret };
}

export function cloudinaryConfigured() {
  return getCloudinaryConfig() !== null;
}

export function cloudinaryUrl(fileName: string) {
  const cfg = getCloudinaryConfig();
  if (!cfg) return null;
  return `https://res.cloudinary.com/${encodeURIComponent(cfg.cloudName)}/image/upload/${fileName}`;
}

function signCloudinary(params: Record<string, string>, apiSecret: string) {
  const payload = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1").update(payload + apiSecret).digest("hex");
}

async function cloudinaryPost(
  cfg: CloudinaryConfig,
  action: "upload" | "destroy",
  signedParams: Record<string, string>,
  file?: { data: Buffer; filename: string }
) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const paramsToSign = { ...signedParams, timestamp };
  const signature = signCloudinary(paramsToSign, cfg.apiSecret);

  const body = new FormData();
  for (const [k, v] of Object.entries(paramsToSign)) body.append(k, v);
  body.append("api_key", cfg.apiKey);
  body.append("signature", signature);
  if (file) {
    body.append("file", new Blob([new Uint8Array(file.data)], { type: "image/webp" }), file.filename);
  }

  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/${action}`, {
    method: "POST",
    body,
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    const detail = errBody?.error?.message || res.statusText || "request failed";
    throw new Error(`Cloudinary ${action} failed (${res.status}): ${detail}`);
  }
  return res.json().catch(() => null);
}

function b2Configured() {
  return !!(process.env.B2_ENDPOINT && process.env.B2_KEY_ID && process.env.B2_APP_KEY && process.env.B2_BUCKET);
}

async function getS3() {
  const { S3Client } = await import("@aws-sdk/client-s3");
  return new S3Client({
    endpoint: `https://${process.env.B2_ENDPOINT}`,
    region: process.env.B2_REGION ?? "us-west-004",
    credentials: {
      accessKeyId: process.env.B2_KEY_ID!,
      secretAccessKey: process.env.B2_APP_KEY!,
    },
  });
}

async function renderWebpVariant(buf: Buffer, size: (typeof SIZES)[number]) {
  return sharp(buf, { limitInputPixels: 80_000_000 })
    .rotate()
    .resize({ width: size, height: size === 480 ? 640 : 1600, fit: "inside", withoutEnlargement: true })
    .webp({ quality: size === 480 ? 76 : 82, effort: 5, smartSubsample: true })
    .toBuffer({ resolveWithObject: true });
}

async function uploadVariants(
  base: string,
  buf: Buffer,
  writeVariant: (size: (typeof SIZES)[number], data: Buffer) => Promise<void>
) {
  let width = 0;
  let height = 0;
  try {
    for (const size of SIZES) {
      const { data, info } = await renderWebpVariant(buf, size);
      if (size === 1200) {
        width = info.width;
        height = info.height;
      }
      await writeVariant(size, data);
    }
  } catch (err) {
    await deleteImageFiles(base);
    throw err;
  }
  return { file: base, width, height };
}

/** Validates by decoding (not by extension/MIME), strips EXIF, auto-rotates, writes WebP variants. */
export async function processUpload(file: File) {
  if (file.size > MAX_UPLOAD_BYTES) throw new Error(`${file.name}: file larger than 12 MB`);
  const buf = Buffer.from(await file.arrayBuffer());
  let meta: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;
  try {
    meta = await sharp(buf).metadata();
  } catch {
    throw new Error(`${file.name}: not a valid image`);
  }
  if (!meta.format || !ALLOWED.has(meta.format)) throw new Error(`${file.name}: unsupported format`);

  const base = `${Date.now().toString(36)}-${randomBytes(6).toString("hex")}`;

  const cloudCfg = getCloudinaryConfig();
  if (cloudCfg) {
    return uploadVariants(base, buf, (size, data) =>
      cloudinaryPost(
        cloudCfg,
        "upload",
        { overwrite: "true", public_id: `${base}-${size}` },
        { data, filename: `${base}-${size}.webp` }
      )
    );
  }

  if (b2Configured()) {
    const { PutObjectCommand } = await import("@aws-sdk/client-s3");
    const s3 = await getS3();
    return uploadVariants(base, buf, async (size, data) => {
      await s3.send(new PutObjectCommand({
        Bucket: process.env.B2_BUCKET!,
        Key: `${base}-${size}.webp`,
        Body: data,
        ContentType: "image/webp",
        CacheControl: "public, max-age=31536000, immutable",
      }));
    });
  }

  if (process.env.VERCEL) {
    throw new Error("Image storage is not configured on Vercel. Add CLOUDINARY_URL or CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in the project environment variables, then redeploy.");
  }

  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  return uploadVariants(base, buf, (size, data) =>
    fs.writeFile(path.join(UPLOAD_DIR, `${base}-${size}.webp`), data)
  );
}

export async function deleteImageFiles(base: string) {
  if (!/^[a-z0-9-]+$/.test(base)) return;
  const cloudCfg = getCloudinaryConfig();
  if (cloudCfg) {
    await Promise.all(
      SIZES.map((s) =>
        cloudinaryPost(cloudCfg, "destroy", { invalidate: "true", public_id: `${base}-${s}` }).catch(() => {})
      )
    );
  } else if (b2Configured()) {
    const { DeleteObjectCommand } = await import("@aws-sdk/client-s3");
    const s3 = await getS3();
    await Promise.all(
      SIZES.map((s) =>
        s3.send(new DeleteObjectCommand({ Bucket: process.env.B2_BUCKET!, Key: `${base}-${s}.webp` })).catch(() => {})
      )
    );
  } else {
    await Promise.all(SIZES.map((s) => fs.rm(path.join(UPLOAD_DIR, `${base}-${s}.webp`), { force: true })));
  }
}
