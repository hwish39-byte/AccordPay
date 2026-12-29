# AccordPay demo evidence

This video documents a real two-milestone Stellar Testnet order. DemoUSD is a test asset with no real dollar backing or redemption value.

Contract `CAFLM6QDSPR36ER3PQ7QGD6RRQFIBVZOTUN3MSEQIVL6A5RI6JTJDBIR`

The original recording was edited to shorten waits. The footage retains key application actions and confirmation states. Wallet owners performed signatures. Wallet balances and the actual contract token balance were also checked independently through read-only RPC calls.

| Check | Verified result |
| --- | --- |
| Order | Completed |
| Deposited | 20 DemoUSD |
| Provider withdrawn | 20 DemoUSD |
| Locked and pending | 0 |
| Actual escrow token balance | 0 |
| Provider wallet | 64 before withdrawal, 84 after |
| Client wallet after funding | 9,916 DemoUSD |

| Action | Ledger | Transaction |
| --- | --- | --- |
| deploy | 6501796 | [19c858602058b22b7fbc8a2ab25f20778f710699f2f1c798e6fb8db07314d1a6](https://stellar.expert/explorer/testnet/tx/19c858602058b22b7fbc8a2ab25f20778f710699f2f1c798e6fb8db07314d1a6) |
| fund | 6501856 | [eeecc9db8d18fc34ab955976eddead69588a18d59331b5760394f7f1448dfff8](https://stellar.expert/explorer/testnet/tx/eeecc9db8d18fc34ab955976eddead69588a18d59331b5760394f7f1448dfff8) |
| deliver_1 | 6501907 | [946a37b9b09025ba6cff7659188efe86f3cb72c8af20b698f31b7cf6f602a2f5](https://stellar.expert/explorer/testnet/tx/946a37b9b09025ba6cff7659188efe86f3cb72c8af20b698f31b7cf6f602a2f5) |
| approve_1 | 6501943 | [1374f179bf24022743571e2146d27db047ab2a1345d43f6cccec159ad17ca910](https://stellar.expert/explorer/testnet/tx/1374f179bf24022743571e2146d27db047ab2a1345d43f6cccec159ad17ca910) |
| deliver_2 | 6501984 | [d6cab0cef3dd5f6882baf853b6ce6cdfe1d457426dc237344086ba5533f23c21](https://stellar.expert/explorer/testnet/tx/d6cab0cef3dd5f6882baf853b6ce6cdfe1d457426dc237344086ba5533f23c21) |
| approve_2 | 6502015 | [a5599fe180c1c63d84cd2d2bd7a79adf5b62e9ed643a49394360555bc4a1d34e](https://stellar.expert/explorer/testnet/tx/a5599fe180c1c63d84cd2d2bd7a79adf5b62e9ed643a49394360555bc4a1d34e) |
| withdraw | 6502052 | [3f962684ca39e61e0165025d88a9fb9353145f84bb35f429be65d92e2d3bf465](https://stellar.expert/explorer/testnet/tx/3f962684ca39e61e0165025d88a9fb9353145f84bb35f429be65d92e2d3bf465) |

All seven transaction lookups returned SUCCESS. The verification report records the exact read time.
