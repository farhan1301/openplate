import assert from 'node:assert/strict'
import test from 'node:test'
import { foodEmoji } from '../src/lib/foodArt.js'

test('unknown cuisine and category labels fall back to a food emoji', () => {
  assert.equal(foodEmoji('Daily special', { cuisine: ' __proto__ ', kind: 'restaurant' }), '🏪')
  assert.equal(foodEmoji('Daily special', { category: 'Constructor' }), '🍽️')
})

test('known labels still use their emoji after normalization', () => {
  assert.equal(foodEmoji('Daily special', { cuisine: ' Thai ' }), '🍜')
  assert.equal(foodEmoji('Daily special', { cuisine: '__proto__', category: ' Lunch ' }), '🥗')
})
