import { NextRequest, NextResponse } from "next/server";
import { queryInventory } from "@/lib/demo/inventory";
import type { InventoryView } from "@/lib/api/types";

// GET /api/v1/items?view=&q=&cursor=&limit= — list lots (demo: from fixtures).
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const view = (sp.get("view") ?? "active") as InventoryView;
  const q = sp.get("q") ?? undefined;
  const cursor = sp.get("cursor") ?? undefined;
  const limitRaw = sp.get("limit");
  const limit = limitRaw ? Number(limitRaw) : undefined;
  return NextResponse.json(queryInventory({ view, q, cursor, limit }));
}
