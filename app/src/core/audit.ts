/** Indicative Art. 77 / Annex XIII audit of one passport, as a regulator or customs officer would read it. Not a conformity assessment. */
import type { BatteryPassport } from "./types";
import type { Verification } from "./verify";

const SECTIONS = ["composition", "dismantling", "dueDiligence"] as const;
const RECYCLED_2031 = { cobaltPct: 16, lithiumPct: 6, nickelPct: 6 } as const;

export type Check = { label: string; ok: boolean; note?: string };

export function auditPassport(p: BatteryPassport, v: Verification): Check[] {
  const b = p.battery;
  const publicOk = Boolean(b.serial && b.model && b.chemistry && b.ratedCapacityKWh && b.manufacturedAt && b.manufacturingPlace && p.manufacturer?.name);
  const sealed = new Set(p.sealed.map((s) => s.section));
  const missingSealed = SECTIONS.filter((s) => !sealed.has(s));
  const sigOk = v.events.every((e) => e.signatureValid && e.prevLinkValid && e.schemaValid);
  const rc = p.recycledContent;
  const short2031 = (Object.keys(RECYCLED_2031) as (keyof typeof RECYCLED_2031)[]).filter((k) => (rc[k] ?? 0) < RECYCLED_2031[k]);
  const needsRecycled = b.category !== "LMT";
  const inService = (p.events ?? []).some((e) => e.type !== "ISSUED");
  return [
    { label: "Anchored on-chain", ok: v.ok, note: v.ok ? `${v.versions.length} versions match` : v.problems[0] },
    { label: "Signed records", ok: sigOk, note: sigOk ? `${v.events.length} events, keys registered` : "a signature or link fails" },
    { label: "Public data (Annex XIII 1)", ok: publicOk },
    { label: "Carbon footprint (Art. 7)", ok: Boolean(p.carbonFootprint?.performanceClass), note: p.carbonFootprint ? `class ${p.carbonFootprint.performanceClass}` : undefined },
    { label: "Restricted sections sealed (Annex XIII 2–3)", ok: missingSealed.length === 0, note: missingSealed.length ? `missing: ${missingSealed.join(", ")}` : "digests anchored" },
    {
      label: "Recycled content, 2031 minimum (Art. 8)",
      ok: !needsRecycled || short2031.length === 0,
      note: !needsRecycled ? "not required for LMT" : short2031.length ? `below for ${short2031.map((k) => k.replace("Pct", "")).join(", ")}` : "meets",
    },
    {
      label: "State of Health recorded (Annex VII parameters)",
      ok: p.stateOfHealth != null || p.status === "recycled" || !inService,
      note: p.stateOfHealth ? `${p.stateOfHealth.pct} % by ${p.stateOfHealth.by}` : !inService ? "new battery, not yet in service" : "in service without a test",
    },
  ];
}

