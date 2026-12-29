# 本次演示交易核验

核验时间为 2026-12-29T08:48:23.546Z。通过只读 Testnet RPC 查询七笔交易、最终订单和资产余额。浏览器与钱包界面的观察另外记录，钱包签名由用户完成。

订单为 `CAFLM6QDSPR36ER3PQ7QGD6RRQFIBVZOTUN3MSEQIVL6A5RI6JTJDBIR`。

| 检查项 | 结果 |
| --- | --- |
| 七笔交易回执 | 全部 SUCCESS |
| 订单 | Completed，两阶段均已结算 |
| 入金 / 开发者累计提款 | 20 / 20 DemoUSD |
| 未分配 / 双方待提取 / 合约实际余额 | 均为 0 |
| Provider 钱包余额 | 提现前界面观察 64，提现后界面与 RPC 均为 84 DemoUSD |
| Client 钱包余额 | RPC 查询 9,916 DemoUSD |

| 操作 | 区块 | 回执 |
| --- | --- | --- |
| deploy | 6501796 | [19c858602058b22b7fbc8a2ab25f20778f710699f2f1c798e6fb8db07314d1a6](https://stellar.expert/explorer/testnet/tx/19c858602058b22b7fbc8a2ab25f20778f710699f2f1c798e6fb8db07314d1a6) |
| fund | 6501856 | [eeecc9db8d18fc34ab955976eddead69588a18d59331b5760394f7f1448dfff8](https://stellar.expert/explorer/testnet/tx/eeecc9db8d18fc34ab955976eddead69588a18d59331b5760394f7f1448dfff8) |
| deliver_1 | 6501907 | [946a37b9b09025ba6cff7659188efe86f3cb72c8af20b698f31b7cf6f602a2f5](https://stellar.expert/explorer/testnet/tx/946a37b9b09025ba6cff7659188efe86f3cb72c8af20b698f31b7cf6f602a2f5) |
| approve_1 | 6501943 | [1374f179bf24022743571e2146d27db047ab2a1345d43f6cccec159ad17ca910](https://stellar.expert/explorer/testnet/tx/1374f179bf24022743571e2146d27db047ab2a1345d43f6cccec159ad17ca910) |
| deliver_2 | 6501984 | [d6cab0cef3dd5f6882baf853b6ce6cdfe1d457426dc237344086ba5533f23c21](https://stellar.expert/explorer/testnet/tx/d6cab0cef3dd5f6882baf853b6ce6cdfe1d457426dc237344086ba5533f23c21) |
| approve_2 | 6502015 | [a5599fe180c1c63d84cd2d2bd7a79adf5b62e9ed643a49394360555bc4a1d34e](https://stellar.expert/explorer/testnet/tx/a5599fe180c1c63d84cd2d2bd7a79adf5b62e9ed643a49394360555bc4a1d34e) |
| withdraw | 6502052 | [3f962684ca39e61e0165025d88a9fb9353145f84bb35f429be65d92e2d3bf465](https://stellar.expert/explorer/testnet/tx/3f962684ca39e61e0165025d88a9fb9353145f84bb35f429be65d92e2d3bf465) |

## 录制素材

草稿段已复制到 `work/demo-video/01-agreement-draft.webm`。续录段已保存到 `work/demo-video/02-wallet-walkthrough.webm`，约 25 分 17 秒、51.8 MiB。

已生成可定位播放时间的副本 `work/demo-video/02-wallet-walkthrough-indexed.webm`，并成功解码末尾的交易证据画面。原始录制没有声音。画面宽度为 1920，期间浏览器视口高度发生变化，成片时需要统一到 16:9。

补录展示了最终资金账本和 Activity 交易记录。钱包余额另由钱包弹窗观察与 RPC 查询验证，录制范围为应用标签页。视频尚待剪辑、配音和字幕制作。
