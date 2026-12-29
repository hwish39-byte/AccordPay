import { integer, units } from "./amounts.ts";

export type DraftData = {
  title: string;
  client: string;
  scope: string;
  exclusions: string;
  deliverables: string;
  fast: boolean;
  review: string;
  offer: string;
  stages: {
    name: string;
    amount: string;
    duration: string;
    checklist: string;
  }[];
};
export type ProjectDraft = {
  id: string;
  owner: string;
  data: DraftData;
  step: number;
  updatedAt: string;
  revision: number;
  publication?: {
    state: "publishing" | "published";
    termsHash: string;
    tx?: string;
    contract?: string;
  };
};
type StorageLike = Pick<Storage, "getItem" | "setItem">;
export const draftIdValid = (id: unknown): id is string =>
  typeof id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(id);
export const draftOwner = (wallet: string) => wallet || "local";
export function draftKey(owner: string) {
  if (owner !== "local" && !/^G[A-Z2-7]{55}$/.test(owner))
    throw Error("Invalid draft owner");
  return "accord.project-drafts.v1:" + owner;
}
export const blankDraft = (): DraftData => ({
  title: "",
  client: "",
  scope: "",
  exclusions: "",
  deliverables: "",
  fast: false,
  review: "72",
  offer: "48",
  stages: [{ name: "", amount: "", duration: "7", checklist: "" }],
});
const text = (v: unknown) => typeof v === "string" && v.length <= 100000;
export function validDraftData(d: any): d is DraftData {
  return (
    !!d &&
    [
      "title",
      "client",
      "scope",
      "exclusions",
      "deliverables",
      "review",
      "offer",
    ].every((k) => text(d[k])) &&
    typeof d.fast === "boolean" &&
    Array.isArray(d.stages) &&
    d.stages.length >= 1 &&
    d.stages.length <= 3 &&
    d.stages.every(
      (s: any) =>
        s &&
        ["name", "amount", "duration", "checklist"].every((k) => text(s[k])),
    )
  );
}
export function seconds(
  value: string,
  min: number,
  max: number,
  scale: number,
  label: string,
) {
  const n = Number(value),
    result = n * scale;
  if (
    !/^\d+(\.\d+)?$/.test(value) ||
    n < min ||
    n > max ||
    !Number.isSafeInteger(result) ||
    result <= 0
  )
    throw Error(label);
  return String(result);
}
export function validateDraftStep(d: DraftData, step: number) {
  if (!validDraftData(d)) throw Error("Draft format is invalid");
  if (
    step === 1 &&
    [d.title, d.scope, d.exclusions, d.deliverables].some((s) => !s.trim())
  )
    throw Error(
      "Complete the project name, included work, exclusions and deliverables",
    );
  if (step === 2) {
    let total = 0n;
    for (const s of d.stages) {
      if (!s.name.trim() || !s.checklist.trim())
        throw Error("Give each milestone a name and an acceptance checklist");
      const amount = integer(units(s.amount));
      if (amount <= 0n) throw Error("Each milestone needs a positive amount");
      total += amount;
      integer(total.toString());
      if (!d.fast)
        seconds(
          s.duration,
          1,
          30,
          86400,
          "Delivery must be 1–30 days with exact seconds",
        );
    }
  }
  if (step === 3) {
    seconds(
      d.offer,
      0,
      48,
      3600,
      "Offer validity must be positive and at most 48 hours",
    );
    if (!d.fast)
      seconds(
        d.review,
        24,
        168,
        3600,
        "Review must be 24–168 hours with exact seconds",
      );
  }
}
type DraftIndex = { version: 1; owner: string; drafts: ProjectDraft[] };
export class DraftRepository {
  constructor(private storage: () => StorageLike = () => localStorage) {}
  read(owner: string): { drafts: ProjectDraft[]; raw: string | null } {
    const raw = this.storage().getItem(draftKey(owner));
    if (raw === null) return { drafts: [], raw };
    const v = JSON.parse(raw);
    if (
      v?.version !== 1 ||
      v.owner !== owner ||
      !Array.isArray(v.drafts) ||
      v.drafts.length > 200 ||
      v.drafts.some(
        (d: any) =>
          !draftIdValid(d?.id) ||
          d.owner !== owner ||
          !validDraftData(d.data) ||
          !Number.isInteger(d.step) ||
          d.step < 1 ||
          d.step > 4 ||
          !Number.isSafeInteger(d.revision) ||
          d.revision < 1 ||
          typeof d.updatedAt !== "string" ||
          !Number.isFinite(Date.parse(d.updatedAt)) ||
          (d.publication &&
            (!["publishing", "published"].includes(d.publication.state) ||
              !/^[a-f0-9]{64}$/.test(d.publication.termsHash) ||
              (d.publication.tx && !/^[a-f0-9]{64}$/.test(d.publication.tx)) ||
              (d.publication.contract &&
                !/^C[A-Z2-7]{55}$/.test(d.publication.contract)) ||
              (d.publication.state === "published" &&
                !d.publication.contract))),
      ) ||
      new Set(v.drafts.map((d: ProjectDraft) => d.id)).size !== v.drafts.length
    )
      throw Error(
        "Saved drafts are malformed or unsupported. Original storage was left untouched.",
      );
    return { drafts: v.drafts, raw };
  }
  private write(
    owner: string,
    drafts: ProjectDraft[],
    expected: string | null,
  ) {
    const s = this.storage(),
      key = draftKey(owner);
    if (s.getItem(key) !== expected)
      throw Error(
        "Drafts changed in another tab. Export your edits, then reload the saved draft.",
      );
    const raw = JSON.stringify({
      version: 1,
      owner,
      drafts,
    } satisfies DraftIndex);
    s.setItem(key, raw);
    if (s.getItem(key) !== raw)
      throw Error("Draft storage could not be verified");
    if (typeof window !== "undefined")
      window.dispatchEvent(new Event("accord:drafts-changed"));
    return raw;
  }
  create(
    owner: string,
    data: DraftData,
    step = 1,
    id: string = crypto.randomUUID(),
  ): ProjectDraft {
    if (
      !validDraftData(data) ||
      !draftIdValid(id) ||
      !Number.isInteger(step) ||
      step < 1 ||
      step > 4
    )
      throw Error("Invalid draft");
    const index = this.read(owner);
    if (index.drafts.length >= 200)
      throw Error(
        "This device has reached 200 drafts for this identity. Remove an unused draft first.",
      );
    if (index.drafts.some((d) => d.id === id))
      throw Error("Draft already exists");
    const draft: ProjectDraft = {
      id,
      owner,
      data: structuredClone(data),
      step,
      revision: 1,
      updatedAt: new Date().toISOString(),
    };
    this.write(owner, [...index.drafts, draft], index.raw);
    return draft;
  }
  save(draft: ProjectDraft, expected: string | null) {
    const index = this.read(draft.owner),
      old = index.drafts.find((d) => d.id === draft.id);
    if (!old)
      throw Error(
        "The saved draft no longer exists. Export your edits before leaving.",
      );
    if (old.publication)
      throw Error(
        "This draft is locked by a publication. Check the original transaction.",
      );
    if (
      !validDraftData(draft.data) ||
      !Number.isInteger(draft.step) ||
      draft.step < 1 ||
      draft.step > 4
    )
      throw Error("Invalid draft");
    const next = {
      ...draft,
      publication: undefined,
      revision: old.revision + 1,
      updatedAt: new Date().toISOString(),
    };
    const raw = this.write(
      draft.owner,
      index.drafts.map((d) => (d.id === draft.id ? next : d)),
      expected,
    );
    return { draft: next, raw };
  }
  remove(owner: string, id: string) {
    const index = this.read(owner);
    if (
      index.drafts.find((d) => d.id === id)?.publication?.state === "publishing"
    )
      throw Error("Check the original publication before deleting this draft");
    this.write(
      owner,
      index.drafts.filter((d) => d.id !== id),
      index.raw,
    );
  }
  begin(owner: string, id: string, termsHash: string, expected: string | null) {
    if (owner === "local" || !/^[a-f0-9]{64}$/.test(termsHash))
      throw Error("Connect the draft owner before publishing");
    const index = this.read(owner),
      draft = index.drafts.find((d) => d.id === id);
    if (!draft || draft.publication)
      throw Error("This draft is missing or already has a publication");
    this.write(
      owner,
      index.drafts.map((d) =>
        d.id === id
          ? { ...d, publication: { state: "publishing" as const, termsHash } }
          : d,
      ),
      expected,
    );
  }
  publication(
    owner: string,
    id: string,
    hash: string,
    change: { tx?: string; contract?: string } | null,
  ) {
    const index = this.read(owner),
      draft = index.drafts.find((d) => d.id === id);
    if (!draft || draft.publication?.termsHash !== hash) return;
    if (draft.publication.state === "published") return;
    if (
      (change?.tx && !/^[a-f0-9]{64}$/.test(change.tx)) ||
      (change?.contract && !/^C[A-Z2-7]{55}$/.test(change.contract))
    )
      throw Error("Invalid publication receipt");
    this.write(
      owner,
      index.drafts.map((d) =>
        d.id === id
          ? {
              ...d,
              publication:
                change === null
                  ? undefined
                  : {
                      ...draft.publication!,
                      ...change,
                      state: change.contract
                        ? ("published" as const)
                        : ("publishing" as const),
                    },
              updatedAt: new Date().toISOString(),
            }
          : d,
      ),
      index.raw,
    );
  }
  importLegacy(owner: string) {
    const raw = this.storage().getItem("accord.draft");
    if (!raw) throw Error("No legacy draft was found on this device");
    const data = JSON.parse(raw);
    if (!validDraftData(data))
      throw Error(
        "The legacy draft format is invalid. Its original bytes were left untouched.",
      );
    return this.create(owner, data);
  }
}
