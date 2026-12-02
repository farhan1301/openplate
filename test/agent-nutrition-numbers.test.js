import assert from 'node:assert/strict'
import test from 'node:test'

process.env.SUPABASE_URL = 'https://fixture.invalid'
process.env.SUPABASE_ANON_KEY = 'fixture'
const { default: write } = await import('../api/agent/write.js')
const { default: mcp } = await import('../api/mcp.js')

async function post(handler, body) {
  const response = {
    setHeader() {},
    status(code) {
      this.statusCode = code
      return this
    },
    json(data) { this.body = data },
  }
  await handler({ method: 'POST', headers: { authorization: 'Bearer fixture' }, body }, response)
  return response
}

test('nutrition writes reject overflowing numbers before calling Supabase', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => Response.json({}))
  for (const [action, args, field] of [
    ['set_nutrition_goals', '{"calories":1e309}', 'calories'],
    ['set_meal_nutrition', '{"meal":"Porridge","protein":-1e309}', 'protein'],
    ['log_food', '{"name":"Porridge","calories":240,"servings":1e309}', 'servings'],
    ['update_food_log', '{"entry":"fixture","fiber":1e309}', 'fiber'],
  ]) {
    const response = await post(write, `{"action":"${action}","args":${args}}`)
    assert.equal(response.statusCode, 400, action)
    assert.equal(response.body.error, `${field} must be a finite number.`)
  }
  assert.equal(fetch.mock.callCount(), 0)
})

test('MCP reports an error when a nutrition value overflows', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => Response.json({}))
  const response = await post(mcp, `{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": { "name": "set_nutrition_goals", "arguments": { "calories": 1e309 } }
  }`)
  assert.equal(response.statusCode, 200)
  assert.equal(response.body.result.isError, true)
  assert.equal(response.body.result.content[0].text, 'Error: calories must be a finite number.')
  assert.equal(fetch.mock.callCount(), 0)
})

test('nutrition writes preserve explicit null, zero, and fractional values', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => Response.json({}))
  const args = { meal: 'Porridge', calories: null, protein: 0, fiber: 3.5 }
  const response = await post(write, { action: 'set_meal_nutrition', args })

  assert.equal(response.statusCode, 200)
  assert.equal(fetch.mock.callCount(), 1)
  assert.deepEqual(JSON.parse(fetch.mock.calls[0].arguments[1].body).p_args, args)
})

test('fitness, supplement and kitchen writes also reject overflowing numbers', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => Response.json({}))
  for (const [action, args, field] of [
    ['log_body', '{"weight":1e309}', 'weight'],
    ['log_workout', '{"title":"Run","duration_minutes":1e309}', 'duration_minutes'],
    ['save_routine', '{"name":"Push","exercises":[{"name":"Bench","weight":-1e309}]}', 'exercises'],
    ['create_meal', '{"name":"Soup","prep_time_minutes":1e309}', 'prep_time_minutes'],
  ]) {
    const response = await post(write, `{"action":"${action}","args":${args}}`)
    assert.equal(response.statusCode, 400, action)
    assert.equal(response.body.error, `${field} must be a finite number.`)
  }
  assert.equal(fetch.mock.callCount(), 0)
})
