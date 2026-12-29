import { useEffect, useState } from "react";
import { api } from "./api.ts";
import type { WorkspaceOrder } from "../../../shared/workspace.ts";
import type { Funds } from "../../../shared/funds.ts";
import type { PaymentActivity } from "../../../shared/payments.ts";

export type ProjectRow = {
  id: string;
  title: string;
  provider: string;
  client: string;
  resolver: string;
  order?: WorkspaceOrder &
    Funds & { config: WorkspaceOrder["config"] & { token: string } };
  activity?: PaymentActivity[];
  activityAvailable?: boolean;
  unavailable?: boolean;
};
export function useProjects(wallet: string, refresh: number) {
  const [result, setResult] = useState<{
    wallet: string;
    rows: ProjectRow[];
    syncedAt: string;
    loading: boolean;
    failure: string;
  }>({ wallet: "", rows: [], syncedAt: "", loading: false, failure: "" });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!wallet) return;
    const focus = () => setRevision((n) => n + 1);
    window.addEventListener("focus", focus);
    return () => window.removeEventListener("focus", focus);
  }, [wallet]);
  useEffect(() => {
    const controller = new AbortController();
    let live = true;
    if (!wallet) {
      setResult({
        wallet: "",
        rows: [],
        syncedAt: "",
        loading: false,
        failure: "",
      });
      return;
    }
    setResult((old) => ({
      wallet,
      rows: old.wallet === wallet ? old.rows : [],
      syncedAt: old.wallet === wallet ? old.syncedAt : "",
      loading: true,
      failure: "",
    }));
    api("/orders", undefined, { signal: controller.signal })
      .then(async (list: ProjectRow[]) => {
        const rows = await Promise.all(
          list.map(async (row) => {
            try {
              const data = await api("/orders/" + row.id, undefined, {
                signal: controller.signal,
              });
              return {
                ...row,
                order: data.order,
                activity: Array.isArray(data.detail?.links)
                  ? data.detail.links
                  : [],
                activityAvailable: Array.isArray(data.detail?.links),
              } as ProjectRow;
            } catch {
              return { ...row, unavailable: true };
            }
          }),
        );
        if (live)
          setResult({
            wallet,
            rows,
            syncedAt: new Date().toLocaleString(),
            loading: false,
            failure: "",
          });
      })
      .catch((e) => {
        if (live)
          setResult((old) => ({ ...old, loading: false, failure: e.message }));
      });
    return () => {
      live = false;
      controller.abort();
    };
  }, [wallet, refresh, revision]);
  const current = result.wallet === wallet;
  return {
    rows: current ? result.rows : [],
    syncedAt: current ? result.syncedAt : "",
    loading: !!wallet && (!current || result.loading),
    failure: current ? result.failure : "",
  };
}
