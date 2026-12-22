import "server-only";
import { IMAGE_VERSION_PREFIX, IMAGE_WIDTHS, imageWidths, type ImageWidth } from "./format";
import { randomHex, sha256hex } from "./crypto";

export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
export const SIZES = IMAGE_WIDTHS;

function b2Configured() {
  return !!(process.env.B2_ENDPOINT && process.env.B2_KEY_ID && process.env.B2_APP_KEY && process.env.B2_BUCKET);
}

async function s3sign(method: string, url: string, body: ArrayBuffer | null) {
  const { AwsClient } = await import("aws4fetch");
  const client = new AwsClient({
    accessKeyId: process.env.B2_KEY_ID!,
    secretAccessKey: process.env.B2_APP_KEY!,
    service: "s3",
    region: process.env.B2_REGION ?? "us-west-004",
  });
  const req = await client.sign(url, {
    method,
    body,
    headers: body
      ? { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" }
      : {},
  });
  return req;
}

async function uploadToB2(key: string, data: ArrayBuffer) {
  const url = `https://${process.env.B2_ENDPOINT}/${process.env.B2_BUCKET}/${key}`;
  const req = await s3sign("PUT", url, data);
  const res = await fetch(req);
  if (!res.ok) throw new Error(`B2 upload failed (${res.status}): ${await res.text().catch(() => "")}`);
}

async function deleteFromB2(key: string) {
  const url = `https://${process.env.B2_ENDPOINT}/${process.env.B2_BUCKET}/${key}`;
  const req = await s3sign("DELETE", url, null);
  await fetch(req).catch(() => {});
}

export function b2PublicUrl(fileName: string) {
  const pub = process.env.B2_PUBLIC_URL?.replace(/\/$/, "");
  return pub ? `${pub}/${fileName}` : null;
}

/** Process upload: receives a map of pre-processed WebP variants from the client.
 *  Validates, generates a base name, uploads all variants to B2. */
export async function processUpload(variants: Map<ImageWidth, ArrayBuffer>): Promise<{ file: string; width: number; height: number }> {
  if (!b2Configured()) throw new Error("B2 storage is not configured. Set B2_ENDPOINT, B2_KEY_ID, B2_APP_KEY and B2_BUCKET.");

  const base = `${IMAGE_VERSION_PREFIX}${Date.now().toString(36)}-${await randomHex(6)}`;

  for (const size of SIZES) {
    const data = variants.get(size);
    if (!data) throw new Error(`Missing variant ${size}`);
    await uploadToB2(`${base}-${size}.webp`, data);
  }

  // Extract dimensions from the 1200 variant header (WebP RIFF)
  const main = variants.get(1200)!;
  const { width, height } = readWebpDimensions(main);

  return { file: base, width, height };
}

function readWebpDimensions(buf: ArrayBuffer): { width: number; height: number } {
  const view = new DataView(buf);
  // WebP files start with RIFF....WEBP, then VP8 or VP8L or VP8X chunk
  if (buf.byteLength < 30) return { width: 0, height: 0 };
  const fourcc = String.fromCharCode(view.getUint8(12), view.getUint8(13), view.getUint8(14), view.getUint8(15));
  if (fourcc === "VP8 ") {
    // Lossy: frame header at offset 23 (after 10-byte chunk header + 3-byte frame tag)
    const w = view.getUint16(26, true) & 0x3fff;
    const h = view.getUint16(28, true) & 0x3fff;
    return { width: w, height: h };
  }
  if (fourcc === "VP8L") {
    // Lossless: 1-byte signature + 4 bytes contain width-1 (14 bits) and height-1 (14 bits)
    const bits = view.getUint32(21, true);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (fourcc === "VP8X") {
    // Extended: canvas size at offset 24 (3 bytes each, little-endian, +1)
    const w = (view.getUint8(24) | (view.getUint8(25) << 8) | (view.getUint8(26) << 16)) + 1;
    const h = (view.getUint8(27) | (view.getUint8(28) << 8) | (view.getUint8(29) << 16)) + 1;
    return { width: w, height: h };
  }
  return { width: 0, height: 0 };
}

export async function deleteImageFiles(base: string) {
  if (!/^[a-z0-9-]+$/.test(base)) return;
  if (!b2Configured()) return;
  const sizes = imageWidths(base);
  await Promise.all(sizes.map((s) => deleteFromB2(`${base}-${s}.webp`)));
}
