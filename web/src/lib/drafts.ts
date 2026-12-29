import { useEffect, useState } from "react";
import {
  DraftRepository,
  draftKey,
  type ProjectDraft,
} from "../../../shared/project-drafts.ts";
export const drafts = new DraftRepository();
export function useDraftIndex(owner: string) {
  const read = () => {
    try {
      return { owner, records: drafts.read(owner).drafts, error: "" };
    } catch (e) {
      return {
        owner,
        records: [] as ProjectDraft[],
        error: (e as Error).message,
      };
    }
  };
  const [result, setResult] = useState(read);
  useEffect(() => {
    const refresh = () => setResult(read());
    const changed = (event: StorageEvent) => {
      if (event.key === draftKey(owner) || event.key === null) refresh();
    };
    refresh();
    window.addEventListener("accord:drafts-changed", refresh);
    window.addEventListener("storage", changed);
    return () => {
      window.removeEventListener("accord:drafts-changed", refresh);
      window.removeEventListener("storage", changed);
    };
  }, [owner]);
  return result.owner === owner ? result : { owner, records: [], error: "" };
}
export function downloadDraft(draft: ProjectDraft) {
  const link = document.createElement("a"),
    url = URL.createObjectURL(
      new Blob([JSON.stringify(draft, null, 2)], { type: "application/json" }),
    );
  link.href = url;
  link.download = `accordpay-draft-${draft.id}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
