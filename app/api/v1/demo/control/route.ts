import { NextRequest, NextResponse } from "next/server";
import { applyControl, getReadout } from "@/lib/demo/simstate";
import type { DemoControlAction, DemoControlResult } from "@/lib/api/types";

// POST /api/v1/demo/control — presenter-only control plane (demo mode only).
// Applies one idempotent, reversible control action to the seeded simulation.
export async function POST(req: NextRequest) {
  let body: DemoControlAction;
  try {
    body = (await req.json()) as DemoControlAction;
  } catch {
    return problem(400, "Bad Request", "Request body must be JSON.");
  }
  if (!body || typeof body.action !== "string") {
    return problem(422, "Unprocessable Entity", "Field 'action' is required.");
  }
  try {
    const message = applyControl(body);
    const result: DemoControlResult = { ok: true, message, readout: getReadout() };
    return NextResponse.json(result);
  } catch (e) {
    return problem(422, "Unprocessable Entity", e instanceof Error ? e.message : "Unknown control action.");
  }
}

function problem(status: number, title: string, detail: string) {
  return NextResponse.json(
    { type: "about:blank", title, status, detail },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}
