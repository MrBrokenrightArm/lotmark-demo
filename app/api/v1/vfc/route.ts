import { NextResponse } from "next/server";
import { getVfc } from "@/lib/demo/vfc";

// GET /api/v1/vfc — VFC (publicly-funded) vaccine reconciliation for the period.
export async function GET() {
  return NextResponse.json(getVfc());
}
