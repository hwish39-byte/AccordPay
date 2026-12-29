import { workspaceState } from "../../../shared/workspace.ts";
import { state } from "../../../shared/network.ts";
export const short = (s: string) =>
  s ? `${s.slice(0, 7)}…${s.slice(-6)}` : "—";
export const time = (s: any) =>
  s && s !== "0"
    ? new Date(Number(s) * 1000).toLocaleString() +
      " / " +
      new Date(Number(s) * 1000).toISOString()
    : "Not started";
export const txLink = (h: string) =>
  `https://stellar.expert/explorer/testnet/tx/${h}`;
export const viewStatus = (o: any) =>
  state(o.status) === "Published" &&
  Math.floor(Date.now() / 1000) > Number(o.config.offer_expires_at)
    ? "Expired"
    : state(o.status);
export function nextAction(o: any, wallet: string) {
  const context = workspaceState(o, wallet, Math.floor(Date.now() / 1000));
  return context.tasks.some((task) => task.kind === "withdraw")
    ? context.next + " Assigned funds are ready to withdraw."
    : context.next;
}
