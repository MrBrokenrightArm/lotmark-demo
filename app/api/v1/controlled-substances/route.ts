import { NextResponse } from "next/server";
import { getControlledSubstances } from "@/lib/demo/controlled";

// GET /api/v1/controlled-substances — perpetual CS register, ledger, waste.
export async function GET() {
  return NextResponse.json(getControlledSubstances());
}
