import { NextResponse } from "next/server";
import { getProcurement } from "@/lib/demo/procurement";

// GET /api/v1/procurement — the in-flight purchase order + its EDI lifecycle.
export async function GET() {
  return NextResponse.json(getProcurement());
}
