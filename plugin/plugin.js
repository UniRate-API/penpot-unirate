// UniRate for Penpot: convert prices in selected text layers to another
// currency with live exchange rates from https://unirateapi.com
//
// Runs in the Penpot plugin sandbox. No dependencies. The panel (index.html)
// fetches the rate and posts it here; this file only rewrites text layers.
// The pure helpers are also loaded by the Node test suite (test/test.js).

var SYMBOLS = {
  USD: '$', EUR: '€', GBP: '£', JPY: '¥', INR: '₹', KRW: '₩',
  NGN: '₦', PHP: '₱', THB: '฿', TRY: '₺', UAH: '₴', ILS: '₪',
  VND: '₫', RUB: '₽', PLN: 'zł', CHF: 'CHF'
}

// 1,299.99 | 1299.99 | 1299 | 0.5  (US/UK style separators)
var AMOUNT_RE = /\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g

function formatAmount (value, original) {
  var dot = original.indexOf('.')
  var decimals = dot === -1 ? 0 : original.length - dot - 1
  if (decimals > 0 && decimals < 2) decimals = 2
  var fixed = value.toFixed(decimals)
  if (original.indexOf(',') === -1) return fixed
  var intPart = fixed.split('.')[0]
  var frac = fixed.split('.')[1]
  intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return frac === undefined ? intPart : intPart + '.' + frac
}

function convertText (text, rate, from, to) {
  var fromSym = SYMBOLS[from]
  var toSym = SYMBOLS[to] || to
  if (/[A-Za-z]$/.test(toSym)) toSym += ' '
  var count = 0
  var out = String(text).replace(AMOUNT_RE, function (match) {
    count++
    return formatAmount(parseFloat(match.replace(/,/g, '')) * rate, match)
  })
  if (fromSym) {
    out = out.split(fromSym + ' ').join(toSym).split(fromSym).join(toSym)
  }
  out = out.replace(new RegExp('\\b' + from + '\\b', 'g'), to)
  return { text: out.replace(/ {2,}/g, ' '), count: count }
}

function isCode (c) { return typeof c === 'string' && /^[A-Z]{3}$/.test(c) }

// Apply a conversion message from the panel to a list of shapes.
function applyToShapes (shapes, msg) {
  if (!msg || !isCode(msg.from) || !isCode(msg.to) || typeof msg.rate !== 'number' || !isFinite(msg.rate) || msg.rate <= 0) {
    return { error: 'Bad conversion request' }
  }
  var layers = 0
  var amounts = 0
  ;(shapes || []).forEach(function (shape) {
    if (!shape || shape.type !== 'text' || typeof shape.characters !== 'string') return
    var res = convertText(shape.characters, msg.rate, msg.from, msg.to)
    if (res.count) {
      shape.characters = res.text
      layers++
      amounts += res.count
    }
  })
  return { layers: layers, amounts: amounts }
}

function textCount (shapes) {
  return (shapes || []).filter(function (s) { return s && s.type === 'text' }).length
}

if (typeof penpot !== 'undefined') {
  penpot.ui.open('UniRate currency converter', '', { width: 300, height: 380 })
  var report = function () { penpot.ui.sendMessage({ type: 'selection', texts: textCount(penpot.selection) }) }
  penpot.on('selectionchange', report)
  penpot.ui.onMessage(function (msg) {
    if (!msg || typeof msg !== 'object') return
    if (msg.type === 'ready') return report()
    if (msg.type === 'convert') {
      var result = applyToShapes(penpot.selection, msg)
      result.type = 'converted'
      penpot.ui.sendMessage(result)
    }
  })
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { formatAmount: formatAmount, convertText: convertText, applyToShapes: applyToShapes, textCount: textCount }
}
