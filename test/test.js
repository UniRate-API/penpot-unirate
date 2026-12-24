// Offline tests for plugin.js and rates.js. Node stdlib only.
// LIVE=1 with UNIRATE_API_KEY set also runs one real rate lookup.
'use strict'
const assert = require('assert')
const fs = require('fs')
const path = require('path')
const vm = require('vm')
const dir = path.join(__dirname, '..', 'plugin')
const p = require(path.join(dir, 'plugin.js'))
const r = require(path.join(dir, 'rates.js'))

let passed = 0
async function t (name, fn) {
  try { await fn(); passed++; console.log('ok   ' + name) } catch (e) { console.log('FAIL ' + name + ': ' + e.message); process.exitCode = 1 }
}

;(async () => {
  await t('parsePair space', () => assert.deepStrictEqual(r.parsePair('usd eur'), { from: 'USD', to: 'EUR' }))
  await t('parsePair arrow', () => assert.deepStrictEqual(r.parsePair('GBP → JPY'), { from: 'GBP', to: 'JPY' }))
  await t('parsePair joined', () => assert.deepStrictEqual(r.parsePair('USDEUR'), { from: 'USD', to: 'EUR' }))
  await t('parsePair invalid', () => { assert.strictEqual(r.parsePair('dollars'), null); assert.strictEqual(r.parsePair(''), null) })
  await t('format integer', () => assert.strictEqual(p.formatAmount(93.6, '100'), '94'))
  await t('format thousands', () => assert.strictEqual(p.formatAmount(1215.3, '1,299.00'), '1,215.30'))
  await t('convert symbol', () => assert.deepStrictEqual(p.convertText('$1,299.00', 0.5, 'USD', 'EUR'), { text: '€649.50', count: 1 }))
  await t('convert multiple + iso', () => assert.deepStrictEqual(p.convertText('From 10 USD to 20 USD', 2, 'USD', 'GBP'), { text: 'From 20 GBP to 40 GBP', count: 2 }))
  await t('convert to code without symbol', () => assert.strictEqual(p.convertText('$100', 3.67, 'USD', 'AED').text, 'AED 367'))
  await t('applyToShapes only text + only with amounts', () => {
    const shapes = [{ type: 'text', characters: '$10' }, { type: 'rectangle' }, { type: 'text', characters: 'Buy' }]
    assert.deepStrictEqual(p.applyToShapes(shapes, { from: 'USD', to: 'EUR', rate: 0.5 }), { layers: 1, amounts: 1 })
    assert.strictEqual(shapes[0].characters, '€5')
    assert.strictEqual(shapes[2].characters, 'Buy')
  })
  await t('applyToShapes rejects bad message', () => {
    const shapes = [{ type: 'text', characters: '$10' }]
    assert.ok(p.applyToShapes(shapes, { from: 'usd', to: 'EUR', rate: 1 }).error)
    assert.ok(p.applyToShapes(shapes, { from: 'USD', to: 'EUR', rate: -1 }).error)
    assert.ok(p.applyToShapes(shapes, { from: 'USD', to: 'EUR', rate: '2' }).error)
    assert.strictEqual(shapes[0].characters, '$10')
  })
  await t('rateUrl encodes', () => assert.strictEqual(r.rateUrl('a b', 'USD', 'EUR'), 'https://api.unirateapi.com/api/rates?api_key=a%20b&from=USD&to=EUR'))
  await t('readRate number/string', () => { assert.strictEqual(r.readRate(200, { rate: 0.93 }), 0.93); assert.strictEqual(r.readRate(200, { rate: '0.93' }), 0.93) })
  await t('readRate errors', () => {
    assert.throws(() => r.readRate(401, {}), /API key/)
    assert.throws(() => r.readRate(429, {}), /rate limit/)
    assert.throws(() => r.readRate(200, {}), /no rate/)
  })
  await t('fetchRate mock + non-json', async () => {
    const ok = () => Promise.resolve({ status: 200, json: () => Promise.resolve({ rate: 0.9 }) })
    assert.strictEqual(await r.fetchRate(ok, 'k', 'USD', 'EUR'), 0.9)
    const bad = () => Promise.resolve({ status: 500, json: () => Promise.reject(new Error('html')) })
    await assert.rejects(r.fetchRate(bad, 'k', 'USD', 'EUR'), /HTTP 500/)
  })
  await t('plugin sandbox: open, selection report, convert message', () => {
    const sent = []
    let onMsg, onSel, opened
    const shapes = [{ type: 'text', characters: 'Pro plan $1,200 / year' }]
    const J = (o) => JSON.parse(JSON.stringify(o))
    const penpot = {
      selection: shapes,
      ui: { open: (n, u, o) => { opened = { n, u, o } }, sendMessage: (m) => sent.push(m), onMessage: (cb) => { onMsg = cb } },
      on: (ev, cb) => { if (ev === 'selectionchange') onSel = cb }
    }
    vm.runInNewContext(fs.readFileSync(path.join(dir, 'plugin.js'), 'utf8'), { penpot })
    assert.strictEqual(opened.u, '')
    onMsg({ type: 'ready' })
    assert.deepStrictEqual(J(sent.pop()), { type: 'selection', texts: 1 })
    onSel()
    assert.strictEqual(sent.pop().texts, 1)
    onMsg({ type: 'convert', from: 'USD', to: 'EUR', rate: 0.5 })
    assert.deepStrictEqual(J(sent.pop()), { layers: 1, amounts: 1, type: 'converted' })
    assert.strictEqual(shapes[0].characters, 'Pro plan €600 / year')
    onMsg('junk'); onMsg(null)
  })
  await t('manifest v2 + files exist', () => {
    const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'))
    assert.strictEqual(m.version, 2)
    for (const f of [m.code, m.icon, 'index.html', 'rates.js']) assert.ok(fs.existsSync(path.join(dir, f)), f)
    assert.deepStrictEqual(m.permissions, ['content:write'])
  })
  await t('panel inline script compiles', () => {
    const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8')
    const m = html.match(/<script>([\s\S]*?)<\/script>/)
    assert.ok(m)
    new vm.Script(m[1])
  })
  if (process.env.LIVE === '1' && process.env.UNIRATE_API_KEY) {
    await t('live USD->EUR rate', async () => {
      const rate = await r.fetchRate(fetch, process.env.UNIRATE_API_KEY, 'USD', 'EUR')
      assert.ok(rate > 0.5 && rate < 2, String(rate))
    })
  }
  if (process.env.FORCE_FAIL === '1') await t('forced failure', () => assert.fail('negative control'))
  console.log(passed + ' passed')
})()
