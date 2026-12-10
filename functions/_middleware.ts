const ALLOWED_ORIGIN = "https://yogasuamihatsunemiku.github.io";

export const onRequest: PagesFunction = async (context) => {
  if (context.request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "access-control-allow-origin": ALLOWED_ORIGIN,
        "access-control-allow-methods": "GET, POST, OPTIONS",
        "access-control-allow-headers": "content-type, x-access-code",
        "access-control-max-age": "86400",
      },
    });
  }

  const response = await context.next();
  const headers = new Headers(response.headers);
  headers.set("access-control-allow-origin", ALLOWED_ORIGIN);
  headers.set("access-control-allow-methods", "GET, POST, OPTIONS");
  headers.set("access-control-allow-headers", "content-type, x-access-code");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};
