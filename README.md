# 法律之星 MCP API Key 插件（DeepSeek Harness）

DeepSeek Harness 插件：粘贴**法律之星（LawStar）API Key**，即可在对话里使用 `mcp__lawstar__*` 工具检索法规、调取法条原文、识别引用和做幻觉校验。

- 当前版本：**1.3.0**
- 适配：**DSH 0.3.0-rc.2**（Node.js `^24.22.3 || >=26.13.1`）
- 默认 profile：`desktop`（`web` 同样可用；以你启动的 profile 为准）

## 功能

- 🔑 一键接入：`lawstar_connect` 写入 Key，自动创建受管 `mcp-lawstar` 服务器
- ⚡ Streamable HTTP 单端点：`https://api.law-star.com/mcp/point`
- 🧩 覆盖当前 7 个 MCP 工具：
  `law_semantic_search`、`law_semantic_clause`、`law_statute_list`、
  `law_article_recognition`、`law_hallucination_check`、`law_law_reference`、
  `law_point_balance`
- 💾 Key 持久化在 DSH 存储域（`~/.dsh/storages`，目录 0700），重启自动恢复
- 🛠 对话管理：`lawstar_connect` / `lawstar_status` / `lawstar_disconnect`
- 🩹 **MCP 协议兼容**：DSH 0.3.0-rc.2 的 mcp-client 仍会先发 `server/discover`，法律之星
  只支持 2025 版 `initialize` 握手；本插件在 fetch 层把这一探测转为 404，让 SDK
  回退到 legacy 握手。没有这个兼容层时，服务器会显示 disconnected。

## 安装

前置：DeepSeek Harness 0.3.0-rc.2，Node.js `^24.22.3 || >=26.13.1`。

### 让 Agent 安装

```
帮我安装这个插件 https://github.com/law-star-cn/lawstar-dsh-mcp
```

### 手动安装

`dsh plugin add` 会自动安装依赖并注册 bundle；安装后**必须重启 DSH**。

```bash
# 如果你使用桌面端（推荐）
dsh plugin --profile desktop add @law-star-cn/lawstar-dsh-mcp

# 如果你使用 dsh web
dsh plugin --profile web add @law-star-cn/lawstar-dsh-mcp
```

GitHub 直装或本地源码：

```bash
dsh plugin --profile desktop add github:law-star-cn/lawstar-dsh-mcp
# 或
dsh plugin --profile desktop add "link:/path/to/lawstar-dsh-mcp"
```

安装时如果出现 peer dependency 警告，确认 `@deepseek-ai/dsh-mcp-client` 为
`0.3.0-rc.2`、`@deepseek-ai/dsh-storage-domain` 为 `0.3.0-rc.2`、
`@deepseek-ai/schemastery` 为 `~3.20.0`、`@deepseek-ai/cordis` 为 `~4.2.0`、
`zod` 为 `^4.6.6` 即可。DSH 0.3 会拒绝不满足 `engines.dsh` 或旧版 peer 范围的插件，
这是有意的兼容性保护。

## 使用

安装并重启后，在对话中：

| 你说 | 效果 |
|---|---|
| “连接法律之星 MCP”（并提供 API Key） | `lawstar_connect`：校验 Key、创建 `mcp-lawstar` 条目 |
| “查一下法律之星 MCP 连接状态” | `lawstar_status`：端点、脱敏 Key、工具是否在线 |
| “断开法律之星 MCP” | `lawstar_disconnect`：清除本地 Key、停用 MCP 条目 |

API Key 获取：[法律之星开放平台](https://open.law-star.com) → 控制台 → API Key 管理。

连接成功后可直接使用：

- `mcp__lawstar__law_semantic_search` — 语义检索法条
- `mcp__lawstar__law_semantic_clause` — 按法律名 + 条号调原文
- `mcp__lawstar__law_statute_list` — 法规列表查询
- `mcp__lawstar__law_article_recognition` — 批量识别法条引用
- `mcp__lawstar__law_hallucination_check` — 法条引用幻觉校验
- `mcp__lawstar__law_law_reference` — 批量调取法律引用原文
- `mcp__lawstar__law_point_balance` — 查询账户积分余额

> 工具挂载有几秒异步延迟。`lawstar_connect` 默认最多等 10 秒；如果超时，它会明确提示“正在后台挂载”，可再用 `lawstar_status` 确认。重启后已有 Key 会自动恢复，无需重复输入。

### 调用要点（与 MCP 端当前契约一致）

| 参数 | 怎么传 | 说明 |
|---|---|---|
| `text` | 只写法律问题本身 | 不要把法规名或条号拼进 `text`；法规名用 `keyword`，条号用 `law_semantic_clause` / `law_law_reference` |
| `keyword` | 传**法规完整名称** | 法规库体量大、同名与近名法规多，简称会按词元扩散命中多部法规。不确定全称时先用 `law_statute_list` 查；没把握时宁可不传——传错会连带过滤掉正确结果 |
| `area` | 一次一个地域 | 传 `"全国"` 仅国家层面；传 `"北京"` 仅该地方性法规。需要中央+地方一起取时可传空格组合 `"全国 北京"`（逗号无效），但各地域按相关度竞争名额，建议按地域分别调用 |
| `timeliness` | `"是"`（默认）/ `"全部"` | 默认只回现行有效；`"全部"` 放开历史版本。注意"全部"不保证前 10 条一定含已失效法规，精确检索旧法请用完整 `keyword` 配合 |
| `checkTime` | `yyyyMMdd` | 取该日期仍有效的条文版本；返回的 `timeliness` 是该法规**当前**状态，不随 `checkTime` 变化。不保证命中指定法规，需用 `lawName` / `hasExactTitleMatch` 核对 |

## 配置

插件行位于当前 profile 的 `cordis.patch.yml`（bundle 合入后可修改）：

```yaml
- id: lawstar-mcp
  name: '@law-star-cn/lawstar-dsh-mcp'
  config:
    endpoint: 'https://api.law-star.com/mcp/point'
    serverName: 'lawstar'
    apiKey: ''
    persistTokens: true
    onlineWaitMs: 10000
```

| 字段 | 默认 | 说明 |
|---|---|---|
| `endpoint` | `https://api.law-star.com/mcp/point` | 法律之星 MCP 网关 |
| `serverName` | `lawstar` | 工具前缀 `mcp__lawstar__*`，必须符合 DSH 的 `[A-Za-z0-9_-]{1,32}` |
| `apiKey` | 空 | 可预填；更推荐通过 `lawstar_connect` 提供 |
| `persistTokens` | `true` | `false` 时仅内存保存，重启需重新连接 |
| `onlineWaitMs` | `10000` | 连接后轮询工具就绪的超时，0 表示不等待 |
| `autoConnectOnActivate` | `false` | 有配置 Key 时是否在插件启动时自动连接 |

## 兼容性说明

本次适配针对 DSH **0.3.0-rc.2**（当前 npm `latest`）：

1. `engines.dsh` 为 `^0.3.0-rc.2`，`engines.node` 对齐 DSH 0.3 官方要求
   `^24.22.3 || >=26.13.1`；
2. peer 依赖对齐到 `@deepseek-ai/dsh-mcp-client@0.3.0-rc.2`、
   `dsh-storage-domain@0.3.0-rc.2`、`schemastery@~3.20.0`、`cordis@~4.2.0`、
   `zod@^4.6.6`；
3. mcp-client 的 `streamable-http` 配置结构（`serverName` / `url` / `headers`）在 0.3.0-rc.2
   保持兼容，插件侧 `buildEntryConfig` 无需改动；`ctx.tools.register()` 仍接受工具定义并返回
   disposer，`ctx.tools.get()` 在原生根注册表中仍返回已注册工具；
4. `domain.table('credentials')`、`ctx.storageDomain.open()`、`ctx.loader.create/update`
   在 0.3.0-rc.2 保持兼容，凭证存储与受管条目逻辑不变；
5. **legacy 握手兼容层继续保留**：0.3.0-rc.2 的 mcp-client 仍使用
   `@modelcontextprotocol/client@2.2.0`，仍会先探测现代协议，法律之星只支持 2025 版 `initialize`；
6. `REQUEST_TIMEOUT_MS` 保持 30s，避免冷启动慢请求被误判为网络故障。

已在 DSH Desktop `0.3.0-rc.2` 的 `desktop` profile 实际验证：`lawstar-mcp` 与受管
`mcp-lawstar` 条目均为 `active`，`lawstar_status` 报告 7 个 MCP 工具在线，
且 `mcp__lawstar__law_point_balance` 调用成功。

## 开发

```bash
npm test
npm run lint
npm run verify-pack
```

测试覆盖 manifest 兼容门槛、常量、条目 id、工具清单、DSH 0.3 mcp-client 配置构造、
Loader 创建/更新、配置 schema、legacy 协议探测兼容层以及 3 个管理工具的 register/output
契约。真实 Harness 集成已在 DSH Desktop `0.3.0-rc.2` 验证：
插件加载 → 恢复凭证并上线 7 个 MCP 工具 → `lawstar_status` 与实际 MCP 工具调用成功。

## 安全

- API Key 只写入 `~/.dsh/storages`（0700），日志/对话只显示脱敏形式；
- Bearer Key 只发送给配置的精确端点；
- 断开时清除本地凭证并停用条目；
- 不要把 `~/.dsh` 提交到 Git。

## License

[MIT](./LICENSE)
