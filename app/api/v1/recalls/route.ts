import { NextResponse } from "next/server";
import { getRecalls } from "@/lib/demo/recalls";

// GET /api/v1/recalls — open recalls matched to on-hand + administered lots.
export async function GET() {
  return NextResponse.json(getRecalls());
}
