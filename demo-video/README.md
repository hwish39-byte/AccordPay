# AccordPay 拍摄单

在项目根目录执行 `npm --prefix demo-video ci` 可重建依赖。使用已运行的本地前后端，执行 `npm --prefix demo-video run preflight`。只读结果写入 work/demo-video/preflight.json。录制前再次核实浏览器选中的公钥与部署清单一致。

`npm --prefix demo-video run prepare:browser` 用独立 Chrome 会话按[输入素材](../docs/demo-video/order-inputs.json)走创建向导，截取关键帧并合成 work/demo-video/draft-preview.mp4。退出后草稿随临时会话释放。

真实订单在已有钱包的 Chrome 中操作。可用 `npm --prefix demo-video run record` 打开本地采集页，授权共享 AccordPay 标签页。保持同一标签页切换角色，录完停止并保存。只录应用画面，用字幕提示签名，保留交易结果。原始素材放在 work/demo-video，按[记录表](../docs/demo-video/receipts.csv)填写本次回执。

| 成片时间 | 镜头与旁白要点 |
| --- | --- |
| 00:00–00:35 | 钱包准备卡。选择 Testnet，核对两方公钥、XLM、DemoUSD 信任线和客户余额。 |
| 00:35–01:20 | 开发者从模板进入范围和阶段页。展示每阶段 10、总额 20、普通时限，发布后保留新合约 ID。 |
| 01:20–02:00 | 客户从确认链接核对材料和规则。标记签名，展示第一阶段启动。 |
| 02:00–02:55 | 开发者提交架构文档，客户逐条验收。放大待提取余额和第二阶段状态。 |
| 02:55–03:35 | 按相同步骤提交及验收浏览器验证指南。展示完成状态和待提取金额。 |
| 03:35–04:15 | 开发者提现。对照前后余额、合约余额和提款回执。 |
| 04:15–04:30 | 展示本次 Activity 和可核验的交易哈希。 |

全程标注 Stellar Testnet · DemoUSD 测试资产。等待剪辑处标记时间压缩。金额与状态以本次确认结果为准。
