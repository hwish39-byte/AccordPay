export type PortalTab =
  "overview" | "milestones" | "agreement" | "activity" | "dispute";
export const portalTabs: PortalTab[] = [
  "overview",
  "milestones",
  "agreement",
  "activity",
  "dispute",
];
export function projectPath(id: string, tab: PortalTab = "overview") {
  return `/app/projects/${id}${tab === "overview" ? "" : "/" + tab}`;
}
export function resolveRoute(path: string) {
  if (path === "/app") return { kind: "overview" as const };
  if (path === "/app/payments") return { kind: "payments" as const };
  if (["/projects", "/app/projects"].includes(path))
    return { kind: "projects" as const };
  if (["/create", "/app/projects/new"].includes(path))
    return { kind: "create" as const };
  if (path === "/app/templates") return { kind: "templates" as const };
  if (path === "/app/drafts") return { kind: "drafts" as const };
  const draft = path.match(/^\/app\/drafts\/([a-zA-Z0-9_-]{1,80})$/);
  if (draft) return { kind: "draft" as const, draftId: draft[1] };
  const share = path.match(/^\/app\/projects\/([^/]+)\/share$/);
  if (share) return { kind: "share" as const, id: share[1] };
  const match = path.match(
    /^\/(?:orders|app\/projects)\/([^/]+)(?:\/(confirm|overview|milestones|agreement|activity|dispute))?$/,
  );
  if (match)
    return {
      kind: "order" as const,
      id: match[1],
      confirming: match[2] === "confirm",
      tab: (match[2] === "confirm"
        ? "agreement"
        : match[2] || "overview") as PortalTab,
    };
  if (["/", "/demo", "/verify"].includes(path))
    return { kind: "public" as const };
  return { kind: "missing" as const };
}
