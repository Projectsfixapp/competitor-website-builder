// Object storage for user-uploaded logos/images and AI-generated fallback
// images, backed by Cloudflare R2 (S3-compatible). The bucket is expected to
// be configured for public read access (R2 "Public Development URL" or a
// custom domain) — uploaded assets end up embedded in generated HTML and need
// to stay reachable indefinitely without signed-URL expiry.

import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import crypto from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { ENV } from "./_core/env";

/**
 * Lokaler Fallback, wenn R2 nicht vollständig eingerichtet ist (z. B. Testinstanz/Pitch):
 * Dateien landen in UPLOAD_DIR und werden von der App unter /uploads/<datei> ausgeliefert
 * (server/uploadsRoute.ts). Befund 28.11.2026: ohne R2 brach jedes Projekt mit Logo/Bildern ab.
 */
export const UPLOAD_DIR = process.env.UPLOAD_DIR || path.resolve(process.cwd(), "uploads");

/** Nur Rasterformate. Kein SVG (kann Skripte enthalten). */
export const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

export function isR2Configured(): boolean {
  return Boolean(
    ENV.r2AccountId && ENV.r2AccessKeyId && ENV.r2SecretAccessKey && ENV.r2BucketName && ENV.r2PublicUrlBase
  );
}

function publicAppBase(): string {
  const base = (process.env.PUBLIC_APP_URL ?? "").trim().replace(/\/+$/, "");
  if (!/^https:\/\//i.test(base)) {
    throw new Error("Speicher nicht eingerichtet: R2 oder PUBLIC_APP_URL (https) setzen.");
  }
  return base;
}

async function localPut(data: Buffer | Uint8Array, contentType: string): Promise<{ key: string; url: string }> {
  const ext = ALLOWED_IMAGE_TYPES[contentType];
  if (!ext) throw new Error("Nur PNG, JPEG, WebP, GIF oder AVIF können hochgeladen werden.");
  const base = publicAppBase();
  const key = `${crypto.randomUUID().replace(/-/g, "")}.${ext}`;
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, key), data, { flag: "wx" });
  return { key, url: `${base}/uploads/${key}` };
}

let _client: S3Client | null = null;

function getClient(): S3Client {
  if (_client) return _client;
  if (!ENV.r2AccountId || !ENV.r2AccessKeyId || !ENV.r2SecretAccessKey) {
    throw new Error(
      "Storage nicht konfiguriert: R2_ACCOUNT_ID/R2_ACCESS_KEY_ID/R2_SECRET_ACCESS_KEY setzen."
    );
  }
  _client = new S3Client({
    region: "auto",
    endpoint: `https://${ENV.r2AccountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: ENV.r2AccessKeyId,
      secretAccessKey: ENV.r2SecretAccessKey,
    },
  });
  return _client;
}

function appendHashSuffix(relKey: string): string {
  const hash = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  const lastDot = relKey.lastIndexOf(".");
  if (lastDot === -1) return `${relKey}_${hash}`;
  return `${relKey.slice(0, lastDot)}_${hash}${relKey.slice(lastDot)}`;
}

export async function storagePut(
  relKey: string,
  data: Buffer | Uint8Array,
  contentType = "application/octet-stream"
): Promise<{ key: string; url: string }> {
  if (!isR2Configured()) {
    return localPut(data, contentType);
  }
  if (!ENV.r2BucketName) {
    throw new Error("Storage nicht konfiguriert: R2_BUCKET_NAME setzen.");
  }
  if (!ENV.r2PublicUrlBase) {
    throw new Error("Storage nicht konfiguriert: R2_PUBLIC_URL_BASE setzen.");
  }
  const key = appendHashSuffix(relKey.replace(/^\/+/, ""));

  await getClient().send(
    new PutObjectCommand({
      Bucket: ENV.r2BucketName,
      Key: key,
      Body: data,
      ContentType: contentType,
    })
  );

  return { key, url: `${ENV.r2PublicUrlBase.replace(/\/+$/, "")}/${key}` };
}

const MAX_UPLOAD_DATA_URL_LENGTH = 8 * 1024 * 1024; // ~6MB binary as base64

export interface UploadedImageInput {
  dataUrl: string;
  mimeType: string;
}

export function validateUploadImage(image: UploadedImageInput): void {
  if (!ALLOWED_IMAGE_TYPES[image.mimeType]) {
    throw new Error("Nur PNG, JPEG, WebP, GIF oder AVIF können hochgeladen werden.");
  }
  if (!image.dataUrl.startsWith(`data:${image.mimeType};`)) {
    throw new Error("Ungültiges Bildformat.");
  }
  if (!image.dataUrl.startsWith("data:image/")) {
    throw new Error("Ungültiges Bildformat.");
  }
  if (image.dataUrl.length > MAX_UPLOAD_DATA_URL_LENGTH) {
    throw new Error("Die Datei ist zu groß (max. ca. 6 MB).");
  }
}

/** Decodes a `data:<mime>;base64,<...>` URL and uploads it under `folder/`. */
export async function uploadDataUrl(
  folder: "logos" | "images",
  image: UploadedImageInput
): Promise<string> {
  validateUploadImage(image);
  const base64 = image.dataUrl.slice(image.dataUrl.indexOf(",") + 1);
  const buffer = Buffer.from(base64, "base64");
  const ext = ALLOWED_IMAGE_TYPES[image.mimeType] ?? "png";
  const { url } = await storagePut(`${folder}/${Date.now()}.${ext}`, buffer, image.mimeType);
  return url;
}
