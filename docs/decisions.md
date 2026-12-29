# Decisions

> Historical decision log. Entries below retain their original sequence. The normal Chrome/Varial browser path was completed later; current routes, recovery and delivery status are in [architecture](architecture.md) and [current verification](verification-index.md).

- Original docs/MVP-PRD.md was already the complete requirement baseline; preserved byte-for-byte. Empty repository, no applicable AGENTS.md, no existing service found.
- Vite/React/TypeScript + Express + Node 24 built-in SQLite. SQLite lives in ignored work/, requires a persistent writable volume and one API instance. No private keys in the API.
- Atomic Soroban __constructor is the semantic initialize interface. No externally callable initialize or upgrade method. Provider authorization and source-based contract derivation prevent takeover.
- Soroban SDK 23.5.3 with Rust 1.88; pin ed25519-dalek 2.2 in lockfile to avoid SDK 23 host's overly broad dependency selecting incompatible 3.0. This is interoperability pinning, no cryptographic changes.
- Contract WASM is compiled for exactly one DemoUSD SAC address via ACCORDPAY_TOKEN, and validates the Testnet network ID. Fast mode has exactly 120s delivery, 60s review, 30s grace. Normal offer expiry is at most 48 hours after initialization; all other PRD normal bounds enforced.
- Instance storage holds initialization and full order. Instance and code share TTL extension through instance extend_ttl. Archival never creates a new order; simulate/restore before continuing. No temporary funds storage.
- Snapshot encoding v1: UTF-8 JSON, recursively sorted ASCII keys, NFC text, LF newlines, no JS numeric values (canonical unsigned decimal strings for amount/time), SHA-256 lowercase hex. Snapshot bodies are immutable and access controlled. Link contents/quality are outside hash guarantees.
- Extra direct transfers are stranded surplus and do not enter the ledger. No admin withdrawal or resolver fallback.
- Freighter API 6.0.2 retained for compatibility with installed extensions; upstream marks it deprecated in favor of Varial. Actual browser validation must be reported separately.

- Complete browser signing cannot be claimed: the actual in-app browser explicitly reported no Freighter extension. Read-only four-order browser checks and draft checks succeeded; extension login, account/network switching, refusal, and funds signature paths remain in the manual verification checklist.
- The delivered code version is a content manifest because the repository initially had an unborn main branch. The actual deployed artifact's source+Cargo.lock hash and WASM hash are recorded, and a final local rebuild matched the deployed WASM byte-for-byte. No Git hash or published repository was invented.
- A clone can inspect current public deployments without private keys. `deploy --fresh` explicitly archives prior manifests and generates independent Testnet keys/asset/orders; default deployment refuses mismatching local identities. Interrupted funds paths require inspecting the original hash, not automatic replay.
- API confirmation association validates actual successful transaction envelopes and hashes. Chain success remains success if SQLite sync fails; UI reports recovery needs and the order can be restored from its immutable snapshot and chain state.

- Follow-up: user deferred wallet installation, role import and signatures for later manual operation. No browser transaction is marked verified from the preparation checks. New normal/dispute browser orders use ordinary 1-day delivery / 24-hour review windows for manual role switching; timeout/overdue orders retain immutable fast 120/60/30 settings. Existing contracts are unchanged.
