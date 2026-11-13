/* global fetch, Request, Response, URL */

// Forwards /api/* requests to the Express API at API_ORIGIN.
// Everything else is served as static files by Cloudflare.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (!url.pathname.startsWith("/api/")) {
      return new Response("Not found", {status: 404});
    }

    if (!env.API_ORIGIN) {
      return Response.json(
        {error: "The API is not connected yet. Please try again later."},
        {status: 503},
      );
    }

    const target = new URL(url.pathname + url.search, env.API_ORIGIN);
    try {
      return await fetch(new Request(target, request));
    } catch {
      return Response.json(
        {error: "The API could not be reached. Please try again later."},
        {status: 502},
      );
    }
  },
};
