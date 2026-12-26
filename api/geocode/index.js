module.exports = async function (context, req) {
  const { geocodeAddress } = await import('../lib/lookup.mjs')
  const query = req.query.q || ''
  const result = await geocodeAddress(query)
  context.res = {
    status: result.ok ? 200 : 404,
    headers: { 'Content-Type': 'application/json' },
    body: result,
  }
}
