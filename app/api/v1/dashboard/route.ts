import { NextResponse } from "next/server";
import { buildDashboard } from "@/lib/demo/dashboard";

// GET /api/v1/dashboard — summary KPIs + needs-attention + recent activity.
export async function GET() {
  return NextResponse.json(buildDashboard());
}
