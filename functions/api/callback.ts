/* eslint-disable @typescript-eslint/no-explicit-any */
// Step 2 of the CMS login: GitHub sends the editor back here. We swap the
// one-time code for a token and hand it to the CMS window that opened us.
const page = (message: string, payload: string) =>
  new Response(
    `<!doctype html><html><body><script>
(function () {
  var message = ${JSON.stringify(message)};
  var payload = ${JSON.stringify(payload)};
  function receive(e) {
    window.opener.postMessage("authorization:github:" + message + ":" + payload, e.origin);
    window.removeEventListener("message", receive, false);
  }
  window.addEventListener("message", receive, false);
  window.opener.postMessage("authorizing:github", "*");
})();
</script></body></html>`,
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Set-Cookie": "cms_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age=0",
      },
    }
  );

export const onRequest = async (context: any) => {
  const { request, env } = context;
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookie = request.headers.get("Cookie") || "";
  const savedState = /(?:^|;\s*)cms_oauth_state=([^;]+)/.exec(cookie)?.[1];

  if (!code || !state || state !== savedState) {
    return page("error", JSON.stringify({ message: "Login check failed. Please try again." }));
  }

  try {
    const res = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
        code,
      }),
    });
    const data: any = await res.json();
    if (!data.access_token) {
      return page("error", JSON.stringify({ message: data.error_description || "GitHub login failed." }));
    }
    return page("success", JSON.stringify({ token: data.access_token, provider: "github" }));
  } catch {
    return page("error", JSON.stringify({ message: "Could not reach GitHub. Please try again." }));
  }
};
