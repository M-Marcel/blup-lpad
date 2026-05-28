import { NextRequest, NextResponse } from "next/server";

const BACKEND_API_URL =
  process.env.BACKEND_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "";
const COOKIE_NAME = "actx_session";

async function proxyToBackend(
  request: NextRequest,
  method: string,
  pathSegments: string[],
): Promise<NextResponse> {
  const subPath = pathSegments.join("/");
  const search = request.nextUrl.search;
  const targetUrl = `${BACKEND_API_URL}/${subPath}${search}`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const init: RequestInit = { method, headers };

  if (method !== "GET" && method !== "HEAD") {
    try {
      const body = await request.text();
      if (body) init.body = body;
    } catch {
      // no body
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

  return new NextResponse(responseBody, {
    status: response.status,
    headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/json" },
  });
}

type RouteContext = { params: Promise<{ path: string[] }> };

export async function GET(
  request: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  return proxyToBackend(request, "GET", await context.params.then((p) => p.path));
}

export async function POST(
  request: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  return proxyToBackend(request, "POST", await context.params.then((p) => p.path));
}

export async function PUT(
  request: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  return proxyToBackend(request, "PUT", await context.params.then((p) => p.path));
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  return proxyToBackend(request, "PATCH", await context.params.then((p) => p.path));
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  return proxyToBackend(request, "DELETE", await context.params.then((p) => p.path));
}
