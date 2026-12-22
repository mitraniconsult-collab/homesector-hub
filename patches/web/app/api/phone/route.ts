import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { validSession, SESSION_COOKIE, sameOrigin } from "@/lib/hubAuth";

async function phone(req: NextRequest) {
  const fail = (status: number) => NextResponse.json({error: "Проверете достъпа и връзката с телефонната услуга."}, {status});
  if (!await validSession(req.cookies.get(SESSION_COOKIE)?.value)) return fail(401);
  const post = req.method === "POST";
  if (post && (!sameOrigin(req) || req.headers.get("content-type") !== "application/json")) return fail(403);
  const user = process.env.HUB_LOGIN_USER!;
  const token = process.env.PHONE_API_TOKEN, base = process.env.PHONE_URL;
  if (!token || token.length < 32 || !base?.startsWith("https://")) return fail(503);
  try {
    const role = JSON.parse(process.env.PHONE_ROLES || "{}")[user] || "viewer";
    const actor = createHash("sha256").update(user).digest("hex").slice(0,16);
    const body = post ? await req.text() : undefined;
    if (body && Buffer.byteLength(body) > 8192) return fail(413);
    const r = await fetch(new URL("/api/phone", base), {
      method: req.method, body, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(14000),
      headers: {authorization: "Bearer " + token, "x-phone-role": role, "x-phone-actor":actor, "content-type":"application/json"}
    });
    return NextResponse.json(await r.json(), {status:r.status,headers:{"Cache-Control":"private, no-store"}});
  } catch { return fail(502); }
}
export const GET = phone;
export const POST = phone;
