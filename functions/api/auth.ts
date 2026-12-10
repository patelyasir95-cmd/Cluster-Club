/* eslint-disable @typescript-eslint/no-explicit-any */
// CMS login.
//
// This route sits behind Cloudflare Access, so only people on the allowed
// email list ever reach it (they sign in with a one-time code sent to their
// email). Once Access has let someone in, we verify its signed login token and
// hand the CMS the site's editing token, so editors never need a GitHub account.
//
// If the editing token isn't set up, we fall back to the normal GitHub login.

const b64urlToBytes = (s: string) => {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

// Returns the signed-in editor's email if Cloudflare Access's token is valid.
async function verifyAccessJwt(request: Request, env: any): Promise<string | null> {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  const team = env.CF_ACCESS_TEAM_DOMAIN; // e.g. "clusterclub" (the part before .cloudflareaccess.com)
  const aud = env.CF_ACCESS_AUD;
  if (!token || !team || !aud) return null;

  try {
    const [h, p, s] = token.split(".");
    const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(h)));
    const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(p)));
    const issuer = `https://${team}.cloudflareaccess.com`;

    if (payload.iss !== issuer) return null;
    const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!audiences.includes(aud)) return null;
    if (!payload.exp || payload.exp * 1000 < Date.now()) return null;

    const certs: any = await (await fetch(`${issuer}/cdn-cgi/access/certs`)).json();
    const jwk = certs.keys.find((k: any) => k.kid === header.kid);
    if (!jwk) return null;

    const key = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const ok = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      key,
      b64urlToBytes(s),
      new TextEncoder().encode(`${h}.${p}`)
    );
    return ok ? payload.email || "editor" : null;
  } catch {
    return null;
  }
}

// Hands the token to the CMS window that opened this popup.
const handoff = (payload: string) =>
  new Response(
    `<!doctype html><html><body><script>
(function () {
  var payload = ${JSON.stringify(payload)};
  function receive(e) {
    window.opener.postMessage("authorization:github:success:" + payload, e.origin);
    window.removeEventListener("message", receive, false);
  }
  window.addEventListener("message", receive, false);
  window.opener.postMessage("authorizing:github", "*");
})();
</script></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } }
  );

export const onRequest = async (context: any) => {
  const { request, env } = context;

  // Email login (no GitHub account needed)
  if (env.CMS_GITHUB_TOKEN) {
    const email = await verifyAccessJwt(request, env);
    if (email) {
      return handoff(JSON.stringify({ token: env.CMS_GITHUB_TOKEN, provider: "github" }));
    }
  }

  // Fallback: normal GitHub login
  if (!env.GITHUB_CLIENT_ID) {
    return new Response("CMS login is not configured", { status: 500 });
  }

  const url = new URL(request.url);
  const state = crypto.randomUUID();
  const params = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    redirect_uri: `${url.origin}/api/callback`,
    scope: "public_repo,user",
    state,
  });

  return new Response(null, {
    status: 302,
    headers: {
      Location: `https://github.com/login/oauth/authorize?${params}`,
      "Set-Cookie": `cms_oauth_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age=600`,
    },
  });
};
