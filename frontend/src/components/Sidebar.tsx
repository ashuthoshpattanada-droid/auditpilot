"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, ShieldCheck, FileBarChart2 } from "lucide-react";
import { checkHealth } from "../lib/api";

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/approvals", label: "Approval Queue", icon: ShieldCheck },
  { href: "/reports", label: "Final Report", icon: FileBarChart2 },
] as const;

type BackendStatus = "checking" | "online" | "offline";

function AuditPilotLogo() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="2"
        y="2"
        width="24"
        height="24"
        rx="7"
        stroke="white"
        strokeOpacity="0.9"
        strokeWidth="1.75"
      />
      <path
        d="M8.5 18.5L14 7.5L19.5 18.5"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10.5 15.5H17.5"
        stroke="#E8FF1F"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function StatusDot({ status }: { status: BackendStatus }) {
  if (status === "online") {
    return (
      <span className="relative flex h-2 w-2 shrink-0" title="Backend online">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]" />
      </span>
    );
  }
  if (status === "offline") {
    return (
      <span
        className="inline-flex rounded-full h-2 w-2 shrink-0 bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.85)]"
        title="Backend offline"
      />
    );
  }
  return (
    <span
      className="inline-flex rounded-full h-2 w-2 shrink-0 bg-white/40 animate-pulse"
      title="Checking backend health"
    />
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const [status, setStatus] = React.useState<BackendStatus>("checking");

  React.useEffect(() => {
    let active = true;
    checkHealth()
      .then((res) => {
        if (active) setStatus(res?.status === "ok" ? "online" : "offline");
      })
      .catch(() => {
        if (active) setStatus("offline");
      });
    return () => {
      active = false;
    };
  }, []);

  const statusText =
    status === "online"
      ? "Backend: Online"
      : status === "offline"
        ? "Backend: Offline"
        : "Backend: Checking…";

  return (
    <>
      {/* Mobile top bar */}
      <header className="md:hidden sticky top-0 z-30 bg-[#070709]/95 backdrop-blur-xl border-b border-white/10 px-4 py-3">
        <div className="flex items-center justify-between gap-3 mb-3">
          <Link href="/" className="flex items-center gap-2.5">
            <AuditPilotLogo />
            <span className="font-semibold tracking-tight text-white text-base">
              AuditPilot
            </span>
            <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider rounded-md bg-white/10 text-[#E8FF1F] border border-white/10">
              AI
            </span>
          </Link>
          <div className="flex items-center gap-2 text-[11px] font-mono text-white/65">
            <StatusDot status={status} />
            <span>{status === "online" ? "localhost:8000" : statusText}</span>
          </div>
        </div>
        <nav className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "bg-white/12 text-white border border-white/15"
                    : "text-white/60 hover:text-white hover:bg-white/5 border border-transparent"
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 ${
                    active ? "text-[#E8FF1F]" : "text-white/50"
                  }`}
                />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </header>

      {/* Desktop left sidebar */}
      <aside className="hidden md:flex md:w-60 md:shrink-0 md:flex-col md:justify-between bg-[#070709] border-r border-white/10 min-h-screen sticky top-0 h-screen px-4 py-5">
        <div>
          <Link
            href="/"
            className="flex items-center gap-2.5 px-2.5 py-2 mb-6 rounded-xl hover:bg-white/[0.03] transition-colors"
          >
            <AuditPilotLogo />
            <span className="font-semibold tracking-tight text-white text-[17px]">
              AuditPilot
            </span>
            <span className="ml-0.5 px-1.5 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider rounded-md bg-white/10 text-[#E8FF1F] border border-white/10">
              AI
            </span>
          </Link>

          <div className="px-2.5 mb-2 text-[10.5px] font-mono uppercase tracking-widest text-white/35">
            Workspace
          </div>

          <nav className="flex flex-col gap-1" aria-label="Primary Navigation">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  className={`group flex items-center gap-3 px-3 py-2.5 rounded-full text-[13.5px] font-medium transition-all ${
                    active
                      ? "bg-white/[0.11] text-white border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                      : "text-white/60 hover:text-white hover:bg-white/[0.05] border border-transparent"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-colors ${
                      active
                        ? "text-[#E8FF1F]"
                        : "text-white/45 group-hover:text-white/80"
                    }`}
                  />
                  <span className="flex-1 truncate">{label}</span>
                  {active && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#E8FF1F]" />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 pb-14 border-t border-white/10">
          <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-2xl bg-white/[0.04] border border-white/10">
            <StatusDot status={status} />
            <div className="min-w-0">
              <div className="text-[11.5px] font-mono text-white/80 truncate">
                {statusText}
              </div>
              <div className="text-[10px] font-mono text-white/40 truncate">
                localhost:8000
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
