import { useRef, useState } from "react";
export type MaterialKind = "delivery" | "dispute" | "decision";
export type MaterialDraft = {
  desc: string;
  links: string;
  commit: string;
  allocation: string;
};
const blank = (): MaterialDraft => ({
  desc: "",
  links: "",
  commit: "",
  allocation: "",
});
export const agreementKey = (wallet: string, id: string, hash: string) =>
  JSON.stringify([wallet, id, hash]);
export const materialKey = (
  wallet: string,
  id: string,
  stage: number | undefined,
  kind: MaterialKind,
) => JSON.stringify([wallet, id, stage, kind]);

// Private drafts stay in this mounted Order component's memory, never localStorage.
// Selection is synchronous with props, so a new context cannot render an old draft.
export function useMaterialDraft(key: string) {
  const drafts = useRef(new Map<string, MaterialDraft>());
  const [, render] = useState(0);
  const draft = drafts.current.get(key) || blank();
  const update = (field: keyof MaterialDraft, value: string) => {
    drafts.current.set(key, {
      ...(drafts.current.get(key) || blank()),
      [field]: value,
    });
    render((n) => n + 1);
  };
  const clear = (target = key) => {
    drafts.current.delete(target);
    render((n) => n + 1);
  };
  return { draft, update, clear };
}
