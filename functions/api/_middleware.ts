import { corsHeaders, optionsResponse, PagesContext } from "./_shared/cors";

interface PagesMiddlewareContext extends PagesContext {
  next: () => Promise<Response>;
}

export async function onRequest(context: PagesMiddlewareContext): Promise<Response> {
  if (context.request.method === "OPTIONS") {
    return optionsResponse(context.request);
  }

  try {
    const response = await context.next();
    const headers = new Headers(response.headers);
    corsHeaders(context.request).forEach((value, key) => headers.set(key, value));
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  } catch (error) {
    console.error("API request failed:", error);
    return new Response("Internal Server Error", {
      status: 500,
      headers: corsHeaders(context.request),
    });
  }
}
