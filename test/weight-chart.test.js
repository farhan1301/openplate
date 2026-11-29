import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const vite = await createServer({
  configFile: false,
  envDir: false,
  oxc: { jsx: { runtime: 'automatic' } },
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('https://fixture.invalid'),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('fixture'),
  },
  server: { middlewareMode: true, watch: null, ws: false },
})
after(() => vite.close())

const { default: WeightChart } = await vite.ssrLoadModule('/src/components/WeightChart.jsx')
const { addDays, today } = await vite.ssrLoadModule('/src/lib/nutrition.js')

for (const [description, latestWeight] of [['flat', 75], ['nearly flat', 75.02]]) {
  test(`the weight chart spaces its axis labels for a ${description} trend`, () => {
    const day = today()
    const body = [
      { measured_on: addDays(day, -7), weight: 75 },
      { measured_on: day, weight: latestWeight },
    ]
    const markup = renderToStaticMarkup(createElement(WeightChart, { body, unit: 'kg' }))
    const ticks = [...markup.matchAll(/<text\b[^>]*\by="([^"]+)"[^>]*\btext-anchor="end"[^>]*>([\d.-]+)<\/text>/g)]
    assert.deepEqual(ticks.map(([, , label]) => Number(label)), [74.5, 75, 75.5])
    const [bottom, middle, top] = ticks.map(([, y]) => Number(y))
    assert.ok(bottom > middle && middle > top)
  })
}
