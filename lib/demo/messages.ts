/* ============================================================================
   Interop message renderers (DEMO). These build the ACTUAL wire payloads Lotmark
   emits/receives, from the same synthetic demo data shown on screen — so the
   presenter can open any write-back lane, EDI transaction, or recall and show the
   real structure ("here is the exact HL7/FHIR/X12 we send in production"). This
   turns the SIM into proof rather than hand-waving (Plan §18.6 honesty ledger).

   Everything here is SYNTHETIC: unassigned-labeler NDCs, masked demo patient, no
   PHI, no real product records. The message STRUCTURES are production-accurate;
   the VALUES are illustrative. In production these come off the interop-service
   (FHIR/HL7) and the EDI gateway (X12) behind the BFF — the shapes are identical.
   ============================================================================ */
import type { PurchaseOrder, Recall, ScanResult } from "@/lib/api/types";
import type { DEMO_CONTEXT } from "./fixtures";

export type MsgLang = "json" | "hl7" | "x12";
export interface MessageDoc {
  id: string;
  label: string;
  lang: MsgLang;
  body: string;
}

type Ctx = typeof DEMO_CONTEXT;
export interface AdminMsgArgs {
  scan: ScanResult;
  ctx: Ctx;
  doseMl: number;
  createdAtIso: string;
  adminId: string;
}

/* ---- small helpers ------------------------------------------------------- */

const NY = "America/New_York";
const ascii = (s: string) => s.replace(/[^\x20-\x7E]/g, "");
const plainYmd = (d: string) => d.replace(/-/g, "");

/** Wall-clock parts + true DST offset for an instant, in US Eastern. */
function nyParts(iso: string) {
  const d = new Date(iso);
  const g: Record<string, string> = {};
  for (const p of new Intl.DateTimeFormat("en-US", {
    timeZone: NY, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  }).formatToParts(d)) if (p.type !== "literal") g[p.type] = p.value;
  const off = new Intl.DateTimeFormat("en-US", { timeZone: NY, timeZoneName: "shortOffset" })
    .formatToParts(d).find((p) => p.type === "timeZoneName")?.value ?? "GMT-4";
  const m = off.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  return {
    year: g.year, month: g.month, day: g.day,
    hour: g.hour === "24" ? "00" : g.hour, minute: g.minute, second: g.second,
    offSign: m?.[1] ?? "-",
    offH: (m?.[2] ?? "4").padStart(2, "0"),
    offM: (m?.[3] ?? "00").padStart(2, "0"),
  };
}
function hl7Ts(iso: string) {
  const p = nyParts(iso);
  return `${p.year}${p.month}${p.day}${p.hour}${p.minute}${p.second}${p.offSign}${p.offH}${p.offM}`;
}
function fhirTs(iso: string) {
  const p = nyParts(iso);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${p.offSign}${p.offH}:${p.offM}`;
}

const CVX_DISPLAY: Record<string, string> = {
  "150": "Influenza, injectable, quadrivalent, preservative free",
  "140": "Influenza, seasonal, injectable, preservative free",
  "03": "measles, mumps and rubella virus vaccine",
  "115": "tetanus, diphtheria, acellular pertussis vaccine (Tdap)",
  "165": "Human papillomavirus 9-valent vaccine",
  "208": "COVID-19, mRNA, LNP-S, PF, 30 mcg/0.3 mL dose",
};
const cvxDisplay = (scan: ScanResult) =>
  (scan.cvx && CVX_DISPLAY[scan.cvx]) || scan.itemName;

const SITE_CODE: Record<string, string> = { "Left deltoid": "LD", "Right deltoid": "RD", "Left thigh": "LT", "Right thigh": "RT" };
const siteCode = (s: string) => SITE_CODE[s] ?? "LD";
const ROUTE_DISPLAY: Record<string, string> = { IM: "Intramuscular", SC: "Subcutaneous", ID: "Intradermal", IN: "Intranasal", PO: "Oral" };
const routeDisplay = (r: string) => ROUTE_DISPLAY[r] ?? r;
const VFC_CODE: Record<string, string> = { Medicaid: "V02", Uninsured: "V03", "American Indian/Alaska Native": "V04", "VFC eligible": "V01" };
const vfcCode = (v: string | null) => (v && VFC_CODE[v]) || "V05";

function nameHl7(display: string) {
  const parts = display.replace(/\.$/, "").trim().split(/\s+/);
  const given = parts[0] ?? "";
  const family = parts.slice(1).join(" ") || given;
  return `${family}^${given}`;
}

/* ---- FHIR R4 Immunization (Oracle Health create) ------------------------- */

export function buildFhirImmunization(a: AdminMsgArgs): string {
  const { scan, ctx, doseMl, createdAtIso } = a;
  const publicVfc = scan.funding === "VFC_PUBLIC";
  const coding = [];
  if (scan.cvx) coding.push({ system: "http://hl7.org/fhir/sid/cvx", code: scan.cvx, display: cvxDisplay(scan) });
  if (scan.ndc) coding.push({ system: "http://hl7.org/fhir/sid/ndc", code: scan.ndc });

  const resource = {
    resourceType: "Immunization",
    status: "completed",
    vaccineCode: { coding, text: scan.itemName },
    patient: { reference: ascii(ctx.patientRef), display: ctx.patientDisplay },
    encounter: { reference: ctx.encounterRef },
    occurrenceDateTime: fhirTs(createdAtIso),
    recorded: fhirTs(createdAtIso),
    primarySource: true,
    lotNumber: scan.lot,
    expirationDate: scan.expiry,
    site: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/v3-ActSite", code: siteCode(ctx.site), display: ctx.site }] },
    route: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/v3-RouteOfAdministration", code: ctx.route, display: routeDisplay(ctx.route) }] },
    doseQuantity: { value: doseMl, unit: "mL", system: "http://unitsofmeasure.org", code: "mL" },
    performer: [{
      function: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/v2-0443", code: "AP", display: "Administering Provider" }] },
      actor: { display: ctx.performer },
    }],
    programEligibility: [{ coding: [{ system: "http://terminology.hl7.org/CodeSystem/immunization-program-eligibility", code: publicVfc ? "medicaid" : "not-vfc-eligible", display: ctx.vfcEligibility ?? "Not VFC eligible" }] }],
    fundingSource: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/immunization-funding-source", code: publicVfc ? "public" : "private", display: publicVfc ? "Public" : "Private" }] },
  };
  return JSON.stringify(resource, null, 2);
}

/* ---- HL7 v2 VXU^V04 (Epic Bridges / state IIS) --------------------------- */

export function buildHl7Vxu(a: AdminMsgArgs, receiver: "epic" | "ncir"): string {
  const { scan, ctx, doseMl, createdAtIso, adminId } = a;
  const ts = hl7Ts(createdAtIso);
  const ctrl = `LM${ascii(adminId).replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 16)}`;
  const recvApp = receiver === "epic" ? "EPIC" : "NCIR";
  const recvFac = receiver === "epic" ? "BRIDGES^^L" : "NC0000";
  const mr = (ascii(ctx.patientRef).split("/").pop() || "PT").replace(/\W/g, "");
  const cvx = scan.cvx ?? "";
  const mvx = scan.mvx ?? "";
  const publicVfc = scan.funding === "VFC_PUBLIC";

  const seg = [
    `MSH|^~\\&|LOTMARK^2.16.840.1.113883.3.72^ISO|CLINIC^1013779641^NPI|${recvApp}|${recvFac}|${ts}||VXU^V04^VXU_V04|${ctrl}|P|2.5.1|||ER|AL|||||Z22^CDCPHINVS`,
    `PID|1||${mr}^^^CLINIC^MR||${nameHl7(ctx.patientDisplay)}^^^^^^L||${plainYmd(ctx.patientDob)}|U|||^^^^^^^`,
    `ORC|RE|${ctrl}|${ctrl}||||||${ts}|^Alvarez^R^^^^^^NPI`,
    `RXA|0|1|${ts}|${ts}|${cvx}^${cvxDisplay(scan)}^CVX|${doseMl}|mL^milliliter^UCUM||00^New immunization record^NIP001||||||${scan.lot}|${plainYmd(scan.expiry)}|${mvx}^^MVX|||CP|A`,
    `RXR|${ctx.route}^${routeDisplay(ctx.route)}^HL70162|${siteCode(ctx.site)}^${ctx.site}^HL70163`,
    `OBX|1|CE|64994-7^Vaccine funding program eligibility category^LN|1|${vfcCode(ctx.vfcEligibility)}^${ctx.vfcEligibility ?? "Not eligible"}^HL70064||||||F`,
    `OBX|2|CE|30963-3^Vaccine funding source^LN|2|${publicVfc ? "VXC2^Fully funded^CDCPHINVS" : "PBF^Private funds^CDCPHINVS"}||||||F`,
  ];
  // HL7 v2 segments are terminated by carriage return (0x0D), not LF — this is
  // the true wire framing (the drawer normalises CR→LF only for display).
  return seg.join("\r");
}

/* ---- X12 EDI (procurement) ----------------------------------------------- */

const pad = (s: string, n: number) => (s + " ".repeat(n)).slice(0, n);
const ndc11 = (ndc: string | null) => (ndc ? ndc.replace(/-/g, "") : "");

interface EdiMeta { ctrl: string; dateLong: string; dateShort: string; time: string; }
function ediMeta(order: PurchaseOrder, time: string): EdiMeta {
  const ctrl = (order.id.match(/\d+/g)?.join("") ?? "418").slice(-9).padStart(9, "0");
  const dateLong = plainYmd(order.createdDate);
  return { ctrl, dateLong, dateShort: dateLong.slice(2), time: time.replace(":", "") };
}
function isa(sender: string, receiver: string, m: EdiMeta) {
  return `ISA*00*          *00*          *ZZ*${pad(sender, 15)}*ZZ*${pad(receiver, 15)}*${m.dateShort}*${m.time}*U*00401*${m.ctrl}*0*P*>~`;
}
/** Wrap a transaction set (ST … last-content segment, WITHOUT SE) in ISA/GS …
 *  SE/GE/IEA, computing SE01 as the true ST-through-SE segment count. */
function wrap(gsFn: string, sender: string, receiver: string, m: EdiMeta, tx: string[]): string {
  const seCount = tx.length + 1; // + the SE segment itself; SE01 counts ST..SE
  return [
    isa(sender, receiver, m),
    `GS*${gsFn}*${sender}*${receiver}*${m.dateLong}*${m.time}*${+m.ctrl}*X*004010~`,
    ...tx,
    `SE*${seCount}*0001~`,
    `GE*1*${+m.ctrl}~`,
    `IEA*1*${m.ctrl}~`,
  ].join("\n");
}

export function buildEdi(set: "850" | "855" | "856" | "810", order: PurchaseOrder): string {
  const shipped = order.lines.filter((l) => l.status !== "backordered");
  const money = (n: number) => n.toFixed(2);
  const cents = (n: number) => Math.round(n * 100).toString();
  const total = order.lines.reduce((s, l) => s + l.ordered * l.unitPrice, 0);

  if (set === "850") {
    const m = ediMeta(order, "08:12");
    const tx = [
      `ST*850*0001~`,
      `BEG*00*NE*${order.id}**${m.dateLong}~`,
      `REF*DP*CLINIC-001~`,
      `PER*BD*Materials Management*TE*9195550142~`,
      `DTM*002*${plainYmd(order.createdDate)}~`,
      `N1*ST*Riverside Pediatric Associates*92*CLINIC-001~`,
      `N3*118 Market Street~`,
      `N4*Raleigh*NC*27601~`,
    ];
    order.lines.forEach((l, i) =>
      tx.push(
        l.ndc
          ? `PO1*${i + 1}*${l.ordered}*EA*${money(l.unitPrice)}*PE*N4*${ndc11(l.ndc)}*VP*${l.itemName}~`
          : `PO1*${i + 1}*${l.ordered}*EA*${money(l.unitPrice)}*PE*VP*${l.itemName}~`,
      ),
    );
    tx.push(`CTT*${order.lines.length}~`, `AMT*TT*${money(total)}~`);
    return wrap("PO", "LOTMARK", "MCKESSON", m, tx);
  }

  if (set === "855") {
    const m = ediMeta(order, "08:14");
    const tx = [
      `ST*855*0001~`,
      `BAK*00*AC*${order.id}*${m.dateLong}~`,
      `REF*VN*SO-8841327~`,
    ];
    order.lines.forEach((l, i) => {
      const bo = l.ordered - l.acknowledged;
      tx.push(l.ndc ? `PO1*${i + 1}*${l.ordered}*EA*${money(l.unitPrice)}*PE*N4*${ndc11(l.ndc)}~` : `PO1*${i + 1}*${l.ordered}*EA*${money(l.unitPrice)}*PE~`);
      // IA = accepted qty; IB = backordered qty (with the scheduled-delivery date).
      tx.push(`ACK*IA*${l.acknowledged}*EA~`);
      if (bo > 0) tx.push(`ACK*IB*${bo}*EA*068*${m.dateLong}~`);
    });
    tx.push(`CTT*${order.lines.length}~`);
    return wrap("PR", "MCKESSON", "LOTMARK", m, tx);
  }

  if (set === "856") {
    const m = ediMeta(order, "10:03");
    const tx = [
      `ST*856*0001~`,
      `BSN*00*${m.ctrl}*${m.dateLong}*${m.time}00~`,
      `HL*1**S~`,
      `TD1*CTN25*${shipped.length}~`,
      `TD5*B*2*UPSN*U*GROUND~`,
      `REF*BM*BOL-88213~`,
      `DTM*011*${m.dateLong}~`,
      `HL*2*1*O~`,
      `PRF*${order.id}~`,
    ];
    let hl = 3;
    shipped.forEach((l, i) => {
      tx.push(`HL*${hl}*2*I~`);
      tx.push(l.ndc ? `LIN*${i + 1}*N4*${ndc11(l.ndc)}*VP*${l.itemName}~` : `LIN*${i + 1}*VP*${l.itemName}~`);
      tx.push(`SN1**${l.acknowledged}*EA~`);
      if (l.asnLot) tx.push(`REF*LT*${l.asnLot}~`);
      if (l.asnExpiry) tx.push(`DTM*036*${plainYmd(l.asnExpiry)}~`);
      hl++;
    });
    tx.push(`CTT*${shipped.length}~`);
    return wrap("SH", "MCKESSON", "LOTMARK", m, tx);
  }

  // 810 invoice
  const m = ediMeta(order, "10:19");
  const tx = [
    `ST*810*0001~`,
    `BIG*${m.dateLong}*INV-55231*${m.dateLong}*${order.id}~`,
    `N1*RE*McKesson Corporation*92*MCKESSON~`,
    `N1*ST*Riverside Pediatric Associates*92*CLINIC-001~`,
    `ITD*01*3*****30**30~`,
  ];
  let n = 1;
  shipped.forEach((l) => {
    tx.push(l.ndc
      ? `IT1*${n}*${l.acknowledged}*EA*${money(l.unitPrice)}*PE*N4*${ndc11(l.ndc)}*VP*${l.itemName}~`
      : `IT1*${n}*${l.acknowledged}*EA*${money(l.unitPrice)}*PE*VP*${l.itemName}~`);
    n++;
  });
  const invoiced = shipped.reduce((s, l) => s + l.acknowledged * l.unitPrice, 0);
  tx.push(`TDS*${cents(invoiced)}~`, `CTT*${shipped.length}~`);
  return wrap("IN", "MCKESSON", "LOTMARK", m, tx);
}

/* ---- openFDA enforcement record (recalls) -------------------------------- */

export function buildOpenFdaEnforcement(recall: Recall): string {
  const isDevice = recall.source.toLowerCase().includes("device");
  const lot = recall.quarantinedLots[0];
  const code_info = isDevice
    ? `UDI-DI (GTIN) ${lot?.ndc ?? "—"}; Lot/Batch ${lot?.lot ?? "—"}`
    : `Lot ${lot?.lot ?? "—"}; NDC ${lot?.ndc ?? "—"}; exp per label`;

  const record = {
    meta: {
      disclaimer: "Do not rely on openFDA to make decisions regarding medical care. This is a demo rendering of the openFDA enforcement schema.",
      terms: "https://open.fda.gov/terms/",
      license: "https://open.fda.gov/license/",
      last_updated: "2026-07-18",
      results: { skip: 0, limit: 1, total: 1 },
    },
    results: [
      {
        status: recall.status === "open" ? "Ongoing" : "Terminated",
        classification: recall.classification,
        product_type: isDevice ? "Devices" : "Drugs",
        event_id: recall.recallNumber.replace(/\D/g, "").slice(0, 5) || "90210",
        recall_number: recall.recallNumber,
        recalling_firm: recall.recallingFirm,
        product_description: recall.productDescription,
        reason_for_recall: recall.reason,
        code_info,
        product_quantity: `${recall.onHandQuarantined} units (matched on-hand)`,
        distribution_pattern: "Nationwide (US)",
        recall_initiation_date: plainYmd(recall.initiatedDate),
        report_date: "20260718",
        initial_firm_notification: "Letter",
        voluntary_mandated: "Voluntary: Firm initiated",
        openfda: isDevice
          ? { device_name: recall.productDescription, medical_specialty_description: "General Hospital", regulation_number: "880.5440" }
          : { product_ndc: [lot?.ndc?.split("-").slice(0, 2).join("-") ?? ""], product_type: ["HUMAN PRESCRIPTION DRUG"] },
      },
    ],
  };
  return JSON.stringify(record, null, 2);
}
