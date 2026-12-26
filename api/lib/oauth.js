function header(req, name) {
  const headers = req.headers || {}
  return headers[name] || headers[name.toLowerCase()] || ''
}

function getRedirectUri(req) {
  if (process.env.OAUTH_REDIRECT_URI) return process.env.OAUTH_REDIRECT_URI
  const host = header(req, 'x-forwarded-host') || header(req, 'host')
  const proto = header(req, 'x-forwarded-proto') || (host.includes('localhost') ? 'http' : 'https')
  if (host) return `${proto}://${host}/api/callback`
  return 'http://localhost:4280/api/callback'
}

function allowedOrigins(req) {
  const configured = (process.env.OAUTH_ORIGINS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
  const host = header(req, 'x-forwarded-host') || header(req, 'host')
  if (host && !configured.includes(host)) configured.push(host)
  for (const local of ['localhost:4280', 'localhost:5173', '127.0.0.1:4280']) {
    if (!configured.includes(local)) configured.push(local)
  }
  return configured.length ? configured : ['*']
}

module.exports = { getRedirectUri, allowedOrigins }
