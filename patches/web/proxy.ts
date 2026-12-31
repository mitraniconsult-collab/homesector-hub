import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, validSession, workerRequest, sameOrigin } from "@/lib/hubAuth";

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  // Exact read-only feed endpoints must remain accessible to feed consumers.
  // Keep the Feeds dashboard and all other Hub routes behind the session.
  const publicFeedPaths = [
    "/feeds/emag/BG.xml",
    "/feeds/emag/current-bg.xml",
    "/feeds/emag/listings-bg.xml",
    "/feeds/google/BG.xml",
    "/feeds/google/BG-comparison.json",
    "/feeds/favi/GR-preview.xml",
    "/feeds/favi/GR-preview-report.json",
    "/feeds/favi/RO-preview.xml",
    "/feeds/favi/RO-preview-report.json",
    "/feeds/favi/HU-preview.xml",
    "/feeds/favi/HU-preview-report.json",
    "/feeds/favi/BG-preview.xml",
    "/feeds/favi/BG-preview-report.json",
  ];
  const emagShard = /^\/feeds\/emag\/BG-0[2-8]\.xml$/.test(path);
  const feed = (publicFeedPaths.includes(path) || emagShard) && ["GET", "HEAD"].includes(request.method);
  // The refresh endpoint performs its own Bearer-token authentication.
  const emagRefresh = path === "/api/feeds/emag/refresh" && request.method === "POST";
  if (path === "/yambol" && ["GET","HEAD"].includes(request.method)) return NextResponse.next();
  if (feed || emagRefresh || workerRequest(request)) return NextResponse.next();
  const publicAuth = path === "/login" || path === "/api/auth/login";
  if (!publicAuth && !await validSession(request.cookies.get(SESSION_COOKIE)?.value)) {
    // A cross-site OAuth redirect omits the Strict session cookie. Render only
    // a fixed, no-store document. The next navigation must pass normal auth,
    // PKCE, state and session binding before any code can be exchanged.
    if (path === "/api/seo/callback" && request.method === "GET" &&
        request.headers.get("host") === "hub.homesector.bg" &&
        request.cookies.has("__Host-gsc-flow") &&
        !request.cookies.has(SESSION_COOKIE) &&
        request.nextUrl.searchParams.has("state") &&
        !request.nextUrl.searchParams.has("resume")) {
      const nonce = crypto.randomUUID().replaceAll("-", "");
      const script = 'const u=new URL(location.href);u.searchParams.set("resume","1");location.replace(u.href);';
      return new NextResponse(`<!doctype html><html lang="bg"><meta charset="utf-8"><title>Homesector</title><p>Потвърждаваме връзката с Google…</p><script nonce="${nonce}">${script}</script></html>`, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "private, no-store",
          "Referrer-Policy": "no-referrer",
          "X-Frame-Options": "DENY",
          "X-Robots-Tag": "noindex, nofollow",
          "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`
        }
      });
    }
    if (path.startsWith("/api/")) return NextResponse.json({ error: "Необходим е вход в Hub." }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
    const url = new URL("/login", request.url);
    url.searchParams.set("next", path + request.nextUrl.search);
    return NextResponse.redirect(url);
  }
  if (!["GET", "HEAD", "OPTIONS"].includes(request.method) && !sameOrigin(request)) {
    return NextResponse.json({ error: "Невалидна заявка." }, { status: 403 });
  }
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "same-origin");
  return response;
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };

