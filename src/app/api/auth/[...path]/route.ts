import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL =
  process.env.BACKEND_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "";
const COOKIE_NAME = "actx_session";
const COOKIE_MAX_AGE = 86_400;
const IS_PRODUCTION = process.env.NODE_ENV === "production";

const ALLOWED_PATHS = new Set([
  "challenge",
  "verify",
  "me",
  "session",
  "logout",
]);

function buildBackendUrl(subPath: string): string {
  return `${BACKEND_URL}/auth/${subPath}`;
}

function readSessionCookie(request: NextRequest): string | undefined {
  return request.cookies.get(COOKIE_NAME)?.value;
}

async function proxyRequest(
  request: NextRequest,
  method: string,
  params: { path: string[] },
): Promise<NextResponse> {
  const subPath = params.path.join("/");

  if (!ALLOWED_PATHS.has(subPath)) {
    return NextResponse.json(
      { success: false, error: "Not found" },
      { status: 404 },
    );
  }

  const targetUrl = buildBackendUrl(subPath);

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  const token = readSessionCookie(request);
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const init: RequestInit = { method, headers };

  if (method !== "GET" && method !== "HEAD") {
    try {
      const body = await request.text();
      if (body) init.body = body;
    } catch {
      // No body
    }
  }

  let response: Response;
  try {
    response = await fetch(targetUrl, init);
  } catch {
    return NextResponse.json(
      { success: false, error: "Backend unavailable" },
      { status: 502 },
    );
  }

  let responseBody: string;
  try {
    responseBody = await response.text();
  } catch {
    responseBody = "";
  }

  if (subPath === "verify" && response.ok) {
    return handleVerifyResponse(responseBody, response.status);
  }

  if (subPath === "session" && method === "DELETE") {
    return handleLogoutResponse(responseBody, response.status);
  }

  if (subPath === "me" && method === "GET") {
    return handleMeResponse(request, responseBody, response.status);
  }

  return new NextResponse(responseBody, {
    status: response.status,
    headers: { "Content-Type": "application/json" },
  });
}

function handleVerifyResponse(
  responseBody: string,
  status: number,
): NextResponse {
  let parsed: { success?: boolean; data?: { address?: string; token?: string } };
  try {
    parsed = JSON.parse(responseBody);
  } catch {
    return new NextResponse(responseBody, {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }

  const backendToken = parsed.data?.token;
  if (!backendToken) {
    return new NextResponse(responseBody, {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { token: _stripped, ...safeData } = parsed.data ?? {};
  const sanitizedBody = JSON.stringify({ ...parsed, data: safeData });

  const res = new NextResponse(sanitizedBody, {
    status,
    headers: { "Content-Type": "application/json" },
  });

  res.cookies.set(COOKIE_NAME, backendToken, {
    httpOnly: true,
    secure: IS_PRODUCTION,
    sameSite: "strict",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });

  return res;
}

function handleLogoutResponse(
  responseBody: string,
  status: number,
): NextResponse {
  const res = new NextResponse(responseBody || null, {
    status,
    headers: responseBody
      ? { "Content-Type": "application/json" }
      : undefined,
  });

  res.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: IS_PRODUCTION,
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });

  return res;
}

function handleMeResponse(
  request: NextRequest,
  responseBody: string,
  status: number,
): NextResponse {
  const token = readSessionCookie(request);

  if (status === 401 && !token) {
    return NextResponse.json(
      { success: false, error: "No session" },
      { status: 401 },
    );
  }

  return new NextResponse(responseBody, {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

type RouteContext = { params: Promise<{ path: string[] }> };

export async function GET(
  request: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  return proxyRequest(request, "GET", await context.params);
}

export async function POST(
  request: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  return proxyRequest(request, "POST", await context.params);
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  return proxyRequest(request, "DELETE", await context.params);
}
