import { NextResponse } from "next/server";
import { getColdChain } from "@/lib/demo/coldchain";

// GET /api/v1/cold-chain — DDL-monitored units + open excursions.
export async function GET() {
  return NextResponse.json(getColdChain());
}
