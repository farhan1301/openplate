import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { runnerImport } from 'vite'

const { module: { SearchField } } = await runnerImport('/src/components/ui.jsx', {
  configFile: false,
  logLevel: 'silent',
})

const render = (value) => renderToStaticMarkup(h(SearchField, {
  value,
  onChange() {},
  placeholder: 'Search meals',
}))

test('the search input has an accessible name and a keyboard focus outline', () => {
  const markup = render('')
  const input = markup.match(/<input\b[^>]*type="search"[^>]*>/)?.[0] ?? ''

  assert.match(input, /\baria-label="Search meals"/)
  assert.match(input, /\bfocus-visible:outline-2\b/)
  assert.doesNotMatch(markup, /\baria-label="Clear search"/)
})

test('a populated search has a clear button outside a label', () => {
  const markup = render('Soup')

  assert.match(markup, /<button\b[^>]*type="button"[^>]*aria-label="Clear search"/)
  assert.doesNotMatch(markup, /<label\b[^>]*>.*<button\b[^>]*aria-label="Clear search"/)
})
