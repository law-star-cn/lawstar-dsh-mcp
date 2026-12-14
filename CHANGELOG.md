# Changelog

## [1.3.0] - 2026-12-15

- **适配 DSH 0.3.0-rc.2（当前最新）**：`engines.dsh` 调整为 `^0.3.0-rc.2`，`engines.node` 对齐官方要求 `^24.22.3 || >=26.13.1`；peer 依赖升级到 `@deepseek-ai/dsh-mcp-client@0.3.0-rc.2`、`dsh-storage-domain@0.3.0-rc.2`、`schemastery@~3.20.0`、`cordis@~4.2.0`、`zod@^4.6.6`
- **兼容性复核**：0.3.0-rc.2 的 mcp-client 仍支持 `streamable-http` 的 `serverName` / `url` / `headers` 配置；`ctx.tools.register()`、`ctx.storageDomain.open()`、`domain.table()`、`ctx.loader.create/update` 与现有实现兼容，业务代码逻辑无需改动
- **保留 legacy 握手兼容层**：0.3.0-rc.2 使用的 MCP SDK 仍为 `@modelcontextprotocol/client@2.2.0`，仍会先发 `server/discover`；法律之星仅支持 2025 版 `initialize`，fetch 层 404 回退继续生效
- **测试**：补齐 manifest 版本门槛、DSH 0.3 配置 schema、Loader 创建/更新、legacy 探测兼容层、管理工具 register/output 契约的回归测试，共 11 项通过
- **开发/发布环境**：devDependencies 补齐公开的 DSH 0.3 运行时包以便本地验证；GitHub Actions 的 Node 版本由 22 升至 24.22.3
- **真实环境验证**：DSH Desktop 0.3.0-rc.2 中插件与 `mcp-lawstar` 均为 active，`lawstar_status` 显示 7 个工具在线，`mcp__lawstar__law_point_balance` 调用成功

## [1.2.0] - 2026-11-11

- **适配 DSH 0.2.2-rc.1**：peer 依赖升级到 `@deepseek-ai/dsh-mcp-client@0.2.2-rc.1`、`dsh-storage-domain@0.2.2-rc.1`、`schemastery@~3.19.0`、`cordis@~4.1.0`；`engines.dsh` 调整为 `>=0.2.2-rc.1 <0.2.3`
- **保留 legacy 握手兼容层**：0.2.2 的 MCP SDK 仍是 `@modelcontextprotocol/client@2.2.0`（与 0.2.1 相同），仍会先探测现代协议；法律之星只实现 2025 版 `initialize` 握手，`server/discover` → 404 的 fetch 兼容层继续保留
- **超时放宽**：`REQUEST_TIMEOUT_MS` 15s → 30s。语义检索冷启动实测可达 15s 以上（`law_statute_list` 曾出现 15.2s），15s 会卡在超时线上造成偶发误判
- **同步 MCP 工具描述变更**（服务端已上线，插件侧仅文档与引导同步）：
  - `text` 只写法律问题，不拼法规名/条号
  - `keyword` 建议传法规完整名称；不确定时先用 `law_statute_list` 查全称；没把握时不传（传错会连带过滤掉正确结果）
  - `area` 支持空格分隔的多地域组合（如 `"全国 北京"`），逗号无效；多地域会按相关度竞争名额，建议按地域分别调用
  - `timeliness` 默认「是」（仅现行有效），`"全部"` 放开历史版本；非法值改为返回 `isError:true`

## [1.1.0] - 2026-10-27

- **适配 DSH 0.2.1-rc.2**：peer 依赖升级到 `@deepseek-ai/dsh-mcp-client@0.2.1-rc.2`、`dsh-storage-domain@0.2.1-rc.2`、`schemastery@~3.18.5`、`cordis@~4.0.5`
- **fix**: 法律之星只支持 2025 版 MCP `initialize`，DSH 0.2.x 会先发 `server/discover`；新增 fetch 层 404 兼容探测，避免服务器始终 disconnected
- **fix**: `lawstar_connect()` 无参数时复用已持久化的 Key；不再被默认空 `config.apiKey` 拦住
- **fix**: 存储域改为 `domain.table('credentials')`，兼容 0.2.x；旧 `domain.tables.get` 保留回退
- **fix**: mcp-client 条目改为完整配置覆盖，不再读取旧 `entry.options.config`
- **feat**: 工具清单补充 `law_point_balance`，当前共 7 个
- **docs**: README 改为 desktop/web 双 profile 安装说明，增加 0.2.x 兼容说明与集成验证结果

## [1.0.2] - 2026-09-20

- **chore**: peer 依赖对齐 DSH 0.1.5（`@deepseek-ai/cordis@^4.0.2` 取代 `cordis`；`@deepseek-ai/dsh-mcp-client@^0.1.5-rc.2`）。运行时代码无改动，向后兼容

## [1.0.1] - 2026-08-24

- **fix**: `lawstar_connect` 不再谎报"已连接即可用"——配置后轮询等待 mcp-client 工具就绪（默认 10s，可配 `onlineWaitMs`），超时明确提示"正在后台挂载"
- **feat**: `lawstar_connect` 连接前真实校验 API Key（向端点发 tools/list），Key 无效/网络不通直接返回失败并提示，不再因 `failOnStartupError:false` 静默成功
- **feat**: `lawstar_status` 区分"已配置 Key"与"工具在线"两种状态（`toolsOnline`）
- **docs**: README 注明工具挂载有数秒异步延迟

## [1.0.0] - 2026-08-24

- **feat**: 法律之星 MCP API Key 插件首发（单端点 Streamable HTTP + 静态 Bearer Key，npm 包 `@law-star-cn/lawstar-dsh-mcp`）
- 对话工具：`lawstar_connect` / `lawstar_status` / `lawstar_disconnect`
- 受管 MCP 服务器：`mcp-lawstar`（serverName=`lawstar`），覆盖 6 大工具：
  `law_semantic_search`、`law_semantic_clause`、`law_statute_list`、
  `law_article_recognition`、`law_hallucination_check`、`law_law_reference`
- API Key 持久化于 DSH 存储域（`~/.dsh/storages`，0700），重启自动恢复连接
- 通过 `ctx.loader` 动态配置 `@deepseek-ai/dsh-mcp-client` 条目并注入 Bearer header
- 独立存储域（`lawstar_mcp`），与其它插件可共存
