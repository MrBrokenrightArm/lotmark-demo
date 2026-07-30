import { NextResponse } from "next/server";
import { getReadout } from "@/lib/demo/simstate";

// GET /api/v1/demo/state — the presenter panel's live state readout (demo only).
export async function GET() {
  return NextResponse.json(getReadout());
}
