import { NextRequest, NextResponse } from "next/server";

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();
const WINDOW_MS = 60_000; // 1 menit
const AUTH_LIMIT = 15; // maks 15 percobaan login/OTP per menit per IP
const API_LIMIT = 120; // maks 120 request API per menit per IP

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "127.0.0.1";
}

function checkRateLimit(key: string, limit: number): { allowed: boolean; retryAfter: number } {
  const now = Date.now();
  const existing = rateBuckets.get(key);

  if (rateBuckets.size > 5000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
  }

  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, retryAfter: 0 };
  }

  existing.count += 1;
  if (existing.count > limit) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retryAfter: 0 };
}

function applySecurityHeaders(res: NextResponse): NextResponse {
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("X-XSS-Protection", "1; mode=block");
  res.headers.set("Permissions-Policy", "camera=(self), microphone=(), geolocation=()");
  res.headers.set(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      "connect-src 'self' https:",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; ")
  );
  return res;
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/api/")) {
    // 1. CSRF Protection untuk method pengubah state
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
      const fetchSite = req.headers.get("sec-fetch-site");
      if (fetchSite === "cross-site") {
        return applySecurityHeaders(
          NextResponse.json({ error: "CSRF ditolak (cross-site request)" }, { status: 403 })
        );
      }
      const origin = req.headers.get("origin");
      const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
      if (origin && host) {
        try {
          const originHost = new URL(origin).host;
          if (originHost !== host) {
            return applySecurityHeaders(
              NextResponse.json({ error: "CSRF ditolak (origin tidak cocok)" }, { status: 403 })
            );
          }
        } catch {
          return applySecurityHeaders(
            NextResponse.json({ error: "Origin tidak valid" }, { status: 403 })
          );
        }
      }
    }

    // 2. Rate Limiting (Anti-DDoS & Anti-Brute-Force)
    const ip = getClientIp(req);
    const isAuthRoute =
      pathname.startsWith("/api/auth/login") ||
      pathname.startsWith("/api/auth/reset-password");
    const limit = isAuthRoute ? AUTH_LIMIT : API_LIMIT;
    const bucketKey = `${isAuthRoute ? "auth" : "api"}:${ip}`;
    const rl = checkRateLimit(bucketKey, limit);

    if (!rl.allowed) {
      const blocked = NextResponse.json(
        { error: "Terlalu banyak permintaan. Silakan coba lagi sebentar." },
        { status: 429 }
      );
      blocked.headers.set("Retry-After", String(rl.retryAfter));
      return applySecurityHeaders(blocked);
    }
  }

  return applySecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|icon\\.png|apple-icon\\.png|logo-patrem\\.jpg|manifest\\.webmanifest).*)",
  ],
};
