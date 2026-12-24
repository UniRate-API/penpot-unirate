// Rate lookup used by the plugin panel (index.html). Browser fetch, no deps.
// Also loaded by the Node test suite.
var UniRate = (function () {
  var API_BASE = 'https://api.unirateapi.com'

  function parsePair (input) {
    var parts = String(input || '').toUpperCase().trim().split(/[\s,>\-→]+/).filter(Boolean)
    if (parts.length === 1 && /^[A-Z]{6}$/.test(parts[0])) parts = [parts[0].slice(0, 3), parts[0].slice(3)]
    if (parts.length !== 2 || !/^[A-Z]{3}$/.test(parts[0]) || !/^[A-Z]{3}$/.test(parts[1])) return null
    return { from: parts[0], to: parts[1] }
  }

  function rateUrl (apiKey, from, to) {
    return API_BASE + '/api/rates?api_key=' + encodeURIComponent(apiKey) +
      '&from=' + encodeURIComponent(from) + '&to=' + encodeURIComponent(to)
  }

  function readRate (status, body) {
    if (status === 401 || status === 403) throw new Error('UniRate rejected the API key (HTTP ' + status + '). Get a free key at unirateapi.com.')
    if (status === 429) throw new Error('UniRate rate limit reached, try again in a minute.')
    if (status < 200 || status >= 300) throw new Error('UniRate request failed (HTTP ' + status + ').')
    var rate = body && (body.rate !== undefined ? body.rate : body.result)
    rate = typeof rate === 'string' ? parseFloat(rate) : rate
    if (typeof rate !== 'number' || !isFinite(rate) || rate <= 0) throw new Error('UniRate returned no rate for that pair.')
    return rate
  }

  function fetchRate (fetchFn, apiKey, from, to) {
    return fetchFn(rateUrl(apiKey, from, to), { headers: { Accept: 'application/json' } }).then(function (res) {
      return res.json().then(function (body) { return readRate(res.status, body) },
        function () { return readRate(res.status, null) })
    })
  }

  return { parsePair: parsePair, rateUrl: rateUrl, readRate: readRate, fetchRate: fetchRate }
})()

if (typeof module !== 'undefined' && module.exports) module.exports = UniRate
