// Public Testnet metadata and enum decoding do not require the Stellar SDK.
export const NETWORK = "Test SDF Network ; September 2015";
export const RPC = "https://soroban-testnet.stellar.org";
export const state = (o: any): string => (Array.isArray(o) ? o[0] : o);
