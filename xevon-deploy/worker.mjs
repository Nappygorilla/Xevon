const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
};

const isAsset = (pathname) => /\.(?:css|js|jpe?g|png|webp|svg|ico)$/i.test(pathname);

export default {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request);
    const url = new URL(request.url);

    if (response.status === 404) {
      const page = await env.ASSETS.fetch(new URL("/404.html", url));
      if (page.ok) {
        const headers = new Headers(page.headers);
        headers.set("cache-control", "no-store");
        for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
        return new Response(request.method === "HEAD" ? null : page.body, {
          status: 404,
          statusText: "Not Found",
          headers,
        });
      }
    }

    const headers = new Headers(response.headers);
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
    const noStore = url.pathname.endsWith("/buy-config.js");
    headers.set(
      "cache-control",
      noStore ? "no-store" : isAsset(url.pathname) ? "public, max-age=3600" : "public, max-age=0, must-revalidate"
    );

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};
