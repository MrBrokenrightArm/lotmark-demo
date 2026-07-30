import { NextRequest, NextResponse } from "next/server";
import { getAdministration } from "@/lib/demo/store";

// GET /api/v1/administrations/:id — poll write-back state (pending → ack).
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const result = getAdministration(id);
  if (!result) {
    return NextResponse.json(
      { type: "about:blank", title: "Not Found", status: 404, detail: `No administration '${id}'.` },
      { status: 404, headers: { "Content-Type": "application/problem+json" } },
    );
  }
  return NextResponse.json(result);
}
