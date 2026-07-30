/* ============================================================================
   Demo procurement (PHI-free). One in-flight purchase order to McKesson over
   GHX. At rest it sits mid-lifecycle (850 sent → 855 acked → 856 ASN in
   transit). When the presenter "receives the shipment", the 856 lands, a
   Purchase Receipt is drafted from the ASN lot/expiry, and the 810 invoice
   3-way-matches. The ProcurementResponse shape is identical to prod.
   In production these come from the EDI gateway behind the BFF (Plan §12.7).
   ============================================================================ */
import type { ProcurementResponse, PurchaseOrder } from "@/lib/api/types";
import { getSim } from "./simstate";

export function getProcurement(): ProcurementResponse {
  const { shipmentReceived } = getSim();

  const order: PurchaseOrder = {
    id: "PO-2026-0418",
    supplier: "McKesson",
    transport: "GHX",
    createdDate: "2026-07-18",
    terms: "Net 30",
    stage: shipmentReceived ? "received" : "asn",
    matchStatus: shipmentReceived ? "3-way matched" : "Awaiting 810",
    lines: [
      { itemName: "Fluvana QIV 2024–25", ndc: "99521-3019-75", ordered: 120, acknowledged: 120, asnLot: "U2611CC", asnExpiry: "2027-08-31", unitPrice: 18.4, status: shipmentReceived ? "received" : "shipped" },
      { itemName: "Nitrile gloves, M", ndc: null, ordered: 20, acknowledged: 20, asnLot: "GLV-4102", asnExpiry: null, unitPrice: 6.25, status: shipmentReceived ? "received" : "shipped" },
      { itemName: "Papilvax 9", ndc: "99607-4121-02", ordered: 20, acknowledged: 10, asnLot: null, asnExpiry: null, unitPrice: 268.0, status: "backordered" },
    ],
    transactions: [
      { set: "850", name: "Purchase Order", direction: "out", at: "08:12", detail: "sent to McKesson via GHX", status: "sent" },
      { set: "855", name: "PO Acknowledgment", direction: "in", at: "08:14", detail: "accepted; 1 line backordered", status: "received" },
      { set: "856", name: "Advance Ship Notice", direction: "in", at: "10:03", detail: shipmentReceived ? "received → Purchase Receipt drafted (lots + expiry)" : "lots + expiry → draft receipt", status: shipmentReceived ? "received" : "in-transit" },
      { set: "810", name: "Invoice", direction: "in", at: shipmentReceived ? "10:19" : "—", detail: shipmentReceived ? "3-way match passed on receipt" : "3-way match on receipt", status: shipmentReceived ? "received" : "pending" },
    ],
  };

  return { openCount: shipmentReceived ? 2 : 3, order };
}
