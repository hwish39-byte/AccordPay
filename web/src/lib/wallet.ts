// ESM caches this module after the first explicit wallet action.
export const loadWallet = () => import("@stellar/freighter-api");
