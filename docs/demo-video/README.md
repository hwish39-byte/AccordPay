# AccordPay 评委跟做指南

目标是用两个 Stellar Testnet 账户完成一笔 20 DemoUSD 测试订单。验收会更新可提取金额，最后一次提款才会改变开发者的代币余额。预计有 7 笔订单交易，登录签名和首次开通信任线另计。

## 准备两个账户

使用同一个运行中的 AccordPay 服务。若在本机复现，按[项目说明](../../README.md)安装依赖并运行 `npm run dev`。全程使用同一台电脑上的 [Chrome 工作区](http://127.0.0.1:5173/app)。本机链接只在该机器可用。

选用支持项目钱包接口的扩展，切到 Stellar Testnet。开发者和客户使用不同公钥。两个账户都需要测试 XLM 和项目指定的 DemoUSD 信任线。新账户先通过 Friendbot 获取测试 XLM，连接后按需选择 Enable DemoUSD。客户余额至少 20 DemoUSD。若不足，将客户公钥交给本次部署的测试资产发行方配发，再核对余额。独立克隆仓库不会获得发行权限。使用已有账户时，可在[部署清单](../../deployments/testnet.json)核对完整公钥和发行方。

每次换角色均在钱包菜单选择 Switch wallet，在扩展中选择目标账户，再点 Connect wallet。核对站点、账户和 Testnet，签署一次性登录消息。每笔交易另核对对象、金额与费用。钱包解锁、备份和导入过程留在录制范围外。

## 从创建到提现

[输入素材](order-inputs.json)包含两段可复制的交付说明、HTTPS 链接和版本。示例取自固定版本的公开项目文档，其中的历史交易只用于说明验证方法。本次结果以新订单为准。

1. **开发者发布**。打开[创建页](http://127.0.0.1:5173/app/projects/new)，选 Website development → Use this template。按 draft 填写范围，把 client 换成本次客户完整公钥。两个阶段各 10 DemoUSD，各 1 天，关闭快速模式，验收 24 小时，宽限 24 小时，报价 48 小时。若从未登录草稿开始，登录后选 Copy local draft to this wallet。预览时选 Prepare fixed terms，核对两方、固定裁决人和金额后勾选确认，点 Sign & publish project。预览超过 5 分钟需刷新复核。成功后保存合约 ID 和客户确认链接，此时尚未入金。
2. **客户托管**。打开新订单的客户确认链接，核对材料匹配、两个验收清单和时限。确认裁决人可分配当前阶段并结束订单，若其不响应，资金可能持续锁定。勾选规则后点 Accept & escrow，签署 20 DemoUSD。第一阶段应启动，待提取为零。
3. **开发者第一次交付**。在订单中选择 Delivery，复制 deliveries 第一项的 description、links 和 commit，点 Save & submit delivery 并签名。确认进入 Submitted，记下验收截止时间。
4. **客户第一次验收**。查看 Milestones 中的架构文档，核对合约与存储分工及结算规则。符合清单后点 Approve milestone 并签名。开发者待提取应为 10，第二阶段已启动。暂不提款。
5. **开发者第二次交付**。使用第二项的浏览器验证指南及版本，重复提交。核对当前阶段为第二阶段，状态为 Submitted。
6. **客户第二次验收**。检查两阶段验收和提款核验步骤。通过后再签 Approve milestone。预期订单完成，未分配为零，开发者待提取 20。
7. **开发者提现**。记录提现前 DemoUSD 余额，核对固定收款账户，点 Withdraw to my fixed wallet 并签名。核对待提取归零、累计提款 20、合约余额为零及开发者钱包实际增加 20。

每笔成功后在 Activity 保存交易哈希，使用[记录表](receipts.csv)逐项核对。若状态待确认，先查原哈希，避免重复付款或部署。若审批超时，由开发者主动发起超时结算，该路径应单独记录。正常验收可以立即进行，无需等待 24 小时。
