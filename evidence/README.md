# Testnet evidence index

All amounts below are DemoUSD test units, with 7 decimals. The first table and four original path sections describe script-executed transactions, independently re-queried as SUCCESS. Browser evidence is separately labeled below.

| Path             | Contract / live local page                                                                                                                        | Deposit | Provider received | Client received | Final locked / pending / token balance |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ----------------- | --------------- | -------------------------------------- |
| normal           | [CDOGCDWHH7PZRGYLGWAGBNXCEFLDEQYPLSKN77TOH37QBRAIFCUYUVYS](http://127.0.0.1:5173/orders/CDOGCDWHH7PZRGYLGWAGBNXCEFLDEQYPLSKN77TOH37QBRAIFCUYUVYS) | 20.0    | 20.0              | 0.0             | 0 / 0 / 0                              |
| review-timeout   | [CDEABP2LLR23V56UJZ46KL6EQCNZXDZZFLB7ZZRZMWXAVGFOZVT377OH](http://127.0.0.1:5173/orders/CDEABP2LLR23V56UJZ46KL6EQCNZXDZZFLB7ZZRZMWXAVGFOZVT377OH) | 10.0    | 10.0              | 0.0             | 0 / 0 / 0                              |
| delivery-overdue | [CD4JJ3DP2JT4D34REJOBBTEM2Q6LOID7F5EDGRAVEZSTJUTEZTJNV7YY](http://127.0.0.1:5173/orders/CD4JJ3DP2JT4D34REJOBBTEM2Q6LOID7F5EDGRAVEZSTJUTEZTJNV7YY) | 10.0    | 0.0               | 10.0            | 0 / 0 / 0                              |
| dispute          | [CAEOS74PSUHGVDPYP52L7OAPDB6YPIYKKD54VDDLU6M6WJD4QEOPJPBS](http://127.0.0.1:5173/orders/CAEOS74PSUHGVDPYP52L7OAPDB6YPIYKKD54VDDLU6M6WJD4QEOPJPBS) | 30.0    | 14.0              | 16.0            | 0 / 0 / 0                              |

## Deployment

- DemoUSD SAC: `CAZCQ7QUED6CPSJFQZJFMK3LAREJGYJUXNSTBOK3CHIVMSGOBVCCO7WD`; [explorer](https://stellar.expert/explorer/testnet/contract/CAZCQ7QUED6CPSJFQZJFMK3LAREJGYJUXNSTBOK3CHIVMSGOBVCCO7WD)
- Asset deployment: [1e27ccd9cb3aa68dca4166f69f69066ad1ad73637d5fa7c45eb2282118de0b44](https://stellar.expert/explorer/testnet/tx/1e27ccd9cb3aa68dca4166f69f69066ad1ad73637d5fa7c45eb2282118de0b44)
- WASM upload: [f6914f1d641d1cf214ebf2d422dba5db01fecde93816857ddebe690f0a287d78](https://stellar.expert/explorer/testnet/tx/f6914f1d641d1cf214ebf2d422dba5db01fecde93816857ddebe690f0a287d78)
- WASM SHA-256: `3245ea9f590a4fdaee8c9681aa7d50836b2fbfc3f854fac7287b28d3d5149133`
- Contract source + Cargo.lock SHA-256: `6b2794b10cbaf71885bb0856c71f5e6ff47f564e03863552fada289f44f58bde`
- Network: `Test SDF Network ; September 2015`

## normal

Contract: [CDOGCDWHH7PZRGYLGWAGBNXCEFLDEQYPLSKN77TOH37QBRAIFCUYUVYS](https://stellar.expert/explorer/testnet/contract/CDOGCDWHH7PZRGYLGWAGBNXCEFLDEQYPLSKN77TOH37QBRAIFCUYUVYS)

Deploy: [a02bda452f14485a939e2390949e104a7c940a12e314b545e50a07d9032d3c73](https://stellar.expert/explorer/testnet/tx/a02bda452f14485a939e2390949e104a7c940a12e314b545e50a07d9032d3c73)

| Role     | Operation       | Confirmed transaction                                                                                                                                                           |
| -------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| client   | fund            | [1481a179d96230d56b1307a70384bbd7b0abecc3f400f52a544c6fabf89c7573](https://stellar.expert/explorer/testnet/tx/1481a179d96230d56b1307a70384bbd7b0abecc3f400f52a544c6fabf89c7573) |
| provider | submit_delivery | [bd409cb70c23e557490456e41799fbff83014f3b8df411061f27e545f7d0d8c0](https://stellar.expert/explorer/testnet/tx/bd409cb70c23e557490456e41799fbff83014f3b8df411061f27e545f7d0d8c0) |
| client   | approve         | [a36f58fc17c85e9fdb408d48362dd8f5d41070e51f224dc4c896182f542ae2c1](https://stellar.expert/explorer/testnet/tx/a36f58fc17c85e9fdb408d48362dd8f5d41070e51f224dc4c896182f542ae2c1) |
| provider | submit_delivery | [05daa9337d93b239742f512d22f68d3c4b10a9da7655756f1691ea0ff286ff21](https://stellar.expert/explorer/testnet/tx/05daa9337d93b239742f512d22f68d3c4b10a9da7655756f1691ea0ff286ff21) |
| client   | approve         | [27e779f87d11517650accde4e20b0555d3e975275a37230c6f5072fe967f1324](https://stellar.expert/explorer/testnet/tx/27e779f87d11517650accde4e20b0555d3e975275a37230c6f5072fe967f1324) |
| provider | withdraw        | [9b2c9f6959fb8ed661962c92aa20746850ac6f68f4cac3f90e82fe5e19f8aa9b](https://stellar.expert/explorer/testnet/tx/9b2c9f6959fb8ed661962c92aa20746850ac6f68f4cac3f90e82fe5e19f8aa9b) |

## review-timeout

Contract: [CDEABP2LLR23V56UJZ46KL6EQCNZXDZZFLB7ZZRZMWXAVGFOZVT377OH](https://stellar.expert/explorer/testnet/contract/CDEABP2LLR23V56UJZ46KL6EQCNZXDZZFLB7ZZRZMWXAVGFOZVT377OH)

Deploy: [c55314edb848f5458ce913318289e1ca14b053505d5a5b4d076f70912c187dd6](https://stellar.expert/explorer/testnet/tx/c55314edb848f5458ce913318289e1ca14b053505d5a5b4d076f70912c187dd6)

| Role     | Operation           | Confirmed transaction                                                                                                                                                           |
| -------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| client   | fund                | [a3530c9b7a07461e27bd45ec638cd95706775b76a27c3822c3b47a73b598bcae](https://stellar.expert/explorer/testnet/tx/a3530c9b7a07461e27bd45ec638cd95706775b76a27c3822c3b47a73b598bcae) |
| provider | submit_delivery     | [a73504894114c58401b62a238f346f576b1781072f1d5560bddc0b289aec9618](https://stellar.expert/explorer/testnet/tx/a73504894114c58401b62a238f346f576b1781072f1d5560bddc0b289aec9618) |
| provider | settle_after_review | [f00394d3bdb583c9f87c12a4c531901409f3133d5448fe6bb7f4fbd846c94b35](https://stellar.expert/explorer/testnet/tx/f00394d3bdb583c9f87c12a4c531901409f3133d5448fe6bb7f4fbd846c94b35) |
| provider | withdraw            | [cbddb45d82a145aca675ee2c70eeaef46ac91a6782b97e11a17291740d2af105](https://stellar.expert/explorer/testnet/tx/cbddb45d82a145aca675ee2c70eeaef46ac91a6782b97e11a17291740d2af105) |

## delivery-overdue

Contract: [CD4JJ3DP2JT4D34REJOBBTEM2Q6LOID7F5EDGRAVEZSTJUTEZTJNV7YY](https://stellar.expert/explorer/testnet/contract/CD4JJ3DP2JT4D34REJOBBTEM2Q6LOID7F5EDGRAVEZSTJUTEZTJNV7YY)

Deploy: [05ff37ee88f3ebda168c5bdd201140b1ee8edb7dc8944d86386b60a52c5aa7fa](https://stellar.expert/explorer/testnet/tx/05ff37ee88f3ebda168c5bdd201140b1ee8edb7dc8944d86386b60a52c5aa7fa)

| Role   | Operation         | Confirmed transaction                                                                                                                                                           |
| ------ | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| client | fund              | [b8f2cd5c0e64f8088aea7266a3896b45f07508df60d2ce5286bf62dd962c3551](https://stellar.expert/explorer/testnet/tx/b8f2cd5c0e64f8088aea7266a3896b45f07508df60d2ce5286bf62dd962c3551) |
| client | terminate_overdue | [bc081dd24320c22a4b563ea58ebd13a4355b6e45eed2e5e2c59a03753651d5ef](https://stellar.expert/explorer/testnet/tx/bc081dd24320c22a4b563ea58ebd13a4355b6e45eed2e5e2c59a03753651d5ef) |
| client | withdraw          | [2c2a5d68263a3cbd1578069f1debd35ce7e53a3ca994b48d3f2f12ab49784f70](https://stellar.expert/explorer/testnet/tx/2c2a5d68263a3cbd1578069f1debd35ce7e53a3ca994b48d3f2f12ab49784f70) |

## dispute

Contract: [CAEOS74PSUHGVDPYP52L7OAPDB6YPIYKKD54VDDLU6M6WJD4QEOPJPBS](https://stellar.expert/explorer/testnet/contract/CAEOS74PSUHGVDPYP52L7OAPDB6YPIYKKD54VDDLU6M6WJD4QEOPJPBS)

Deploy: [da3c1411ac11d0353c785269f68ad0b31617e02893413fe77e4ddbf489ce8b42](https://stellar.expert/explorer/testnet/tx/da3c1411ac11d0353c785269f68ad0b31617e02893413fe77e4ddbf489ce8b42)

| Role     | Operation       | Confirmed transaction                                                                                                                                                           |
| -------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| client   | fund            | [b44c614af94dcee3d0b8f324dfa167b34536873229f4d38ee8dbf8f1b0df0247](https://stellar.expert/explorer/testnet/tx/b44c614af94dcee3d0b8f324dfa167b34536873229f4d38ee8dbf8f1b0df0247) |
| provider | submit_delivery | [602f998e97b6fb549f08e1ae357184b16a9a723674bd206a7f11aeee909da024](https://stellar.expert/explorer/testnet/tx/602f998e97b6fb549f08e1ae357184b16a9a723674bd206a7f11aeee909da024) |
| client   | approve         | [2a6892485e93517bf8659b9f7ce6baf225d335c2b3ceacdc1c57b0028dbc7ae7](https://stellar.expert/explorer/testnet/tx/2a6892485e93517bf8659b9f7ce6baf225d335c2b3ceacdc1c57b0028dbc7ae7) |
| client   | raise_dispute   | [3fe2c6c8cb6ca5e857184a4192abd945a9370abea510cf725d55b4886c4147f1](https://stellar.expert/explorer/testnet/tx/3fe2c6c8cb6ca5e857184a4192abd945a9370abea510cf725d55b4886c4147f1) |
| resolver | resolve_dispute | [cc0c3c8fd11f4b3bf165b93afbaed9c8aa9e839552a2e033b4f4f500998ec134](https://stellar.expert/explorer/testnet/tx/cc0c3c8fd11f4b3bf165b93afbaed9c8aa9e839552a2e033b4f4f500998ec134) |
| provider | withdraw        | [271ca701664d06385ad13785100fb603b6e690c3d83a8cc0820d18667629a391](https://stellar.expert/explorer/testnet/tx/271ca701664d06385ad13785100fb603b6e690c3d83a8cc0820d18667629a391) |
| client   | withdraw        | [3b5d01191e55bf425caae3da0b7de0ab0be93edc2751eec0e6e6fe0e2bfcfd5a](https://stellar.expert/explorer/testnet/tx/3b5d01191e55bf425caae3da0b7de0ab0be93edc2751eec0e6e6fe0e2bfcfd5a) |

## Browser normal workflow — separate user-signed run

Contract: [CAVTY2FUN56T5DYQYPHYDHTBVS4DZ6KBENZBVNGDF5IU3MSFY5VQRK5G](http://127.0.0.1:5173/orders/CAVTY2FUN56T5DYQYPHYDHTBVS4DZ6KBENZBVNGDF5IU3MSFY5VQRK5G)

Status: normal two-stage path complete, including actual withdrawal. The user performed wallet signing; receipts, methods, fixed roles, contract state and actual asset deltas were independently checked. Some signing dialogs were not directly observed by the agent. This does not mark the three exception browser paths complete.

| Role     | Operation               | Confirmed transaction                                                                                                                                                           |
| -------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Provider | deploy                  | [de84c314a5f26a761ccc102534fb2e829020b79ff5b4e2a26887cc7a0a506802](https://stellar.expert/explorer/testnet/tx/de84c314a5f26a761ccc102534fb2e829020b79ff5b4e2a26887cc7a0a506802) |
| Client   | fund                    | [9c704247c138dbc582178080bc16ce24e470a91529ca6b3c1c91af1b510ca56b](https://stellar.expert/explorer/testnet/tx/9c704247c138dbc582178080bc16ce24e470a91529ca6b3c1c91af1b510ca56b) |
| Provider | submit_delivery stage 1 | [9393dd9f7c669a63dd759b7332d4e3aaf5854c811c80265b1479c4eee990e81f](https://stellar.expert/explorer/testnet/tx/9393dd9f7c669a63dd759b7332d4e3aaf5854c811c80265b1479c4eee990e81f) |
| Client   | approve stage 1         | [d2c207ec4bf58f5e74225cef8c6cf94b7c48a34d21f504629806bdf2a9bfd809](https://stellar.expert/explorer/testnet/tx/d2c207ec4bf58f5e74225cef8c6cf94b7c48a34d21f504629806bdf2a9bfd809) |
| Provider | submit_delivery stage 2 | [d4e5438f7f203853df1c2299e80341b54a09b5767ab784a9167a47e83bcba0e0](https://stellar.expert/explorer/testnet/tx/d4e5438f7f203853df1c2299e80341b54a09b5767ab784a9167a47e83bcba0e0) |
| Client   | approve stage 2         | [9e11bccc4c5ef6ad3eed2ed81bd46051a8b2fcdaa20d8386d4751824ae7eb248](https://stellar.expert/explorer/testnet/tx/9e11bccc4c5ef6ad3eed2ed81bd46051a8b2fcdaa20d8386d4751824ae7eb248) |
| Provider | withdraw                | [84e3c1a009823c476b6910c4732cee024feaafabd5118a1ba887e93adcfcea29](https://stellar.expert/explorer/testnet/tx/84e3c1a009823c476b6910c4732cee024feaafabd5118a1ba887e93adcfcea29) |

Last observed state: Completed; locked 0.0, Provider pending 0.0, Provider withdrawn 20.0 DemoUSD. Contract token balance 0.0 DemoUSD.

Provider actual token balance: 44.0 → 64.0 DemoUSD. Client: 9956.0 → 9936.0 DemoUSD. Full checkpoints: [browser-normal.json](browser-normal.json).

## Verification levels

- `contract-tests.txt`: SDK tests (18 groups), including exact constructor/fund authorization trees and rollback/TTL/persistent snapshot recovery.
- `service-tests.txt`: 7 local tests for deterministic encoding, typed config matching, spendable XLM fees, wallet sessions, private snapshots and index behavior.
- `testnet.json`: every before/after order state and actual token balance, in smallest integer units. Each path has a baseline, all checkpoints and confirmed hash list.
- `audit.json`: independent re-query of 30 successful hashes, four terminal states, zero token balances and live TTL values.
- `api-smoke.json`: real signed-message HTTP checks, ACL rejection, actual constructor simulation and index recovery. Not browser signing.
- `browser-verification.json`: read-only checks plus the separately recorded user-signed normal workflow. `browser-normal.json` contains its seven successful transaction receipts/checkpoints and exact asset deltas. The three exception browser paths remain pending.
- `demo-snapshots.json`: explicitly public synthetic manifests tied to a real pinned Stellar example commit, suitable for seeding a fresh local index.
- `source-manifest.json`: current deliverable file hashes, excluding secrets, installed dependencies and build caches.

Do not assume RPC keeps these receipts forever. Testnet resets may invalidate live references; preserve the captured evidence and redeploy new orders rather than rewriting old claims.
