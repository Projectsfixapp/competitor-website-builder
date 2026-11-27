// Ticket P1-03: Vorversion wird vor jedem Überschreiben gesichert.
import { describe, expect, it } from "vitest";
import {
  MAX_REVISIONS_PER_PROJECT,
  saveWebsiteWithRevision,
  type RevisionReason,
  type RevisionStore,
  type WebsiteSnapshot,
} from "./revisions";

function fakeStore(initial?: WebsiteSnapshot) {
  let current = initial;
  const revisions: Array<{ snapshot: WebsiteSnapshot; replacedBy: RevisionReason }> = [];
  const calls: string[] = [];
  const store: RevisionStore = {
    async getCurrent() {
      calls.push("get");
      return current;
    },
    async insertRevision(_id, snapshot, replacedBy) {
      calls.push("insert");
      revisions.push({ snapshot, replacedBy });
    },
    async writeCurrent(_id, next, exists) {
      calls.push(exists ? "update" : "create");
      current = next;
    },
    async pruneRevisions(_id, keep) {
      calls.push(`prune:${keep}`);
      while (revisions.length > keep) revisions.shift();
    },
  };
  return { store, revisions, calls, current: () => current };
}

const V1 = { htmlContent: "<!DOCTYPE html><html><body>v1</body></html>", configJson: { a: 1 } };
const V2 = { htmlContent: "<!DOCTYPE html><html><body>v2</body></html>", configJson: { a: 2 } };

describe("saveWebsiteWithRevision", () => {
  it("erste Generierung: keine Revision, Datensatz wird angelegt", async () => {
    const f = fakeStore();
    const r = await saveWebsiteWithRevision(f.store, 1, V1, "generated");
    expect(r).toEqual({ revisionSaved: false, changed: true });
    expect(f.calls).toEqual(["get", "create"]);
    expect(f.current()).toEqual(V1);
  });

  it("sichert die Vorversion VOR dem Überschreiben, mit Grund", async () => {
    const f = fakeStore(V1);
    const r = await saveWebsiteWithRevision(f.store, 1, V2, "chat_revision");
    expect(r).toEqual({ revisionSaved: true, changed: true });
    expect(f.calls.slice(0, 3)).toEqual(["get", "insert", "update"]);
    expect(f.revisions).toEqual([{ snapshot: V1, replacedBy: "chat_revision" }]);
    expect(f.current()).toEqual(V2);
  });

  it("schreibt nichts bei identischem Inhalt (keine Revisionsflut)", async () => {
    const f = fakeStore(V1);
    const r = await saveWebsiteWithRevision(f.store, 1, { ...V1, configJson: { a: 1 } }, "manual_edit");
    expect(r).toEqual({ revisionSaved: false, changed: false });
    expect(f.calls).toEqual(["get"]);
  });

  it("begrenzt die Revisionen je Projekt", async () => {
    const f = fakeStore(V1);
    for (let i = 0; i < MAX_REVISIONS_PER_PROJECT + 5; i++) {
      await saveWebsiteWithRevision(f.store, 1, { htmlContent: `<html>${i}</html>`, configJson: null }, "manual_edit");
    }
    expect(f.revisions).toHaveLength(MAX_REVISIONS_PER_PROJECT);
    expect(f.calls).toContain(`prune:${MAX_REVISIONS_PER_PROJECT}`);
  });

  it("schreibt nicht, wenn das Sichern der Vorversion fehlschlägt", async () => {
    const f = fakeStore(V1);
    f.store.insertRevision = async () => {
      throw new Error("DB weg");
    };
    await expect(saveWebsiteWithRevision(f.store, 1, V2, "chat_revision")).rejects.toThrow("DB weg");
    expect(f.current()).toEqual(V1);
  });
});
