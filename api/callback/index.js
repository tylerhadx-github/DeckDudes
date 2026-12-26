const { getRedirectUri, allowedOrigins } = require('../lib/oauth')

const TOKEN_URL = 'https://github.com/login/oauth/access_token'
const PROVIDER = 'github'

function handshakeHtml(message, content, origins) {
  const payload = JSON.stringify(content)
  const originsJson = JSON.stringify(origins)
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Deck Dudes CMS Login</title>
  </head>
  <body>
    <p>Finishing GitHub login…</p>
    <script>
      (function () {
        var origins = ${originsJson};
        function originAllowed(origin) {
          var host = origin.replace(/^https?:\\/\\//, "");
          return origins.indexOf("*") !== -1 || origins.indexOf(host) !== -1;
        }
        var payload = ${payload};
        var messageType = ${JSON.stringify(message)};
        function finishWithoutOpener() {
          if (messageType === "success" && payload && payload.token) {
            localStorage.setItem("decap-cms-user", JSON.stringify({
              token: payload.token,
              provider: "github",
              backendName: "github"
            }));
            window.location.replace("/admin/");
            return;
          }
          document.body.textContent = (payload && payload.error) || "GitHub login did not finish.";
        }
        if (!window.opener) {
          finishWithoutOpener();
          return;
        }
        function receiveMessage(event) {
          if (!originAllowed(event.origin)) return;
          window.opener.postMessage(
            "authorization:${PROVIDER}:${message}:" + ${JSON.stringify(payload)},
            event.origin
          );
        }
        try {
          window.addEventListener("message", receiveMessage, false);
          window.opener.postMessage("authorizing:${PROVIDER}", "*");
        } catch (error) {
          finishWithoutOpener();
        }
      })();
    </script>
  </body>
</html>`
}

module.exports = async function (context, req) {
  const clientId = process.env.OAUTH_CLIENT_ID
  const clientSecret = process.env.OAUTH_CLIENT_SECRET
  const code = req.query.code
  const origins = allowedOrigins(req)

  if (!clientId || !clientSecret) {
    context.res = {
      status: 500,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
      body: handshakeHtml('error', { error: 'OAuth is not configured on the server.' }, origins),
    }
    return
  }

  if (!code) {
    context.res = {
      status: 400,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
      body: handshakeHtml('error', { error: 'Missing authorization code from GitHub.' }, origins),
    }
    return
  }

  try {
    const tokenResponse = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: getRedirectUri(req),
      }),
    })
    const tokenJson = await tokenResponse.json()
    if (!tokenResponse.ok || tokenJson.error || !tokenJson.access_token) {
      context.res = {
        status: 400,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
        body: handshakeHtml(
          'error',
          { error: tokenJson.error_description || tokenJson.error || 'GitHub token exchange failed.' },
          origins,
        ),
      }
      return
    }

    context.res = {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      },
      body: handshakeHtml('success', { token: tokenJson.access_token, provider: PROVIDER }, origins),
    }
  } catch (error) {
    context.res = {
      status: 500,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
      body: handshakeHtml('error', { error: error instanceof Error ? error.message : 'Unexpected OAuth error.' }, origins),
    }
  }
}
