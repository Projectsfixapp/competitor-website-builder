/**
 * P1-03: Vor jedem Überschreiben der gespeicherten Website wird die bisherige Fassung
 * als Revision gesichert. Die Ablauflogik ist von der Datenbank getrennt, damit sie
 * ohne MySQL testbar ist; `server/db.ts` liefert die Implementierung in einer Transaktion.
 */

export type RevisionReason = "generated" | "manual_edit" | "chat_revision" | "restore";

/** Ältere Revisionen werden je Projekt verworfen, damit longtext-Kopien nicht unbegrenzt wachsen. */
export const MAX_REVISIONS_PER_PROJECT = 20;

export interface WebsiteSnapshot {
  htmlContent: string;
  configJson: Record<string, unknown> | null;
}

/** Datenzugriff innerhalb EINER Transaktion. */
export interface RevisionStore {
  getCurrent(projectId: number): Promise<WebsiteSnapshot | undefined>;
  insertRevision(projectId: number, snapshot: WebsiteSnapshot, replacedBy: RevisionReason): Promise<void>;
  writeCurrent(projectId: number, next: WebsiteSnapshot, exists: boolean): Promise<void>;
  pruneRevisions(projectId: number, keep: number): Promise<void>;
}

export interface SaveResult {
  /** true, wenn eine Vorversion gesichert wurde. */
  revisionSaved: boolean;
  /** false, wenn der Inhalt identisch war und nichts geschrieben wurde. */
  changed: boolean;
}

export async function saveWebsiteWithRevision(
  store: RevisionStore,
  projectId: number,
  next: WebsiteSnapshot,
  reason: RevisionReason
): Promise<SaveResult> {
  const current = await store.getCurrent(projectId);

  if (current && current.htmlContent === next.htmlContent && sameJson(current.configJson, next.configJson)) {
    return { revisionSaved: false, changed: false };
  }

  if (current) {
    await store.insertRevision(projectId, current, reason);
  }
  await store.writeCurrent(projectId, next, current !== undefined);
  if (current) {
    await store.pruneRevisions(projectId, MAX_REVISIONS_PER_PROJECT);
  }
  return { revisionSaved: current !== undefined, changed: true };
}

function sameJson(a: Record<string, unknown> | null, b: Record<string, unknown> | null): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}
