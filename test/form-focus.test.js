import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { runnerImport } from 'vite'

const { module: { TextInput, TextArea } } = await runnerImport('/src/components/ui.jsx', {
  configFile: false,
  logLevel: 'silent',
})

for (const [name, Component, tag] of [['TextInput', TextInput, 'input'], ['TextArea', TextArea, 'textarea']]) {
  test(`${name} keeps the keyboard focus outline inside the field`, () => {
    const markup = renderToStaticMarkup(h(Component, { value: '', onChange() {} }))
    const control = markup.match(new RegExp(`<${tag}\\b[^>]*>`))?.[0] ?? ''
    const classes = control.match(/\bclass="([^"]*)"/)?.[1].split(' ') ?? []

    assert.ok(!classes.includes('focus:outline-none'), 'the field should preserve the shared focus outline')
    assert.ok(classes.includes('focus-visible:-outline-offset-2'), 'the outline should fit inside clipped form groups')
  })
}
