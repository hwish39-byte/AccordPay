// All arguments and results are integer stroops. The reserve comes from the live ledger header.
export function availableXlm(
  balance: bigint,
  baseReserve: bigint,
  subentries: number,
  sponsored: number,
  sponsoring: number,
  sellingLiabilities: bigint,
) {
  return (
    balance -
    baseReserve * BigInt(2 + subentries + sponsoring - sponsored) -
    sellingLiabilities
  );
}
export function requireAvailableFee(available: bigint, fee: bigint) {
  if (available < fee)
    throw Error(
      "Insufficient spendable Testnet XLM for the maximum transaction fee; keep account reserves and top up with Friendbot.",
    );
}
