import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { runnerImport } from 'vite'

const { module: { default: UndoToast } } = await runnerImport('/src/components/UndoToast.jsx', {
  configFile: false,
  logLevel: 'silent',
})

const render = (message) => renderToStaticMarkup(createElement(UndoToast, { message, onUndo() {} }))
const status = (html) => html.match(/<div\b([^>]*role="status"[^>]*)>([^<]*)<\/div>/)

test('Undo toast renders an empty live region before it has a message', () => {
  const html = render(undefined)
  const region = status(html)

  assert.ok(region, html)
  assert.match(region[1], /class="sr-only"/)
  assert.equal(region[2], '')
  assert.doesNotMatch(html, /<button\b/)
})

test('Undo toast announces the message and keeps the Undo button outside the live region', () => {
  const message = 'Deleted “Tomato Soup”'
  const html = render(message)
  const region = status(html)

  assert.ok(region, html)
  assert.equal(region[1], status(render(undefined))[1])
  assert.equal(region[2], message)
  assert.match(html, /<button\b[^>]*type="button"[^>]*>.*Undo<\/button>/)
})
