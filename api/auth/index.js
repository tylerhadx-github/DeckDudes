const { getRedirectUri } = require('../lib/oauth')

const AUTHORIZE_URL = 'https://github.com/login/oauth/authorize'
const SCOPES = 'repo user'

module.exports = async function (context, req) {
  const clientId = process.env.OAUTH_CLIENT_ID
  if (!clientId) {
    context.res = {
      status: 500,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      body: 'OAuth is not configured (missing OAUTH_CLIENT_ID).',
    }
    return
  }

  const redirectUri = getRedirectUri(req)
  const authorize = new URL(AUTHORIZE_URL)
  authorize.searchParams.set('client_id', clientId)
  authorize.searchParams.set('redirect_uri', redirectUri)
  authorize.searchParams.set('scope', SCOPES)
  authorize.searchParams.set('state', crypto.randomUUID())

  context.res = {
    status: 302,
    headers: {
      Location: authorize.toString(),
      'Cache-Control': 'no-store',
    },
  }
}
