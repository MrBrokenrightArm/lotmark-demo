import { NextRequest, NextResponse } from "next/server";
import { resolveScan } from "@/lib/demo/fixtures";
import type { ScanRequest } from "@/lib/api/types";

// POST /api/v1/scans — resolve a scanned barcode to a lot (demo: from fixtures).
export async function POST(req: NextRequest) {
  let body: ScanRequest;
  try {
    body = (await req.json()) as ScanRequest;
  } catch {
    return problem(400, "Bad Request", "Request body must be JSON.");
  }
  if (!body?.barcode || typeof body.barcode !== "string") {
    return problem(422, "Unprocessable Entity", "Field 'barcode' is required.");
  }
  return NextResponse.json(resolveScan(body.barcode));
}

function problem(status: number, title: string, detail: string) {
  return NextResponse.json(
    { type: "about:blank", title, status, detail },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}
