import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Config, installLegacyProtocolCompat } from '../lib/index.js';
import { buildEntryConfig, entryIdFor, provisionEntry } from '../lib/mcp-provision.js';
import { registerTools } from '../lib/tools.js';
import { DEFAULT_ENDPOINT, DEFAULT_ENTRY_PREFIX, LAWSTAR_TOOLS, REQUEST_TIMEOUT_MS } from '../lib/constants.js';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('manifest: 1.3.0 声明支持 DSH 0.3.0-rc.2 与对应运行时依赖', () => {
  assert.equal(pkg.version, '1.3.0');
  assert.equal(pkg.engines.dsh, '^0.3.0-rc.2');
  assert.equal(pkg.engines.node, '^24.22.3 || >=26.13.1');
  assert.equal(pkg.peerDependencies['@deepseek-ai/dsh-mcp-client'], '0.3.0-rc.2');
  assert.equal(pkg.peerDependencies['@deepseek-ai/dsh-storage-domain'], '0.3.0-rc.2');
  assert.equal(pkg.peerDependencies['@deepseek-ai/schemastery'], '~3.20.0');
  assert.equal(pkg.peerDependencies['@deepseek-ai/cordis'], '~4.2.0');
  assert.equal(pkg.peerDependencies.zod, '^4.6.6');
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');
});

test('constants: 法律之星覆盖 7 个工具', () => {
  assert.equal(LAWSTAR_TOOLS.length, 7);
  assert.ok(LAWSTAR_TOOLS.includes('law_semantic_search'));
  assert.ok(LAWSTAR_TOOLS.includes('law_semantic_clause'));
  assert.ok(LAWSTAR_TOOLS.includes('law_statute_list'));
  assert.ok(LAWSTAR_TOOLS.includes('law_article_recognition'));
  assert.ok(LAWSTAR_TOOLS.includes('law_hallucination_check'));
  assert.ok(LAWSTAR_TOOLS.includes('law_law_reference'));
  assert.ok(LAWSTAR_TOOLS.includes('law_point_balance'));
});

test('constants: 默认端点与超时', () => {
  assert.equal(DEFAULT_ENDPOINT, 'https://api.law-star.com/mcp/point');
  assert.ok(REQUEST_TIMEOUT_MS > 0);
});

test('mcp-provision: entryIdFor 固定单条目 mcp-lawstar', () => {
  assert.equal(entryIdFor({}), DEFAULT_ENTRY_PREFIX);
  assert.equal(entryIdFor({ mcpEntryPrefix: 'custom' }), 'custom');
});

test('mcp-provision: DSH 0.3 mcp-client streamable-http config', () => {
  const config = buildEntryConfig(
    { endpoint: DEFAULT_ENDPOINT, serverName: 'lawstar' },
    { endpoint: DEFAULT_ENDPOINT, serverName: 'lawstar', apiKey: 'test-key' },
  );
  assert.equal(config.transport, 'streamable-http');
  assert.equal(config.serverName, 'lawstar');
  assert.equal(config.url, DEFAULT_ENDPOINT);
  assert.equal(config.headers.Authorization, 'Bearer test-key');
});

test('mcp-provision: 首次连接通过 Loader 创建受管 mcp-lawstar 条目', async () => {
  const calls = [];
  const ctx = {
    loader: {
      resolve() { throw new Error('cannot resolve entry'); },
      async create(options) { calls.push(options); },
      async update() { throw new Error('update should not be called for a missing entry'); },
    },
  };
  const cred = { endpoint: DEFAULT_ENDPOINT, serverName: 'lawstar', apiKey: 'test-key' };
  const id = await provisionEntry(ctx, { mcpEntryPrefix: DEFAULT_ENTRY_PREFIX }, cred);
  assert.equal(id, 'mcp-lawstar');
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], {
    id: 'mcp-lawstar',
    name: '@deepseek-ai/dsh-mcp-client',
    config: {
      transport: 'streamable-http',
      serverName: 'lawstar',
      url: DEFAULT_ENDPOINT,
      headers: { Authorization: 'Bearer test-key' },
    },
    disabled: false,
  });
});

test('mcp-provision: 已存在的受管条目用完整 config 更新', async () => {
  const calls = [];
  const ctx = {
    loader: {
      resolve(id) { assert.equal(id, 'mcp-lawstar'); return {}; },
      async create() { throw new Error('create should not be called for an existing entry'); },
      async update(id, options) { calls.push([id, options]); },
    },
  };
  const cred = { endpoint: DEFAULT_ENDPOINT, serverName: 'lawstar', apiKey: 'new-key' };
  await provisionEntry(ctx, { mcpEntryPrefix: DEFAULT_ENTRY_PREFIX }, cred);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], 'mcp-lawstar');
  assert.equal(calls[0][1].disabled, false);
  assert.equal(calls[0][1].config.headers.Authorization, 'Bearer new-key');
});

test('Config: 在 DSH 0.3 的 schemastery 上解析默认值', () => {
  const config = Config({});
  assert.equal(config.endpoint, DEFAULT_ENDPOINT);
  assert.equal(config.serverName, 'lawstar');
  assert.equal(config.mcpEntryPrefix, DEFAULT_ENTRY_PREFIX);
  assert.equal(config.persistTokens, true);
  assert.equal(config.onlineWaitMs, 10000);
});

test('legacy 握手兼容层: 仅把法律之星域的 server/discover 探测转为 404', async () => {
  const original = globalThis.fetch;
  const forwarded = [];
  globalThis.fetch = async (input, init) => {
    forwarded.push([String(input), init?.method]);
    return new Response('original', { status: 200 });
  };
  try {
    installLegacyProtocolCompat({ info() {}, warn() {} });
    assert.notEqual(globalThis.fetch, original);
    const probe = await globalThis.fetch('https://api.law-star.com/mcp/point', {
      method: 'POST',
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'server/discover' }),
    });
    assert.equal(probe.status, 404);
    assert.equal(forwarded.length, 0);
    // 非 discover 请求与其他域名必须原样透传。
    await globalThis.fetch('https://api.law-star.com/mcp/point', {
      method: 'POST',
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
    });
    await globalThis.fetch('https://example.com/mcp/point', {
      method: 'POST',
      body: JSON.stringify({ method: 'server/discover' }),
    });
    assert.equal(forwarded.length, 2);
    // 重复安装保持幂等，不会叠加包装层。
    installLegacyProtocolCompat({ info() {}, warn() {} });
    const again = await globalThis.fetch('https://api.law-star.com/mcp/point', {
      method: 'POST',
      body: JSON.stringify({ method: 'server/discover' }),
    });
    assert.equal(again.status, 404);
    assert.equal(forwarded.length, 2);
  } finally {
    globalThis.fetch = original;
  }
});

test('tools: 3 个管理工具符合 DSH 0.3 register/output 契约并可释放', async () => {
  const defs = new Map();
  const disposed = [];
  const ctx = {
    tools: {
      register(definition) {
        assert.equal(defs.has(definition.name), false);
        defs.set(definition.name, definition);
        return () => disposed.push(definition.name);
      },
    },
  };
  const api = {
    async connect(args) { return { ok: true, message: `connected:${args.apiKey}` }; },
    async status() { return { ok: true, message: 'online' }; },
    async disconnect() { return { ok: true, message: 'disconnected' }; },
  };
  const dispose = registerTools(ctx, api);
  assert.deepEqual([...defs.keys()], ['lawstar_connect', 'lawstar_status', 'lawstar_disconnect']);
  for (const definition of defs.values()) {
    assert.equal(typeof definition.execute, 'function');
    assert.equal(definition.output.schema.type, 'object');
    assert.deepEqual(definition.output.render({}, { ok: true, message: 'hi' }), [{ type: 'text', text: 'hi' }]);
  }
  const signal = new AbortController().signal;
  assert.equal((await defs.get('lawstar_connect').execute({ apiKey: 'k' }, { signal })).message, 'connected:k');
  assert.equal((await defs.get('lawstar_status').execute({}, { signal })).message, 'online');
  assert.equal((await defs.get('lawstar_disconnect').execute({}, { signal })).message, 'disconnected');
  dispose();
  assert.deepEqual(disposed.sort(), ['lawstar_connect', 'lawstar_disconnect', 'lawstar_status']);
});

test('常量与受管条目 id 无真实污点（不含命令注入分隔符）', () => {
  for (const entry of [DEFAULT_ENDPOINT, DEFAULT_ENTRY_PREFIX, ...LAWSTAR_TOOLS]) {
    assert.ok(!/[\r\n`$|<>;&]/.test(entry), `不应包含 shell 元字符: ${entry}`);
  }
});
