import { NextResponse } from "next/server";
import { getForecast } from "@/lib/demo/forecast";

// GET /api/v1/forecast — days-of-supply + expiry-aware reorder suggestion.
export async function GET() {
  return NextResponse.json(getForecast());
}
