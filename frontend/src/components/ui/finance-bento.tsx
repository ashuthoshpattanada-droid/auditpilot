"use client";

import * as React from "react";

export interface StreamPoint {
  label: string;
  matched: number;
  variance: number;
  flagged: number;
}

export interface FlaggedQueuePreview {
  invoiceId: string;
  actionType: string;
  poStatus: string;
  amount: number;
}

export interface ExceptionCategory {
  key: string;
  name: string;
  shortCode: string;
  count: number;
  amount: number;
  share: number;
  sparkValues: number[];
}

export interface VendorExposureItem {
  vendorId: string;
  vendorName: string;
  billedAmount: number;
  matchedCount: number;
  flaggedCount: number;
}

export interface VolumeBucket {
  label: string;
  rangeLabel: string;
  matched: number;
  flagged: number;
  variance: number;
}

export interface AuditBentoData {
  totalInvoices: number;
  matchedCount: number;
  flaggedCount: number;
  quarantinedCount: number;
  totalVolumeInr: number;
  matchedAmountInr: number;
  flaggedAmountInr: number;
  totalVarianceInr: number;
  varianceItemCount: number;
  pendingCount: number;
  resolvedCount: number;
  totalQueueCount: number;
  stream: StreamPoint[];
  flaggedQueue: FlaggedQueuePreview[];
  volumeBuckets: VolumeBucket[];
  exceptions: ExceptionCategory[];
  vendorExposure: VendorExposureItem[];
}

export type FinanceBentoData = AuditBentoData;

export interface FinanceBentoProps {
  data: AuditBentoData;
  title?: string;
  subtitle?: string;
  credit?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

const STYLES = `.fpb{font-family:var(--font-geist-sans),Geist,ui-sans-serif,system-ui,-apple-system,sans-serif;-webkit-font-smoothing:antialiased;color:#fff;width:100%}
.fpb *{box-sizing:border-box}
.fpb .fpb-c{border-radius:28px}
.fpb{--acc:#E8FF1F;--t1:#fff;--t2:rgba(255,255,255,.56);--t3:rgba(255,255,255,.38);--hair:rgba(255,255,255,.14);--ease:cubic-bezier(.32,.72,0,1);
    --matched:#FFFFFF;--variance:#A9B2FF;--flagged:#FFB37A}
.fpb .fpb-c{position:relative;padding:20px 22px 22px;background:#000;color:#fff}
.fpb .top{display:flex;align-items:center;gap:14px;min-height:44px;margin-bottom:16px}
.fpb .top h1{margin:0;font-size:24px;font-weight:700;letter-spacing:-.03em;flex:1}
.fpb .top h1 span{font-weight:500;color:var(--t3);font-size:14px;letter-spacing:-.01em;margin-left:12px}
.fpb .seg{display:flex;padding:3px;gap:2px;border-radius:14px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12)}
.fpb .seg span{display:inline-flex;align-items:center;height:28px;padding:0 12px;border-radius:11px;background:#fff;color:#0b0b0c;font:600 12.5px var(--font-geist-mono),"Geist Mono",monospace}
.fpb .ctrls{display:flex;gap:10px}
.fpb .grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:14px}
.fpb .h1{height:376px}
.fpb .h2{height:168px}
.fpb .h3{height:330px}
.fpb #nw{grid-column:span 8}
.fpb #alloc{grid-column:span 4}
.fpb .kpi{grid-column:span 3}
.fpb #flow{grid-column:span 5}
.fpb #crypto{grid-column:span 4}
.fpb #stocks{grid-column:span 3}
@media (max-width:1199px){.fpb #nw{grid-column:span 12}
.fpb #alloc{grid-column:span 6;grid-row:span 2;height:auto}
.fpb .kpi{grid-column:span 6}
.fpb #flow{grid-column:span 12}
.fpb #crypto,.fpb #stocks{grid-column:span 6}}
@media (max-width:767px){.fpb .fpb-c{padding:16px 14px}
.fpb .top{flex-wrap:wrap;height:auto;gap:12px}
.fpb .top h1{flex:1;font-size:22px}
.fpb .top h1 span{display:block;margin:4px 0 0}
.fpb .ctrls{order:3}
.fpb #nw{height:420px}
.fpb #nw .legend{flex:1 0 100%;order:3;margin-top:8px}
.fpb #nw .hrow{flex-wrap:wrap}
.fpb #nw .nrow{flex-wrap:wrap;gap:6px 16px}
.fpb #alloc{grid-column:span 12;grid-row:auto;height:376px}
.fpb .kpi{grid-column:span 6}
.fpb #crypto,.fpb #stocks{grid-column:span 12}
.fpb .grid{gap:12px}}
@media (max-width:520px){.fpb .kpi{grid-column:span 12}}
.fpb .card{position:relative;border-radius:28px;overflow:hidden;opacity:0;transform:translateY(14px) scale(.985);transition:opacity .7s ease,transform .9s var(--ease)}
.fpb .in .card{opacity:1;transform:none}
.fpb .card .rim{position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 1px 0 rgba(255,255,255,.2),inset 0 0 0 1px rgba(255,255,255,.06);pointer-events:none;z-index:9}
.fpb .g{position:absolute;inset:0}
.fpb .core{position:absolute;left:10%;right:10%;top:16%;bottom:-6%;border-radius:90px;filter:blur(60px)}
.fpb .glass{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);backdrop-filter:blur(20px)}
.fpb .glass .rim{display:none}
.fpb .in-c{position:absolute;inset:0;padding:22px 24px;z-index:2}
.fpb .ttl{font-size:18px;font-weight:600;letter-spacing:-.02em;display:flex;align-items:center;gap:8px}
.fpb .cap{font-size:11.5px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--t2)}
.fpb .big{font-size:40px;font-weight:200;letter-spacing:-.04em;line-height:1;font-variant-numeric:tabular-nums}
.fpb .delta{font:600 12.5px var(--font-geist-mono),"Geist Mono",monospace;color:var(--acc);letter-spacing:-.02em}
.fpb .muted{font-size:12.5px;color:var(--t3);font-weight:500;letter-spacing:-.01em}
.fpb .chip{display:inline-flex;align-items:center;height:22px;padding:0 9px;border-radius:11px;background:rgba(0,0,0,.85);color:#fff;font:600 11px var(--font-geist-mono),"Geist Mono",monospace;letter-spacing:-.02em;white-space:nowrap}
.fpb .legend{display:flex;gap:16px;font-size:12px;font-weight:500;color:var(--t2)}
.fpb .legend span{display:inline-flex;align-items:center;gap:6px}
.fpb .legend i{width:8px;height:8px;border-radius:50%}
.fpb .row{display:flex;align-items:center;gap:12px}
.fpb .mono{font-family:var(--font-geist-mono),"Geist Mono",monospace;font-variant-numeric:tabular-nums}
.fpb .dots{max-width:100%;height:auto;display:block}
.fpb .dots circle{transition:opacity .26s,transform .26s;transform-box:fill-box;transform-origin:center}
.fpb .tip{position:fixed;z-index:50;pointer-events:none;background:rgba(14,14,16,.94);color:#fff;border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:9px 11px;font-size:12px;
    backdrop-filter:blur(16px);box-shadow:0 12px 30px -10px rgba(0,0,0,.6);opacity:0;transform:translateY(4px);transition:opacity .15s,transform .15s;white-space:nowrap;min-width:160px}
.fpb .tip.on{opacity:1;transform:none}
.fpb .tip .t{color:var(--t2);margin-bottom:5px;font-weight:500}
.fpb .tip .r{display:flex;justify-content:space-between;gap:14px;align-items:center;line-height:19px}
.fpb .tip .r span{display:inline-flex;align-items:center;gap:6px;color:var(--t2)}
.fpb .tip i{width:7px;height:7px;border-radius:50%}
.fpb .tip b{font:500 12px var(--font-geist-mono),"Geist Mono",monospace}
@media (prefers-reduced-motion: reduce){.fpb .card{transition:none}}`;

function esc(value: unknown): string {
  const map: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return String(value ?? "").replace(/[&<>"']/g, (ch) => map[ch] ?? ch);
}

function formatInr(value: number, { dec = 0, compact = false } = {}): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "−" : "";
  if (compact && abs >= 100000) {
    return `${sign}₹${(abs / 100000).toFixed(abs >= 1000000 ? 1 : 2)}L`;
  }
  if (compact && abs >= 1000) {
    return `${sign}₹${(abs / 1000).toFixed(abs >= 10000 ? 0 : 1)}K`;
  }
  return `${sign}₹${abs.toLocaleString("en-IN", {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  })}`;
}

function buildMarkup(opts: { title: string; subtitle: string }): string {
  return `<div class="fpb-c canvas">
      <div class="top">
        <h1>${esc(opts.title)}<span id="asof">${esc(opts.subtitle)}</span></h1>
        <div class="ctrls">
          <div class="seg" role="status" aria-label="Currency"><span>INR (₹)</span></div>
        </div>
      </div>
      <div class="grid" id="grid">
        <section class="card h1" id="nw" aria-label="Total AP Volume Audited"></section>
        <section class="card h1" id="alloc" aria-label="Reconciliation Health"></section>
        <section class="card h2 kpi" id="ret" aria-label="Match Rate"></section>
        <section class="card glass h2 kpi" id="cash" aria-label="Exact Variance in INR"></section>
        <section class="card glass h2 kpi" id="pay" aria-label="Flagged Invoices"></section>
        <section class="card glass h2 kpi" id="goals" aria-label="Audit Progress"></section>
        <section class="card h3" id="flow" aria-label="Matched vs Flagged Volume"></section>
        <section class="card h3" id="crypto" aria-label="Exception Breakdown"></section>
        <section class="card h3" id="stocks" aria-label="Batch and Vendor Exposure"></section>
      </div>
    </div>
<div class="tip" id="tip"></div>`;
}

interface GradientConfig {
  top: string;
  base: string;
  bottom: string;
  core: string;
}

const GRADIENTS: Record<string, GradientConfig> = {
  blue: { top: "#b9a6ff", base: "#2e43ff", bottom: "#6d7dff", core: "#05082a" },
  graph: { top: "#9a9aa8", base: "#3a3a44", bottom: "#55555f", core: "#060608" },
  pink: { top: "#ffb3d6", base: "#ff2a85", bottom: "#ff6aa8", core: "#3a031c" },
  copper: { top: "#f6bf96", base: "#c2683a", bottom: "#dc8a5c", core: "#1d0b05" },
  green: { top: "#a6e8c8", base: "#36956f", bottom: "#58b58c", core: "#061d15" },
  lime: { top: "#f4ffb8", base: "#a3c400", bottom: "#c9e03a", core: "#121700" },
};

const GLYPHS: Record<string, string[]> = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  "₹": ["11111", "00010", "11111", "01100", "00100", "00010", "00001"],
  ",": ["0", "0", "0", "0", "0", "1", "1"],
  " ": ["00", "00", "00", "00", "00", "00", "00"],
};

function bgMarkup({ top, base, bottom, core }: GradientConfig): string {
  return `<div class="g" style="background:linear-gradient(180deg,${top} 0%,${base} 36%,${base} 74%,${bottom} 100%)"></div><div class="core" style="background:${core}"></div>`;
}

function smoothPath(points: [number, number][], move = true): string {
  if (points.length === 0) return "";
  let d = (move ? "M" : "L") + `${points[0][0]},${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    const k = 0.17;
    d += `C${p1[0] + (p2[0] - p0[0]) * k},${p1[1] + (p2[1] - p0[1]) * k} ${p2[0] - (p3[0] - p1[0]) * k},${p2[1] - (p3[1] - p1[1]) * k} ${p2[0]},${p2[1]}`;
  }
  return d;
}

function polarToXY(r: number, deg: number): [number, number] {
  return [
    r * Math.cos((deg * Math.PI) / 180),
    r * Math.sin((deg * Math.PI) / 180),
  ];
}

function mountAuditBento(root: HTMLElement, data: AuditBentoData): () => void {
  let alive = true;
  const rafIds = new Set<number>();

  const raf = (fn: FrameRequestCallback): number => {
    if (!alive) return 0;
    const id = requestAnimationFrame((ts) => {
      rafIds.delete(id);
      if (alive) fn(ts);
    });
    rafIds.add(id);
    return id;
  };

  const $id = (id: string): HTMLElement => {
    const node = root.querySelector<HTMLElement>(`#${id}`);
    if (!node) {
      throw new Error(`Missing AuditBento element #${id}`);
    }
    return node;
  };

  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  const ACCENT = "#E8FF1F";
  const T2 = "rgba(255,255,255,.56)";
  const T3 = "rgba(255,255,255,.38)";
  const HAIR = "rgba(255,255,255,.14)";
  const COLORS = {
    matched: "#FFFFFF",
    variance: "#A9B2FF",
    flagged: "#FFB37A",
  };
  const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
  const SVG_NS = "http://www.w3.org/2000/svg";

  const svgEl = (
    tag: string,
    attrs: Record<string, string | number> = {},
    parent?: Element
  ): SVGElement => {
    const el = document.createElementNS(SVG_NS, tag);
    for (const key in attrs) {
      el.setAttribute(key, String(attrs[key]));
    }
    if (parent) parent.appendChild(el);
    return el;
  };

  function createDotNumber(container: Element, size: number) {
    const MAX_COLS = 64;
    const svg = svgEl("svg", { class: "dots", "aria-hidden": "true" }, container);
    const cells: [number, number, SVGCircleElement][] = [];
    for (let x = 0; x < MAX_COLS; x++) {
      for (let y = 0; y < 7; y++) {
        const dot = svgEl(
          "circle",
          {
            cx: x * size + size / 2,
            cy: y * size + size / 2,
            r: size * 0.36,
            fill: "#fff",
            opacity: 0,
          },
          svg
        ) as SVGCircleElement;
        dot.style.transitionDelay = `${x * 6}ms`;
        cells.push([x, y, dot]);
      }
    }

    const renderText = (txt: string) => {
      const lit = new Set<number>();
      let cursor = 0;
      for (const ch of txt) {
        const glyph = GLYPHS[ch] || GLYPHS[" "];
        const w = glyph[0].length;
        for (let r = 0; r < 7; r++) {
          for (let c = 0; c < w; c++) {
            if (glyph[r][c] === "1") lit.add((cursor + c) * 8 + r);
          }
        }
        cursor += w + 1;
      }
      const cols = Math.min(MAX_COLS, Math.max(1, cursor - 1));
      for (const [x, y, dot] of cells) {
        const on = lit.has(x * 8 + y);
        dot.setAttribute("opacity", on ? "1" : x < cols ? ".08" : "0");
        dot.style.transform = on ? "none" : "scale(.55)";
      }
      svg.setAttribute("width", String(cols * size));
      svg.setAttribute("height", String(7 * size));
      svg.setAttribute("viewBox", `0 0 ${cols * size} ${7 * size}`);
    };

    let animId = 0;
    let current = 0;
    return {
      count(target: number, duration = 900) {
        cancelAnimationFrame(animId);
        const startVal = current;
        const startTime = performance.now();
        let lastStr = "";
        const step = (now: number) => {
          const p = reducedMotion ? 1 : Math.min(1, (now - startTime) / duration);
          current = startVal + (target - startVal) * easeOut(p);
          const str = `₹${Math.round(current).toLocaleString("en-IN")}`;
          if (str !== lastStr) {
            renderText(str);
            lastStr = str;
          }
          if (p < 1) animId = raf(step);
        };
        animId = raf(step);
      },
    };
  }

  function tween(
    el: HTMLElement,
    target: number,
    fmt: (v: number) => string,
    dur = 900
  ) {
    const startVal = Number(el.dataset.v) || 0;
    const startTime = performance.now();
    el.dataset.v = String(target);
    const step = (now: number) => {
      const p = reducedMotion ? 1 : Math.min(1, (now - startTime) / dur);
      el.textContent = fmt(startVal + (target - startVal) * easeOut(p));
      if (p < 1) raf(step);
    };
    step(startTime);
  }

  const tipEl = $id("tip");
  function showTip(
    x: number,
    y: number,
    title: string,
    rows: [string, string, string?][]
  ) {
    tipEl.innerHTML =
      `<div class="t">${esc(title)}</div>` +
      rows
        .map(
          ([label, val, dotColor]) =>
            `<div class="r"><span>${dotColor ? `<i style="background:${dotColor}"></i>` : ""}${esc(label)}</span><b>${esc(val)}</b></div>`
        )
        .join("");
    tipEl.classList.add("on");
    const rect = tipEl.getBoundingClientRect();
    let left = x + 16;
    let top = y - rect.height - 14;
    if (left + rect.width > window.innerWidth - 8) left = x - rect.width - 16;
    if (top < 8) top = y + 16;
    tipEl.style.left = `${left}px`;
    tipEl.style.top = `${top}px`;
  }
  const hideTip = () => tipEl.classList.remove("on");

  const matchRatePct =
    data.totalInvoices > 0
      ? Math.min(100, Math.max(0, (data.matchedCount / data.totalInvoices) * 100))
      : 0;

  // 1. Large Blue Stream Card — Total AP Volume Audited
  const nwCard = $id("nw");
  nwCard.innerHTML = `${bgMarkup(GRADIENTS.blue)}<div class="in-c">
  <div class="row hrow" style="justify-content:space-between"><div class="ttl">Total AP Volume Audited</div>
    <div class="legend"><span><i style="background:${COLORS.matched}"></i>Matched</span><span><i style="background:${COLORS.variance}"></i>Variance</span><span><i style="background:${COLORS.flagged}"></i>Flagged</span></div></div>
  <div class="row nrow" style="margin-top:16px;align-items:flex-end;gap:16px"><div class="nwn"></div>
    <div style="padding-bottom:6px"><div class="delta nwd"></div><div class="muted nwc" style="margin-top:3px"></div></div></div>
  <svg class="nws" style="position:absolute;left:0;right:0;bottom:0;display:block" aria-hidden="true"></svg></div><div class="rim"></div>`;

  const nwDot = createDotNumber(
    nwCard.querySelector(".nwn")!,
    window.innerWidth < 520 ? 5.2 : 6.6
  );
  let nwProgress = 0;
  let nwRaf = 0;

  const streamPoints =
    data.stream.length > 0
      ? data.stream
      : [{ label: "Batch", matched: 0, variance: 0, flagged: 0 }];

  function drawStream() {
    const svg = nwCard.querySelector<SVGSVGElement>(".nws")!;
    const W = nwCard.clientWidth;
    const H = 226;
    const topPad = 26;
    const botPad = 26;
    const midY = topPad + (H - topPad - botPad) / 2;
    svg.setAttribute("width", String(W));
    svg.setAttribute("height", String(H));
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

    const n = streamPoints.length;
    if (n === 0) return;

    const stackTotals = streamPoints.map(
      (p) => Math.max(0, p.matched) + Math.max(0, p.variance) + Math.max(0, p.flagged)
    );
    const maxTot = Math.max(1, ...stackTotals);
    const halfH = (H - topPad - botPad) / 2;
    const xAt = (idx: number) => -16 + (idx / Math.max(1, n - 1)) * (W + 32);
    const easeVal = easeOut(nwProgress);

    const bands = streamPoints.map((p, i) => {
      const m = Math.max(0, p.matched);
      const v = Math.max(0, p.variance);
      const f = Math.max(0, p.flagged);
      const totalStack = stackTotals[i];
      const visualH =
        totalStack > 0 ? (0.18 + 0.82 * (totalStack / maxTot)) * halfH : halfH * 0.1;
      const scale = totalStack > 0 ? (visualH * easeVal) / totalStack : 0;
      const bm = m * scale;
      const bmv = (m + v) * scale;
      const bmvf = (m + v + f) * scale;
      return { bm, bmv, bmvf };
    });

    const bandPath = (key: "bm" | "bmv" | "bmvf") => {
      const upper: [number, number][] = streamPoints.map(
        (_, i): [number, number] => [xAt(i), midY - bands[i][key]]
      );
      const lower: [number, number][] = streamPoints
        .map((_, i): [number, number] => [xAt(i), midY + bands[i][key]])
        .reverse();
      return smoothPath(upper) + smoothPath(lower, false) + "Z";
    };

    const markers =
      n >= 3
        ? [Math.round((n - 1) * 0.2), Math.round((n - 1) * 0.58), n - 1]
        : [n - 1];

    svg.innerHTML = `
    <defs><linearGradient id="nwf" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".25" stop-color="#fff" stop-opacity="1"/></linearGradient>
      <mask id="nwm"><rect width="${W}" height="${H}" fill="url(#nwf)"/></mask></defs>
    <g mask="url(#nwm)">
      <path d="${bandPath("bmvf")}" fill="${COLORS.flagged}" opacity=".95"/>
      <path d="${bandPath("bmv")}" fill="${COLORS.variance}"/>
      <path d="${bandPath("bm")}" fill="${COLORS.matched}" opacity=".95"/>
    </g>
    ${markers
      .map((idx, m) => {
        const px = Math.min(W - 44, Math.max(44, xAt(idx)));
        const auditedAmt =
          streamPoints[idx].matched + streamPoints[idx].flagged;
        return `<g style="opacity:${easeVal > 0.6 ? 1 : 0};transition:opacity .4s ${m * 0.08}s">
      <line x1="${px}" x2="${px}" y1="${topPad - 4}" y2="${H - botPad + 4}" stroke="rgba(0,0,0,.55)" stroke-width="1.5"/>
      <rect x="${px - 38}" y="${topPad - 14}" width="76" height="22" rx="11" fill="#000"/><text x="${px}" y="${topPad + 1}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#fff" font-family="Geist Mono, monospace">${esc(formatInr(auditedAmt, { compact: true }))}</text>
      <rect x="${px - 34}" y="${H - botPad - 8}" width="68" height="22" rx="11" fill="#000"/><text x="${px}" y="${H - botPad + 7}" text-anchor="middle" font-size="10" font-weight="500" fill="rgba(255,255,255,.72)" font-family="Geist Mono, monospace">${esc(streamPoints[idx].label)}</text></g>`;
      })
      .join("")}
    <line class="hl" y1="${topPad}" y2="${H - botPad}" stroke="#fff" stroke-width="1.5" opacity="0"/>
    <rect width="${W}" height="${H}" fill="transparent" class="hit"/>`;

    const hit = svg.querySelector<SVGRectElement>(".hit")!;
    const hl = svg.querySelector<SVGLineElement>(".hl")!;
    hit.onpointermove = (e) => {
      const rect = svg.getBoundingClientRect();
      const sx = rect.width / W;
      const vx = (e.clientX - rect.left) / sx;
      const idx = Math.max(
        0,
        Math.min(n - 1, Math.round(((vx + 16) / (W + 32)) * Math.max(1, n - 1)))
      );
      const pt = streamPoints[idx];
      hl.setAttribute("x1", String(xAt(idx)));
      hl.setAttribute("x2", String(xAt(idx)));
      hl.setAttribute("opacity", "1");
      showTip(
        rect.left + xAt(idx) * sx,
        rect.top + (midY - bands[idx].bmvf) * sx,
        pt.label,
        [
          ["Matched", formatInr(pt.matched), COLORS.matched],
          ["Variance", formatInr(pt.variance), COLORS.variance],
          ["Flagged", formatInr(pt.flagged), COLORS.flagged],
          ["Audited", formatInr(pt.matched + pt.flagged)],
        ]
      );
    };
    hit.onpointerleave = () => {
      hl.setAttribute("opacity", "0");
      hideTip();
    };
  }

  function updateStream() {
    nwDot.count(data.totalVolumeInr);
    nwCard.querySelector(".nwd")!.textContent = `${matchRatePct.toFixed(1)}% matched`;
    nwCard.querySelector(".nwc")!.textContent = `${data.matchedCount} matched · ${data.flaggedCount} flagged invoices`;
    cancelAnimationFrame(nwRaf);
    const t0 = performance.now();
    nwProgress = 0;
    const step = (now: number) => {
      nwProgress = reducedMotion ? 1 : Math.min(1, (now - t0) / 1100);
      drawStream();
      if (nwProgress < 1) nwRaf = raf(step);
    };
    nwRaf = raf(step);
  }

  // 2. Top-Right Dark Gauge Card — Reconciliation Health
  const allocCard = $id("alloc");
  allocCard.innerHTML = `${bgMarkup(GRADIENTS.graph)}<div class="in-c">
  <div class="row" style="justify-content:space-between"><div class="ttl">Reconciliation Health</div><span class="chip" style="background:rgba(255,255,255,.12)">3-Way Match</span></div>
  <svg class="alg" width="300" height="168" viewBox="-150 -150 300 168" style="position:absolute;left:50%;margin-left:-150px;top:70px" aria-hidden="true"></svg>
  <div class="all" style="position:absolute;left:24px;right:24px;bottom:20px"></div></div><div class="rim"></div>`;

  function updateHealthGauge() {
    const volTotal = Math.max(1, data.totalVolumeInr);
    const matchedVolShare = Math.min(1, data.matchedAmountInr / volTotal);
    const flaggedVolShare = Math.min(1, data.flaggedAmountInr / volTotal);
    const varianceVolShare = Math.min(1, data.totalVarianceInr / volTotal);

    const ticks = 56;
    const svg = allocCard.querySelector(".alg")!;
    let paths = "";
    for (let i = 0; i <= ticks; i++) {
      const f = i / ticks;
      const deg = 180 + f * 180;
      const bucket: keyof typeof COLORS =
        f <= matchedVolShare
          ? "matched"
          : f <= matchedVolShare + flaggedVolShare
            ? "flagged"
            : "variance";
      const [x1, y1] = polarToXY(136, deg);
      const [x2, y2] = polarToXY(i % 7 === 0 ? 112 : 118, deg);
      paths += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${COLORS[bucket]}" stroke-opacity="${bucket === "variance" ? 0.85 : 1}" stroke-width="3.2" stroke-linecap="round" style="opacity:0;animation:tk .4s ${i * 10}ms forwards"/>`;
    }
    const centerPct = Math.round(matchRatePct);
    paths += `<text y="-22" text-anchor="middle" font-family="Geist, sans-serif" font-weight="200" font-size="52" fill="#fff" letter-spacing="-2">${centerPct}<tspan font-size="17" dy="-24" fill="${T2}">%</tspan></text><text y="0" text-anchor="middle" font-size="12" font-weight="500" fill="${T3}" font-family="Geist, sans-serif">matched</text>`;
    svg.innerHTML = `<style>@keyframes tk{to{opacity:1}}</style>` + paths;

    const listRows: [string, number, number, keyof typeof COLORS][] = [
      ["Matched", matchedVolShare, data.matchedAmountInr, "matched"],
      ["Flagged", flaggedVolShare, data.flaggedAmountInr, "flagged"],
      ["Variance", varianceVolShare, data.totalVarianceInr, "variance"],
    ];
    allocCard.querySelector(".all")!.innerHTML = listRows
      .map(
        ([name, pct, amt, key], idx) =>
          `<div class="row" style="height:30px;${idx ? "border-top:1px solid rgba(255,255,255,.1)" : ""}"><i style="width:8px;height:8px;border-radius:50%;background:${COLORS[key]}"></i><span style="flex:1;font-size:13px;font-weight:600">${name}</span><span class="mono muted" style="width:48px;text-align:right">${(pct * 100).toFixed(1)}%</span><span class="mono" style="width:94px;text-align:right;font-size:12.5px">${formatInr(amt)}</span></div>`
      )
      .join("");
  }

  // 3. Lime Accent Tile — Match Rate (capped 0-100%)
  const retCard = $id("ret");
  retCard.innerHTML = `${bgMarkup(GRADIENTS.lime)}<div class="in-c"><div class="row" style="justify-content:space-between"><div class="cap">Match Rate</div><span class="chip rtc"></span></div>
  <div style="position:absolute;left:22px;bottom:34px;display:flex;align-items:center;gap:8px"><svg width="26" height="32" viewBox="0 0 34 40" aria-hidden="true"><path d="M8 21l6 6 12-14" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <span class="big rtv" style="font-size:48px">0.0%</span></div>
  <div class="muted rtp" style="position:absolute;left:24px;bottom:14px;font-size:11.5px"></div></div><div class="rim"></div>`;

  function updateMatchRate() {
    tween(
      retCard.querySelector<HTMLElement>(".rtv")!,
      matchRatePct,
      (v) => `${v.toFixed(1)}%`
    );
    retCard.querySelector(".rtc")!.textContent =
      `${data.matchedCount}/${data.totalInvoices} OK`;
    retCard.querySelector(".rtp")!.textContent = "3-way PO · INV · PAY verified";
  }

  // 4. Glass Tile 2 — Exact Variance (₹)
  const cashCard = $id("cash");
  cashCard.innerHTML = `<div class="in-c"><div class="row" style="justify-content:space-between"><div class="cap">Exact Variance (₹)</div><span class="muted">${data.varianceItemCount} item${data.varianceItemCount === 1 ? "" : "s"}</span></div>
  <div class="row" style="margin-top:14px;align-items:baseline;justify-content:space-between"><span class="big csv" style="font-size:34px">₹0</span><span class="mono muted" style="font-size:11.5px">Pending resolution</span></div>
  <svg class="cst" width="100%" height="22" style="position:absolute;left:24px;right:24px;bottom:22px;width:calc(100% - 48px)" aria-hidden="true"></svg></div>`;

  function updateVarianceTile() {
    tween(cashCard.querySelector<HTMLElement>(".csv")!, data.totalVarianceInr, (v) =>
      formatInr(v)
    );
    const svg = cashCard.querySelector(".cst")!;
    const W = svg.getBoundingClientRect().width || 220;
    const n = 36;
    const ratio =
      data.totalVolumeInr > 0
        ? Math.min(1, data.totalVarianceInr / data.totalVolumeInr)
        : 0;
    const visualFrac = data.totalVarianceInr > 0 ? Math.max(0.08, ratio * 10) : 0;
    let lines = "";
    for (let i = 0; i < n; i++) {
      const x = 1 + (i * (W - 2)) / (n - 1);
      const lit = i / (n - 1) <= Math.min(1, visualFrac);
      lines += `<line x1="${x}" x2="${x}" y1="${i % 6 === 0 ? 2 : 8}" y2="20" stroke="${lit ? ACCENT : "rgba(255,255,255,.28)"}" stroke-width="1.6" stroke-linecap="round" style="transition:stroke .2s ${i * 14}ms"/>`;
    }
    const pctLabel = `${(ratio * 100).toFixed(2)}% of AP`;
    svg.innerHTML = `${lines}<text x="${W}" y="0" dy="-4" text-anchor="end" font-size="10" fill="${T3}" font-family="Geist Mono, monospace">${esc(pctLabel)}</text>`;
  }

  // 5. Glass Tile 3 — Flagged Invoices (top 3 real pending items from /api/review-queue)
  const payCard = $id("pay");
  function updateFlaggedQueue() {
    const items = data.flaggedQueue.slice(0, 3);
    payCard.innerHTML = `<div class="in-c" style="padding-bottom:14px"><div class="row" style="justify-content:space-between"><div class="cap">Flagged Invoices</div><span class="mono muted">${data.pendingCount} pending</span></div>
  <div style="margin-top:10px">${
    items.length > 0
      ? items
          .map((item, i) => {
            const badge =
              item.actionType === "DUPLICATE"
                ? "D"
                : item.actionType === "VARIANCE"
                  ? "V"
                  : "R";
            return `<div class="row" style="height:34px;${i ? "border-top:1px solid rgba(255,255,255,.08)" : ""}"><i style="width:24px;height:24px;border-radius:8px;background:rgba(255,255,255,.1);display:grid;place-items:center;font:600 10.5px Geist Mono, monospace;font-style:normal;color:${ACCENT}">${badge}</i><span style="flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.15"><span style="font-size:12.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(item.invoiceId)}</span><span class="muted mono" style="font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(item.poStatus)}</span></span><span class="mono" style="text-align:right;font-size:12px">${formatInr(item.amount)}</span></div>`;
          })
          .join("")
      : `<div class="muted mono" style="padding-top:26px;text-align:center;font-size:11.5px">All flagged invoices cleared</div>`
  }</div></div>`;
  }

  // 6. Glass Tile 4 — Audit Progress
  const goalsCard = $id("goals");
  function updateAuditProgress() {
    const volPct =
      data.totalVolumeInr > 0
        ? Math.min(1, data.matchedAmountInr / data.totalVolumeInr)
        : 0;
    const queuePct =
      data.totalQueueCount > 0
        ? Math.min(1, data.resolvedCount / data.totalQueueCount)
        : 1;

    const bars = [
      {
        label: "Matched Volume",
        progress: volPct,
        rightText: `${Math.round(volPct * 100)}% of ${formatInr(data.totalVolumeInr, { compact: true })}`,
      },
      {
        label: "Queue Resolved",
        progress: queuePct,
        rightText: `${Math.round(queuePct * 100)}% (${data.resolvedCount}/${data.totalQueueCount})`,
      },
    ];

    goalsCard.innerHTML = `<div class="in-c"><div class="row" style="justify-content:space-between"><div class="cap">Audit Progress</div><span class="muted">${data.resolvedCount}/${data.totalQueueCount} done</span></div>
  ${bars
    .map(
      (b, idx) =>
        `<div style="margin-top:${idx ? 14 : 16}px"><div class="row" style="justify-content:space-between;font-size:12.5px;font-weight:600"><span>${esc(b.label)}</span><span class="mono" style="font-weight:500;font-size:11px;color:rgba(255,255,255,.78)">${esc(b.rightText)}</span></div>
    <svg width="100%" height="12" style="margin-top:8px;display:block" class="gl" data-f="${b.progress}" aria-hidden="true"></svg></div>`
    )
    .join("")}</div>`;

    raf(() => {
      goalsCard.querySelectorAll<SVGSVGElement>(".gl").forEach((svg, idx) => {
        const W = svg.getBoundingClientRect().width || 220;
        const n = 40;
        const frac = Number(svg.dataset.f) || 0;
        let lines = "";
        for (let i = 0; i < n; i++) {
          const x = 1 + (i * (W - 2)) / (n - 1);
          const lit = i / (n - 1) <= frac;
          lines += `<line x1="${x}" x2="${x}" y1="${i % 8 === 0 ? 0 : 4}" y2="12" stroke="${lit ? ACCENT : "rgba(255,255,255,.28)"}" stroke-width="1.6" stroke-linecap="round" style="opacity:0;animation:tk2 .3s ${300 + idx * 150 + i * 10}ms forwards"/>`;
        }
        svg.innerHTML = `<style>@keyframes tk2{to{opacity:1}}</style>` + lines;
      });
    });
  }

  // 7. Bottom-Left Pink Wave Card — Matched vs. Flagged Volume
  const flowCard = $id("flow");
  flowCard.innerHTML = `${bgMarkup(GRADIENTS.pink)}<div class="in-c">
  <div class="row" style="justify-content:space-between"><div><div class="ttl">Matched vs. Flagged Volume</div><div class="muted" style="margin-top:4px">Variance <span class="mono" style="color:${ACCENT}">${formatInr(data.totalVarianceInr)}</span> across batch</div></div>
    <div class="legend" style="flex-direction:column;gap:4px;align-items:flex-end"><span><i style="background:#fff"></i>Matched</span><span><i style="background:#FFD0E6"></i>Flagged</span></div></div>
  <svg class="fls" style="position:absolute;left:0;bottom:12px" aria-hidden="true"></svg></div><div class="rim"></div>`;

  let flowRaf = 0;
  const buckets =
    data.volumeBuckets.length > 0
      ? data.volumeBuckets
      : [{ label: "B1", rangeLabel: "Batch", matched: 0, flagged: 0, variance: 0 }];

  function updateVolumeWaves(instant = false) {
    const svg = flowCard.querySelector<SVGSVGElement>(".fls")!;
    const W = flowCard.clientWidth;
    const H = 246;
    const xStart = 50;
    const xEnd = W - 28;
    const midY = H / 2;
    const gap = 16;
    const span = midY - gap - 8;

    const maxVal = Math.max(
      1000,
      ...buckets.map((b) => Math.max(b.matched, b.flagged))
    );
    const niceMax = Math.ceil(maxVal / 10000) * 10000 || Math.ceil(maxVal / 1000) * 1000;
    const tickStep = niceMax / 3;

    svg.setAttribute("width", String(W));
    svg.setAttribute("height", String(H));
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

    const xAt = (idx: number) =>
      xStart + (idx / Math.max(1, buckets.length - 1)) * (xEnd - xStart);
    cancelAnimationFrame(flowRaf);
    const t0 = instant ? -1e6 : performance.now();

    const step = (now: number) => {
      const ease = easeOut(reducedMotion ? 1 : Math.min(1, (now - t0) / 1100));
      const makeCurve = (vals: number[], dir: 1 | -1, factor = 1) =>
        smoothPath(
          vals.map((v, i): [number, number] => [
            xAt(i),
            midY + dir * (gap + ((v * factor) / niceMax) * span * ease),
          ])
        );

      let inner = "";
      [0, 1, 2, 3].forEach((k) => {
        const val = k * tickStep;
        const yTop = midY - gap - (val / niceMax) * span;
        const yBot = midY + gap + (val / niceMax) * span;
        const lbl = val === 0 ? "0" : formatInr(val, { compact: true });
        inner += `<line x1="${xStart}" x2="${xEnd}" y1="${yTop}" y2="${yTop}" stroke="${HAIR}"/><line x1="${xStart}" x2="${xEnd}" y1="${yBot}" y2="${yBot}" stroke="${HAIR}"/>
        <text x="${xStart - 8}" y="${yTop + 3.5}" text-anchor="end" font-size="9.5" fill="${T3}" font-family="Geist Mono, monospace">${esc(lbl)}</text><text x="${xStart - 8}" y="${yBot + 3.5}" text-anchor="end" font-size="9.5" fill="${T3}" font-family="Geist Mono, monospace">${esc(lbl)}</text>`;
      });

      buckets.forEach((b, i) => {
        inner += `<text x="${xAt(i)}" y="${midY + 4}" text-anchor="middle" font-size="10.5" font-weight="500" fill="rgba(255,255,255,.75)" font-family="Geist Mono, monospace">${esc(b.label)}</text>`;
      });

      const matchedVals = buckets.map((b) => b.matched);
      const flaggedVals = buckets.map((b) => b.flagged);

      [0.65, 0.82, 1].forEach((factor, idx) => {
        const layer = 2 - idx;
        inner += `<path d="${makeCurve(matchedVals, -1, factor)}" fill="none" stroke="#fff" stroke-opacity="${[1, 0.5, 0.25][layer]}" stroke-width="${layer ? 1.5 : 2.4}" stroke-linecap="round"/>`;
        inner += `<path d="${makeCurve(flaggedVals, 1, factor)}" fill="none" stroke="#FFD0E6" stroke-opacity="${[1, 0.5, 0.25][layer]}" stroke-width="${layer ? 1.5 : 2.4}" stroke-linecap="round"/>`;
      });

      inner += `<line class="hl" y1="10" y2="${H - 10}" stroke="#fff" stroke-opacity=".5" opacity="0"/><rect class="hit" x="${xStart - 10}" width="${xEnd - xStart + 20}" height="${H}" fill="transparent"/>`;
      svg.innerHTML = inner;

      const hit = svg.querySelector<SVGRectElement>(".hit")!;
      const hl = svg.querySelector<SVGLineElement>(".hl")!;
      hit.onpointermove = (e) => {
        const rect = svg.getBoundingClientRect();
        const sx = rect.width / W;
        const vx = (e.clientX - rect.left) / sx;
        const idx = Math.max(
          0,
          Math.min(
            buckets.length - 1,
            Math.round(((vx - xStart) / Math.max(1, xEnd - xStart)) * Math.max(1, buckets.length - 1))
          )
        );
        const b = buckets[idx];
        hl.setAttribute("x1", String(xAt(idx)));
        hl.setAttribute("x2", String(xAt(idx)));
        hl.setAttribute("opacity", "1");
        showTip(
          rect.left + xAt(idx) * sx,
          rect.top + (midY - gap - (b.matched / niceMax) * span) * sx,
          b.rangeLabel,
          [
            ["Matched", formatInr(b.matched), "#fff"],
            ["Flagged", formatInr(b.flagged), "#FFD0E6"],
            ["Variance", formatInr(b.variance), COLORS.variance],
          ]
        );
      };
      hit.onpointerleave = () => {
        hl.setAttribute("opacity", "0");
        hideTip();
      };
      if (ease < 1) flowRaf = raf(step);
    };
    flowRaf = raf(step);
  }

  // 8. Bottom-Middle Copper Card — Exception Breakdown
  const exCard = $id("crypto");
  exCard.innerHTML = `${bgMarkup(GRADIENTS.copper)}<div class="in-c"><div class="row" style="justify-content:space-between"><div class="ttl">Exception Breakdown</div><span class="muted mono">${data.flaggedCount} flagged</span></div>
  <div class="row" style="margin-top:14px;align-items:flex-end;justify-content:space-between"><span class="big crv" style="font-size:36px">₹0</span><span class="muted mono" style="padding-bottom:4px;font-size:11.5px">Total flagged value</span></div>
  <div class="crb" style="margin-top:16px"></div>
  <div class="crl" style="position:absolute;left:24px;right:24px;bottom:14px"></div></div><div class="rim"></div>`;

  function miniSpark(values: number[], idKey: string): string {
    const ptsArr = values.length > 1 ? values : [0, values[0] ?? 1];
    const W = 80;
    const H = 26;
    const lo = Math.min(...ptsArr);
    const hi = Math.max(...ptsArr);
    const pad = (hi - lo) * 0.2 || 1;
    const yAt = (v: number) => H - 3 - ((v - lo + pad) / (hi - lo + 2 * pad)) * (H - 6);
    const pts: [number, number][] = ptsArr.map((v, i) => [
      2 + (i / Math.max(1, ptsArr.length - 1)) * (W - 6),
      yAt(v),
    ]);
    const last = pts[pts.length - 1];
    const gid = `ex${idKey.replace(/[^a-zA-Z0-9]/g, "")}`;
    return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    <path d="${smoothPath(pts)}L${last[0]},${H}L${pts[0][0]},${H}Z" fill="url(#${gid})"/><path d="${smoothPath(pts)}" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${last[0]}" cy="${last[1]}" r="2.8" fill="${ACCENT}" stroke="rgba(0,0,0,.35)" stroke-width="1"/></svg>`;
  }

  function updateExceptions() {
    tween(exCard.querySelector<HTMLElement>(".crv")!, data.flaggedAmountInr, (v) =>
      formatInr(v)
    );

    const exList = data.exceptions;
    exCard.querySelector(".crb")!.innerHTML = `<div style="display:flex;gap:3px;height:6px">${exList
      .map(
        (c, i) =>
          `<div style="flex:0 0 calc(${Math.max(0.06, c.share) * 100}% - 2px);border-radius:3px;background:rgba(255,255,255,${[0.95, 0.62, 0.34][i] ?? 0.3});transform-origin:left;transform:scaleX(0);transition:transform .8s var(--ease) ${0.1 + i * 0.1}s" class="crs"></div>`
      )
      .join("")}</div>
    <div style="display:flex;gap:6px;margin-top:7px;justify-content:space-between">${exList
      .map(
        (c) =>
          `<span class="mono muted" style="font-size:10.5px;white-space:nowrap">${esc(c.shortCode)} ${Math.round(c.share * 100)}%</span>`
      )
      .join("")}</div>`;

    raf(() =>
      raf(() =>
        exCard.querySelectorAll<HTMLElement>(".crs").forEach((el) => {
          el.style.transform = "scaleX(1)";
        })
      )
    );

    exCard.querySelector(".crl")!.innerHTML = exList
      .map(
        (c, i) => `<div class="row" style="height:50px;${i ? "border-top:1px solid rgba(255,255,255,.1)" : ""}">
    <div style="flex:1;min-width:0"><div style="font-size:13.5px;font-weight:600">${esc(c.name)}</div><div class="mono muted" style="font-size:11px">${c.count} invoice${c.count === 1 ? "" : "s"}</div></div>${miniSpark(c.sparkValues, c.shortCode)}
    <div style="width:86px;text-align:right"><div class="mono" style="font-size:12.5px">${formatInr(c.amount)}</div><div class="mono" style="font-size:10.5px;color:${c.count > 0 ? ACCENT : T3}">${Math.round(c.share * 100)}% share</div></div></div>`
      )
      .join("");
  }

  // 9. Bottom-Right Green Bar Card — Batch / Vendor Exposure
  const vendCard = $id("stocks");
  const vendors = data.vendorExposure.slice(0, 5);
  const topExposureSum = vendors.reduce((sum, v) => sum + v.billedAmount, 0);
  vendCard.innerHTML = `${bgMarkup(GRADIENTS.green)}<div class="in-c"><div class="ttl">Batch / Vendor Exposure</div>
  <div style="margin-top:12px"><span class="big stv" style="font-size:32px">₹0</span></div><div class="row" style="margin-top:6px;gap:8px"><span class="muted mono" style="font-size:11px">Top ${vendors.length} vendors · INR</span></div>
  <svg class="sts" style="position:absolute;left:18px;bottom:14px" aria-hidden="true"></svg></div><div class="rim"></div>`;

  function updateVendorExposure(instant = false) {
    if (!instant) {
      tween(vendCard.querySelector<HTMLElement>(".stv")!, topExposureSum, (v) =>
        formatInr(v)
      );
    }
    const svg = vendCard.querySelector<SVGSVGElement>(".sts")!;
    const W = vendCard.clientWidth - 36;
    const H = 160;
    const botPad = 20;
    const barW = 22;
    const maxV = Math.max(1000, ...vendors.map((v) => v.billedAmount));
    const niceMax = Math.ceil(maxV / 10000) * 10000;
    const leftPad = 36;
    const gap = Math.max(
      6,
      (W - leftPad - barW * Math.max(1, vendors.length)) /
        Math.max(1, vendors.length - 1)
    );
    svg.setAttribute("width", String(W));
    svg.setAttribute("height", String(H));

    const yAt = (v: number) => (H - botPad) * (1 - v / niceMax);
    let inner = "";
    [0, niceMax / 2, niceMax].forEach((tick) => {
      const lbl = tick === 0 ? "0" : formatInr(tick, { compact: true });
      inner += `<text x="0" y="${yAt(tick) + 3.5}" font-size="9" fill="${T3}" font-family="Geist Mono, monospace">${esc(lbl)}</text>`;
    });

    vendors.forEach((v, i) => {
      const bx = leftPad + i * (barW + gap);
      const isTop = i === 0;
      const topY = yAt(v.billedAmount);
      const barH = Math.max(2, H - botPad - topY);
      inner += `<rect x="${bx}" y="${yAt(niceMax)}" width="${barW}" height="${H - botPad - yAt(niceMax)}" rx="${barW / 2}" fill="rgba(0,0,0,.28)"/>
      <rect class="sb" x="${bx}" y="${H - botPad}" width="${barW}" height="0" rx="${barW / 2}" fill="${isTop ? ACCENT : "#fff"}" data-y="${topY}" data-h="${barH}" style="transition:y .8s var(--ease) ${i * 70}ms,height .8s var(--ease) ${i * 70}ms"/>
      <text x="${bx + barW / 2}" y="${H - 3}" text-anchor="middle" font-size="9" fill="${isTop ? "#fff" : T3}" font-family="Geist Mono, monospace">${esc(v.vendorId)}</text>
      <rect class="hit" x="${bx - 4}" y="0" width="${barW + 8}" height="${H}" fill="transparent" data-i="${i}"/>`;
    });

    svg.innerHTML = inner;
    raf(() =>
      raf(() =>
        svg.querySelectorAll<SVGRectElement>(".sb").forEach((bar) => {
          bar.setAttribute("y", bar.dataset.y || "0");
          bar.setAttribute("height", bar.dataset.h || "0");
        })
      )
    );
    svg.querySelectorAll<SVGRectElement>(".hit").forEach((hit) => {
      hit.onpointermove = (e) => {
        const idx = Number(hit.dataset.i);
        const v = vendors[idx];
        showTip(e.clientX, e.clientY, `${v.vendorId} · ${v.vendorName}`, [
          ["Billed", formatInr(v.billedAmount), "#fff"],
          ["Matched", `${v.matchedCount} inv`, COLORS.matched],
          ["Flagged", `${v.flaggedCount} inv`, v.flaggedCount > 0 ? ACCENT : COLORS.variance],
        ]);
      };
      hit.onpointerleave = hideTip;
    });
  }

  function updateAll() {
    updateStream();
    updateHealthGauge();
    updateMatchRate();
    updateVarianceTile();
    updateFlaggedQueue();
    updateAuditProgress();
    updateVolumeWaves();
    updateExceptions();
    updateVendorExposure();
  }

  let resizeTimer: ReturnType<typeof setTimeout> | undefined;
  const ro = new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      cancelAnimationFrame(nwRaf);
      nwProgress = 1;
      drawStream();
      updateVolumeWaves(true);
      updateVendorExposure(true);
      updateVarianceTile();
      updateAuditProgress();
    }, 120);
  });
  ["nw", "flow", "stocks", "cash"].forEach((id) => ro.observe($id(id)));

  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
    if (!alive) return;
    $id("grid").classList.add("in");
    root.querySelectorAll<HTMLElement>(".card").forEach((card, idx) => {
      card.style.transitionDelay = `${idx * 55}ms`;
    });
    updateAll();
  });

  return () => {
    alive = false;
    rafIds.forEach((id) => cancelAnimationFrame(id));
    ro.disconnect();
    if (resizeTimer) clearTimeout(resizeTimer);
  };
}

export function FinanceBento({
  data,
  title = "AuditPilot Overview",
  subtitle = "",
  className = "",
  style,
}: FinanceBentoProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.innerHTML = buildMarkup({ title, subtitle });
    const cleanup = mountAuditBento(el, data);
    return () => {
      cleanup();
      el.innerHTML = "";
    };
  }, [data, title, subtitle]);

  return (
    <>
      <style>{STYLES}</style>
      <div ref={containerRef} className={`fpb ${className}`} style={style} />
    </>
  );
}
