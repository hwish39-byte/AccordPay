import {
  Address,
  TransactionBuilder,
  scValToNative,
} from "@stellar/stellar-sdk";
import { NETWORK, json } from "../shared/chain.ts";
export function confirmedInvocation(result: any): {
  source: string;
  id: string;
  method: string;
  args: any[];
} {
  if (result.status !== "SUCCESS") throw Error("Transaction not confirmed");
  const envelope = TransactionBuilder.fromXDR(result.envelopeXdr, NETWORK);
  if (!("source" in envelope) || envelope.operations.length !== 1)
    throw Error("Unexpected transaction");
  const op = envelope.operations[0];
  if (op.type !== "invokeHostFunction")
    throw Error("Expected contract transaction");
  if (op.func.type === "hostFunctionTypeInvokeContract") {
    const v = op.func.value;
    return {
      source: op.source || envelope.source,
      id: Address.fromScAddress(v.contractAddress).toString(),
      method: v.functionName.toString(),
      args: v.args.map((a) => json(scValToNative(a))),
    };
  }
  return {
    source: op.source || envelope.source,
    id: result.returnValue ? json(scValToNative(result.returnValue)) : null,
    method: "deploy",
    args: [],
  };
}
