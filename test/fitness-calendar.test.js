import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'

// The Fitness tab's calendar must agree with meals_fitness_day_status() and
// meals_fitness_week_count() in supabase/migrations/*_fitness.sql, which agents read.
const load = (file) => runnerImport(file, {
  configFile: false,
  logLevel: 'silent',
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('https://fixture.invalid'),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('fixture'),
  },
}).then(({ module }) => module)

const { buildCalendar, weekdayOf, mondayOf, addMonths, monthEnd, formatDays } = await load('/src/lib/fitness.js')
const { addDays, today } = await load('/src/lib/nutrition.js')

test('weekdays and weeks run Monday to Sunday', () => {
  assert.equal(weekdayOf('2026-12-07'), 'mon')
  assert.equal(weekdayOf('2026-12-13'), 'sun')
  assert.equal(mondayOf('2026-12-13'), '2026-12-07')
  assert.equal(mondayOf('2026-12-07'), '2026-12-07')
  assert.equal(mondayOf('2027-01-01'), '2026-12-28')
})

test('month helpers handle short months and year ends', () => {
  assert.equal(addMonths('2026-01-31', 1), '2026-02-01')
  assert.equal(addMonths('2026-12-15', 1), '2027-01-01')
  assert.equal(addMonths('2026-01-15', -1), '2025-12-01')
  assert.equal(monthEnd('2028-02-10'), '2028-02-29')
  assert.equal(monthEnd('2026-02-10'), '2026-02-28')
  assert.equal(monthEnd('2026-12-01'), '2026-12-31')
})

test('gym days are listed in week order', () => {
  assert.equal(formatDays(['fri', 'mon', 'wed']), 'Mon, Wed, Fri')
  assert.equal(formatDays(['sun', 'sat', 'fri', 'thu', 'wed', 'tue', 'mon']), 'Every day')
  assert.equal(formatDays(null), '')
})

test('a logged day shows what was logged, with a workout beating a skip or rest', () => {
  const day = addDays(today(), -3)
  const other = addDays(today(), -4)
  const calendar = buildCalendar([
    { done_on: day, status: 'skipped' },
    { done_on: day, status: 'done' },
    { done_on: other, status: 'rest' },
    { done_on: other, status: 'skipped' },
  ], { gym_days: [] }, null)
  assert.equal(calendar.statusOf(day), 'done')
  assert.equal(calendar.statusOf(other), 'missed')

  const rest = buildCalendar([{ done_on: other, status: 'rest' }], { gym_days: [weekdayOf(other)] }, other)
  assert.equal(rest.statusOf(other), 'rest')
})

test('an unlogged gym day is planned from today on and missed once it passes', () => {
  const now = today()
  const gymDay = { gym_days: [weekdayOf(now)] }
  const lastWeek = addDays(now, -7)
  const calendar = buildCalendar([], gymDay, addDays(now, -14))

  assert.equal(calendar.statusOf(now), 'planned')
  assert.equal(calendar.statusOf(addDays(now, 7)), 'planned')
  assert.equal(calendar.statusOf(lastWeek), 'missed')
  assert.equal(calendar.statusOf(addDays(now, 1)), null, 'not a gym day')
})

test('passed gym days only count as missed from the first workout ever logged', () => {
  const now = today()
  const gymDay = { gym_days: [weekdayOf(now)] }
  const lastWeek = addDays(now, -7)

  assert.equal(buildCalendar([], gymDay, null).statusOf(lastWeek), null, 'no workouts logged yet')
  assert.equal(buildCalendar([], gymDay, addDays(lastWeek, 1)).statusOf(lastWeek), null, 'before the first workout')
  assert.equal(buildCalendar([], gymDay, lastWeek).statusOf(lastWeek), 'missed', 'on the day of the first workout')
  assert.equal(buildCalendar([], null, lastWeek).statusOf(lastWeek), null, 'no training goals yet')
})

test('the week count is distinct days with a workout, Monday to Sunday', () => {
  const monday = '2026-12-07'
  const calendar = buildCalendar([
    { done_on: '2026-12-06', status: 'done' },
    { done_on: monday, status: 'done' },
    { done_on: monday, status: 'done' },
    { done_on: '2026-12-09', status: 'skipped' },
    { done_on: '2026-12-10', status: 'rest' },
    { done_on: '2026-12-13', status: 'done' },
    { done_on: '2026-12-14', status: 'done' },
  ], { gym_days: [] }, null)

  assert.equal(calendar.weekCount(monday), 2)
  assert.equal(calendar.weekCount('2026-11-30'), 1)
})
