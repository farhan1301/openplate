import assert from 'node:assert/strict'
import test from 'node:test'

process.env.SUPABASE_URL = 'https://fixture.invalid'
process.env.SUPABASE_ANON_KEY = 'fixture'
const { default: mcp } = await import('../api/mcp.js')

async function post(body) {
  const response = {
    setHeader() {},
    status(code) {
      this.statusCode = code
      return this
    },
    json(data) { this.body = data },
    end() {},
  }
  await mcp({ method: 'POST', headers: { authorization: 'Bearer fixture' }, body }, response)
  return response
}

test('initialize with null params is an Invalid params error, not a crash', async () => {
  const response = await post('{"jsonrpc":"2.0","id":1,"method":"initialize","params":null}')
  assert.equal(response.statusCode, 200)
  assert.deepEqual(response.body.error, { code: -32602, message: 'Invalid params: params must be an object.' })
  assert.equal(response.body.id, 1)
})

test('one malformed message does not break the rest of a batch', async () => {
  const response = await post(JSON.stringify([
    { jsonrpc: '2.0', id: 1, method: 'ping' },
    { jsonrpc: '2.0', id: 2, method: 'ping', params: [1] },
    { jsonrpc: '2.0', method: 'notifications/initialized', params: 'x' },
  ]))
  assert.equal(response.statusCode, 200)
  assert.deepEqual(response.body, [
    { jsonrpc: '2.0', id: 1, result: {} },
    { jsonrpc: '2.0', id: 2, error: { code: -32602, message: 'Invalid params: params must be an object.' } },
  ])
})

test('tools/call rejects a missing name or non-object arguments before calling Supabase', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => Response.json({}))
  for (const [params, message] of [
    [null, 'Invalid params: params must be an object.'],
    [{}, 'Invalid params: name must be a tool name.'],
    [{ name: 'set_stock', arguments: 'eggs' }, 'Invalid params: arguments must be an object.'],
    [{ name: 'set_stock', arguments: ['eggs'] }, 'Invalid params: arguments must be an object.'],
  ]) {
    const response = await post({ jsonrpc: '2.0', id: 7, method: 'tools/call', params })
    assert.deepEqual(response.body.error, { code: -32602, message }, JSON.stringify(params))
  }
  assert.equal(fetch.mock.callCount(), 0)
})

test('tools/call still treats missing or null arguments as empty', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => Response.json({ ok: true }))
  for (const params of [{ name: 'get_kitchen_snapshot' }, { name: 'get_kitchen_snapshot', arguments: null }]) {
    const response = await post({ jsonrpc: '2.0', id: 3, method: 'tools/call', params })
    assert.equal(response.body.result.isError, undefined)
  }
  assert.equal(fetch.mock.callCount(), 2)
})

test('an empty batch is an Invalid request error', async () => {
  const response = await post('[]')
  assert.equal(response.statusCode, 400)
  assert.deepEqual(response.body, { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid request: empty batch.' } })
})
