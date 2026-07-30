import { NextRequest, NextResponse } from "next/server";
import { createAdministration } from "@/lib/demo/store";
import { resolveScan } from "@/lib/demo/fixtures";
import type { AdministrationRequest } from "@/lib/api/types";

// POST /api/v1/administrations — record a dose, decrement stock, kick off write-backs.
export async function POST(req: NextRequest) {
  let body: AdministrationRequest;
  try {
    body = (await req.json()) as AdministrationRequest;
  } catch {
    return problem(400, "Bad Request", "Request body must be JSON.");
  }
  if (!body?.itemId || !body?.lot) {
    return problem(422, "Unprocessable Entity", "Fields 'itemId' and 'lot' are required.");
  }

  // Safety guard: a blocked lot (expired / quarantined / recalled) can never be administered.
  const scan = resolveScan(body.lot);
  if (!scan.valid) {
    return problem(409, "Conflict", scan.blockers[0] ?? "This lot cannot be administered.");
  }

  const result = createAdministration(body, scan.itemName || "Vaccine");
  return NextResponse.json(result, { status: 201 });
}

function problem(status: number, title: string, detail: string) {
  return NextResponse.json(
    { type: "about:blank", title, status, detail },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}
