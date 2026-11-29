/**
 * Liefert lokal gespeicherte Uploads aus (Fallback ohne R2, siehe server/storage.ts).
 * Nur exakt die vom Server erzeugten Dateinamen (32 Hex + erlaubte Endung) — kein Traversal möglich.
 */
import type { Express, Request, Response } from "express";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { ALLOWED_IMAGE_TYPES, UPLOAD_DIR } from "./storage";

const EXT_TO_TYPE: Record<string, string> = Object.fromEntries(
  Object.entries(ALLOWED_IMAGE_TYPES).map(([type, ext]) => [ext, type])
);
export const UPLOAD_NAME = /^([0-9a-f]{32})\.(png|jpg|webp|gif|avif)$/;

export async function handleUpload(req: Request, res: Response): Promise<void> {
  const name = String(req.params.file ?? "");
  const m = UPLOAD_NAME.exec(name);
  if (!m) {
    res.status(404).end();
    return;
  }
  const file = path.join(UPLOAD_DIR, name);
  try {
    const info = await stat(file);
    if (!info.isFile()) throw new Error("kein File");
  } catch {
    res.status(404).end();
    return;
  }
  res.setHeader("Content-Type", EXT_TO_TYPE[m[2]!]!);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Security-Policy", "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'");
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  createReadStream(file).pipe(res);
}

export function registerUploadsRoute(app: Express): void {
  app.get("/uploads/:file", (req, res) => {
    void handleUpload(req, res);
  });
}
