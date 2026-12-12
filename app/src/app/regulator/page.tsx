import Link from "next/link";
import { listPassports } from "@/server/passports";
import { verifyPassport } from "@/server/clients";
import { Pill } from "@/components/Badge";
import { auditPassport } from "@/core/audit";

export const dynamic = "force-dynamic";

/**
 * Market-surveillance view: every passport on the platform, re-verified against its TAR contract
 * and checked for the Art. 77 / Annex XIII data a regulator or customs officer looks at.
 * Read-only and public; the checks are indicative, not a conformity assessment.
 */

export default async function RegulatorPage() {
  const rows = listPassports();
  const results = await Promise.all(rows.map(async (r) => ({ r, v: await verifyPassport(r.tar_id).catch(() => null) })));
  const audited = results.filter((x) => x.v?.latest).map((x) => ({ ...x, c: auditPassport(x.v!.latest!, x.v!) }));
  const verified = audited.filter((x) => x.v!.ok).length;
  const flagged = audited.filter((x) => x.c.some((c) => !c.ok)).length;

  return (
    <div className="space-y-6">
      <div>
        <p className="label">Regulators · market surveillance · customs</p>
        <h1 className="h1">Passport audit: Regulation (EU) 2023/1542, Art. 77</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          Every passport on the platform, re-verified now against its TAR smart contract (not against our database), with the data an authority checks.
          Sealed sections for authorities can be opened by a signed-in customs or authority account; here only their anchored digests are checked. Indicative only: this is not a conformity assessment.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card"><p className="label">Passports</p><p className="text-3xl font-bold">{audited.length}</p></div>
        <div className="card"><p className="label">Verified on-chain</p><p className="text-3xl font-bold text-green-700">{verified}</p></div>
        <div className="card"><p className="label">Need attention</p><p className={`text-3xl font-bold ${flagged ? "text-amber-700" : ""}`}>{flagged}</p></div>
      </div>

      {audited.length === 0 && <p className="text-sm text-slate-500">No passports yet. Run the demo from the overview.</p>}

      <div className="space-y-4">
        {audited.map(({ r, v, c }) => {
          const p = v!.latest!;
          const bad = c.filter((x) => !x.ok).length;
          return (
            <div key={r.tar_id} className={`card ${!v!.ok ? "border-red-300" : bad ? "border-amber-300" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500">{p.passportId} · {p.battery.category} · {p.status} · {p.manufacturer.name}</p>
                  <Link href={`/p/${encodeURIComponent(r.tar_id)}`} className="font-semibold hover:underline">{p.battery.model}</Link>
                  <p className="mono text-[11px] text-slate-500">{r.tar_id}</p>
                </div>
                {!v!.ok ? <Pill tone="red">✖ Integrity failure</Pill> : bad ? <Pill tone="amber">⚠ {bad} item{bad > 1 ? "s" : ""} to review</Pill> : <Pill tone="green">✔ All checks pass</Pill>}
              </div>
              <ul className="mt-3 grid gap-x-6 gap-y-1 text-sm md:grid-cols-2">
                {c.map((x) => (
                  <li key={x.label} className="flex items-baseline gap-2">
                    <span className={x.ok ? "text-green-700" : "text-amber-700"}>{x.ok ? "✓" : "⚠"}</span>
                    <span>{x.label}{x.note && <span className="text-slate-500"> · {x.note}</span>}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
