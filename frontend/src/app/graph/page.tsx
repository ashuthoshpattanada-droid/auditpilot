import { Network } from "lucide-react";

export default function GraphPage() {
  return (
    <div className="min-h-screen w-full bg-black px-6 py-8">
      <div className="mx-auto max-w-[1320px]">
        <div className="mb-6 flex items-baseline gap-3">
          <h1 className="text-[28px] font-bold tracking-tight text-white">
            Fraud Graph
          </h1>
          <span className="text-[15px] font-medium text-white/40">
            Vendor &amp; invoice entity topology
          </span>
        </div>

        <section className="rounded-[28px] bg-white/[0.06] border border-white/[0.12] backdrop-blur-xl p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#A9B2FF]/15 border border-[#A9B2FF]/30 text-[#A9B2FF]">
              <Network className="h-6 w-6" />
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-semibold tracking-tight text-white">
                  NetworkX Fraud &amp; Entity Graph
                </h2>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-white/70">
                  Graph Slot Ready
                </span>
              </div>
              <p className="max-w-2xl text-sm leading-relaxed text-white/55">
                Interactive graph canvas ready for Akhila&apos;s NetworkX fraud
                detection topology — surfacing circular vendor links, duplicate
                invoice clusters, and anomalous PO-to-payment paths.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
