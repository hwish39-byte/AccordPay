# 浏览器钱包验证：稍后自行操作清单

> 当前补充：正常双阶段流程已有 Chrome/Varial 用户签名及提款证据；以下准备表和操作步骤保留为历史交接与新订单复现说明。三条异常钱包路径和 Resolver 参与仍待验证；不要把旧余额或旧扩展检查当作当前状态。新机器不包含历史身份私钥。最新状态见 [验证索引](verification-index.md)。

当前状态：项目、本地服务及链上测试资产已准备；浏览器钱包安装、导入、登录签名和资金签名由用户稍后执行。以下金额和状态是**验收预期**，不是新增浏览器交易的完成记录。已经完成的四条脚本订单均为终态，不能重复入金；浏览器验证必须新建四个订单。

## 1. 已实际核验的准备条件

本地应用：<http://127.0.0.1:5173/>。如果服务已退出，在工程根目录执行 `npm run dev`；如果已在运行，不要重复启动。

执行 `npm run preflight:browser` 可以重新读取网络、信任线和当前余额。该命令**不读取密钥、不签名、不部署、不铸币、不发送交易**。最新实际结果位于 `evidence/browser-preflight.json`。

| 角色     | 建议账户名称       | 公钥                                                       | 2026-12-27 只读核验的 DemoUSD |
| -------- | ------------------ | ---------------------------------------------------------- | ----------------------------- |
| Provider | AccordPay Provider | `GC2SGCN4KK4Q6EA7SMFY5MUFT6LDG375KZHHJWKT4CIFNHHLP5OI3H3Z` | 44                            |
| Client   | AccordPay Client   | `GBGIJOO4OGUQO3XPVRN2LEWHC3UWMJDNXXML653YHQ7UTWHPR7B4MYFP` | 9,956                         |
| Resolver | AccordPay Resolver | `GDOWKOZHTTTF2MM5PRTIAWR2DA3QHUR2ZL3B6OQ6Q4RUGIHBUHQOEXC7` | 0                             |

三个账户已存在，都有已授权的 DemoUSD 信任线和充足的 Testnet XLM。Resolver 不收取裁决资金，DemoUSD 为 0 是正常的。本次无需再次点击 Enable DemoUSD、申请 Friendbot 或额外铸币；余额变化时可重新只读核验。每笔真实交易仍需按当时模拟所得费用检查余额。

固定资产 SAC：`CAZCQ7QUED6CPSJFQZJFMK3LAREJGYJUXNSTBOK3CHIVMSGOBVCCO7WD`。

固定网络 passphrase：`Test SDF Network ; September 2015`。

## 2. 需要你手动完成：Chrome / Freighter 配置

1. 在普通 Chrome 中从 [Freighter 官网](https://freighter.app/) 的浏览器扩展入口安装钱包。当前检查到的 Chrome 扩展列表没有 Freighter；安装完成后将它固定到工具栏。首次启动时，钱包密码设置和恢复词备份由你在钱包界面完成。
2. 在设置或网络选择器中选择 **Testnet**。若看不到测试网，查找显示测试网络的选项。以钱包实际版本菜单为准；不要在 Mainnet 下执行本项目交易。
3. 在**本机编辑器**中打开工程目录下 `work/testnet-keys.json`。这是上一阶段为本项目新建的测试身份，文件权限为 0600，已被 Git 忽略。
4. 在 Freighter 的账户管理/导入账户入口中，使用其 **Secret key / Private key** 导入方式，分别导入 JSON 内 `provider`、`client`、`resolver` 三个字段的值，按上表命名。它们是 `S…` 开头的单个 Stellar 私钥，**不是恢复词**；不要填到助记词输入框。`issuer` 只是本地测试代币发行身份，不需要导入。
5. 每导入一个账户，都用上表的**完整公钥**核对角色。导入页、私钥、恢复词和密码不要发到聊天或录屏。若钱包版本只提供恢复词导入，先停在该步骤，记录菜单文字即可，不能把 `S…` 私钥当成恢复词。
6. 先选中 **AccordPay Provider**，关闭导入/恢复词界面，再回到 Chrome 中的本地应用。

可以在一个 Chrome 配置中管理三个钱包账户。切换 Freighter 当前账户后，AccordPay 会清除旧角色登录；等待页面提示钱包变化，再点 Connect wallet 并为新角色重新登录。切换另一个网页标签不会自动切换 Freighter 当前账户。

## 3. 第一次只签登录消息

Provider 在应用点击 **Connect wallet**。钱包可能先要求允许站点访问公钥，再要求签署一次性登录消息。

签名前逐项检查：

- 来源是本地应用，登录消息的 Origin 为 `http://127.0.0.1:5173`。
- 当前地址等于上表 Provider。
- 消息开头为 `AccordPay wallet login`，包含 Testnet、地址、nonce 和过期时间。
- 这是登录消息，**不是转账或合约交易**；不会托管资金。

该步骤需要你手动确认。成功后应用应显示 Provider 地址，并能读取该角色有权访问的条款。然后分别切换 Client、Resolver，重做一次登录核对，确认三个角色均可用。签名过期或拒签时，重新点击连接获取新挑战。

## 4. 新建四个订单的具体输入

在执行快速路径前先完成三个账户的导入和登录核对。此处为新订单提供输入，不修改既有订单的任何参数。

| 浏览器路径 | 标题                       | 阶段数 / 每阶段金额 | 时间模式                                                                        | 最终预期到账（Provider / Client） |
| ---------- | -------------------------- | ------------------- | ------------------------------------------------------------------------------- | --------------------------------- |
| 正常验收   | Browser — Normal           | 2 / 10 DemoUSD      | **取消 Fast Testnet demo**；每阶段交付 1 天，Review 24 小时，Grace 固定 24 小时 | 20 / 0                            |
| 验收超时   | Browser — Review timeout   | 1 / 10 DemoUSD      | **勾选 Fast Testnet demo**：交付 120 秒、Review 60 秒、Grace 30 秒              | 10 / 0                            |
| 交付逾期   | Browser — Delivery overdue | 1 / 10 DemoUSD      | **勾选 Fast Testnet demo**：120 / 60 / 30 秒                                    | 0 / 10                            |
| 争议裁决   | Browser — Dispute          | 3 / 10 DemoUSD      | **取消 Fast Testnet demo**；交付 1 天、Review 24 小时、Grace 24 小时            | 14 / 16                           |

报价有效期均填 48 小时；Client 填上表客户完整公钥；Resolver 使用页面固定地址。普通模式用于避免手动切换钱包期间误过验收窗口；超时和逾期使用合约允许的快速模式。发布后不能切换模式。

可直接复制的演示字段：

- Included work：`Verify the AccordPay Testnet browser workflow against the fixed milestone checklist.`
- Excluded work：`No real funds, mainnet deployment, hosting, or scope changes.`
- Deliverables：`A fixed-version public example manifest and the recorded Testnet transaction results.`
- 每阶段名称：`Milestone 1`、`Milestone 2`、`Milestone 3`。
- Acceptance checklist 每行一项：`The fixed commit link can be opened.` / `The milestone's recorded state and amount match the agreement.`
- 交付/争议/裁决的证据链接：`https://github.com/stellar/soroban-examples/tree/2c482d3eafba836731fcde04569bf07aeac0aeaa`。
- Fixed commit / document version：`2c482d3eafba836731fcde04569bf07aeac0aeaa`。

上述公开 Stellar 示例仅是明确署名来源的测试材料，不声称是 AccordPay 编写的客户项目成果。每次提交填写对应的说明，如 `Browser verification delivery for Milestone 1.`；争议和裁决分别填写原因及金额依据。

## 5. 四条路径中每次需要的手动签名

每次切换角色后先重新连接并签登录消息；下表仅列链上交易。任何一笔结果待确认时，先查询原交易，不重新点击资金操作。

### A. 正常验收，两个阶段

1. **Provider**：创建/预览后点 **Sign & publish order**，签部署和原子初始化交易。确认链上成功后保存新订单链接及部署哈希。
2. **Client**：打开该新订单，进入 **Review agreement & payment**；完整阅读条款、确认摘要/执行参数匹配、勾选超时及 Resolver 权限，再签 **Accept & escrow 20 DemoUSD**。
3. **Provider**：填写阶段 1 交付说明、证据链接、固定 commit，签 **Save & submit delivery**。
4. **Client**：签 **Approve milestone**。此时 Provider 应有 10 待提取，代币钱包尚未因验收收到这 10；阶段 2 已启动。
5. **Provider**：提交阶段 2，签交付交易。
6. **Client**：签阶段 2 验收。预期 Completed、Provider 待提取 20、未结算托管为 0。
7. **Provider**：签 **Withdraw to my fixed wallet**。确认交易成功及实际钱包增加 20，才记录“已到账”。

### B. 验收超时

1. Provider 发布新的快速单阶段订单；Client 签全额托管 10。
2. Provider 保存并签交付；从该笔成功交易的链上提交时间开始计算 60 秒。
3. Client 不操作。达到链上 Review deadline 后，Provider 签 **Settle after review**，确认待提取为 10。
4. Provider 单独签提款，确认钱包增加 10。到时本身不会自动结算或提款。

### C. 交付逾期

1. Provider 发布新的快速单阶段订单；Client 签全额托管 10。
2. 不提交交付。从成功入金的链上激活时间起，等待**严格超过** 120 + 30 秒。
3. Client 签 **Terminate overdue & assign refund**。预期 Terminated、Client 待提取 10。
4. Client 单独签提款。确认钱包相对付款后的余额增加 10，整条路径相对付款前净变化为 0。

### D. 争议裁决，三个阶段

1. Provider 发布新的普通模式三阶段订单；Client 签全额托管 30。
2. Provider 交付阶段 1，Client 验收；先不提款。预期 Provider 待提取 10，阶段 2 启动。
3. Provider 交付阶段 2。Client 在验收窗口内填写争议原因与证据，签 **Save & raise dispute**。
4. 核对 Disputed；普通验收、超时结算和逾期终止均应被阻止。
5. 切换 **Resolver** 并登录，读取证据。Provider allocation 填 **4**，填写裁决说明、链接和版本，核对预览：当前阶段分配 Provider 4 / Client 6，未来阶段 Client 退款 10。
6. Resolver 签 **Save & sign final resolution**。预期 Terminated、历史阶段 Provider 10 保持不变，Provider 待提取 14，Client 待提取 16。
7. Provider、Client 各自登录并各签一次提款，最终分别到账 14 / 16；合约未结算及双方待提取均为 0。

## 6. 每次签名前与签名后的检查

| 操作          | 谁签               | 签名前应看到什么                          | 链上成功后检查                        |
| ------------- | ------------------ | ----------------------------------------- | ------------------------------------- |
| 登录          | 当前角色           | 本地 Origin、角色地址、一次性挑战         | 角色地址正确；无资金变化              |
| 发布          | Provider           | Testnet、固定 DemoUSD、全部角色及阶段条款 | 新合约 ID；Published；入金为 0        |
| 入金          | Client             | 新订单、精确总额、条款一致、规则已接受    | 只发生一次全额入金；阶段 1 Active     |
| 交付          | Provider           | 当前阶段、已保存的交付摘要                | Submitted；提交时间与 Review deadline |
| 验收/超时结算 | Client / Provider  | 当前阶段、链上时间资格                    | 待提取增加；下一阶段启动或 Completed  |
| 争议          | Provider 或 Client | 原因及证据版本                            | Disputed；停止正常推进                |
| 裁决          | Resolver           | 仅当前阶段可分配，未来阶段全退            | 历史不变；Terminated；双方待提取正确  |
| 提款          | 余额对应角色       | 固定收款地址、全额待提取余额              | 累计提款与钱包实际代币增加一致        |

所有交易均须显示 Testnet 和实际费用。DemoUSD 是测试资产，不是 Circle USDC 或真实美元。若钱包弹出不相符的网络、金额或角色，拒签并保留错误信息即可。

在金额核对中保持：`D = L + P + C + WP + WC`。结算前后的待提取和已到账要分开记录。按四个模板执行且无额外 DemoUSD 转账时，本轮四条浏览器路径合计的预期净变化为 Provider +44、Client -44；这是预期，不是已发生结果。

## 7. 稍后提供哪些结果即可继续核验

记录 Chrome/Freighter 版本、四个新订单链接、每笔交易哈希及成功/失败信息即可。每次资金动作前后记录页面账本和钱包代币余额；可使用不包含敏感信息的截图。不要发送私钥、恢复词、密码或登录 session token。

登录消息不是链上交易，没有交易哈希。发布/入金/交付/结算/裁决/提款才需要保存对应哈希。拿到哈希后可以独立查询原交易结果、方法、角色及金额，但不能仅凭一个成功哈希推断其一定来自浏览器；浏览器执行方式和观察记录必须单独注明。

## 8. 失败、拒签或暂停时

- 拒签：不应显示链上成功，创建草稿应保留。
- 结果待确认：点查询原交易；刷新后仍查询同一哈希，不重复付款或提款。
- 快速订单已错过人工验收窗口：不要把超时结算记成“正常验收”；按实际路径结案，并重新创建正常路径订单。
- 文档服务或摘要校验失败：禁止付款。已知订单仍可读公开链上状态；恢复服务后再进行文档索引恢复。
- 账户已具有信任线：不要为了浏览器测试再做一次无必要的 Enable DemoUSD。
- 暂停在未付款订单：48 小时报价到期后需要撤回/新建订单，不能修改旧条款。
- 暂停在 Disputed：不会自动退款；必须由固定 Resolver 处理。

不提前生成待签 XDR，因为你稍后操作时它们会过期。应用在你实际点击操作时重新保存/读取快照并模拟新交易；只有你确认签名并且链上成功后，才更新对应验证结果。
