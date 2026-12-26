module.exports = async function (context, req) {
  const { lookupFootprint } = await import('../lib/lookup.mjs')
  const lat = Number(req.query.lat)
  const lon = Number(req.query.lon)
  const result = await lookupFootprint(lat, lon)
  context.res = {
    status: result.ok ? 200 : 404,
    headers: { 'Content-Type': 'application/json' },
    body: result,
  }
}
