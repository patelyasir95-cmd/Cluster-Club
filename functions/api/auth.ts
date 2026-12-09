/* eslint-disable @typescript-eslint/no-explicit-any */
// Step 1 of the CMS login: send the editor to GitHub to approve access.
export const onRequest = async (context: any) => {
  const { request, env } = context;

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
