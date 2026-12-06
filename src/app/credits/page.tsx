import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Database, FileCheck2, ShieldCheck } from 'lucide-react';
import { getStaticPlayerDatabase } from '@/lib/playerRepo';
import { TopNav } from '@/ui/TopNav';

export default function DataCreditsPage() {
  const db = getStaticPlayerDatabase();

  return (
    <div className="min-h-screen bg-[#060B19]">
      <TopNav />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-2 rounded-xl border border-white/15 bg-slate-900/80 px-3.5 py-2 text-xs font-bold text-slate-200 transition hover:border-amber-400/50 hover:text-amber-300"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to War Room
        </Link>

        <section className="glass-panel mb-6 rounded-3xl p-6 sm:p-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-bold uppercase tracking-widest text-amber-300">
            <Database className="h-3.5 w-3.5" />
            Static Build-Time Player ETL &amp; Attribution
          </div>
          <h1 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-wide text-white sm:text-4xl">
            Data Credits &amp; Licences
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            All player statistics, phase splits, retained rosters, and auction histories are
            compiled at build time by <code className="font-mono text-amber-300">scripts/build-player-db.ts</code>{' '}
            and validated with Zod into <code className="font-mono text-amber-300">data/players.json</code>.
            The app runs 100% offline with zero runtime scraping and zero external image or audio
            assets.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MetricBox label="Total Players" value={String(db.meta.counts.total)} />
            <MetricBox label="2027 Auction Pool" value={String(db.meta.counts.auction2027Pool)} />
            <MetricBox label="2027 Retained" value={String(db.meta.counts.retained2027)} />
            <MetricBox label="All-Stars (OVR 66+)" value={String(db.meta.counts.allStarsMarquee)} />
          </div>
        </section>

        <div className="space-y-4">
          <SourceCard
            title="1. Cricsheet — Ball-by-Ball IPL Archive & People Register"
            licence="ODC-By v1.0 / CC BY 3.0"
            url="https://cricsheet.org/"
            summary="1,243 IPL ball-by-ball match JSON files (2008-04-18 through 2026-05-31) plus people.csv and names.csv cross-reference registers. Used to compute career IPL batting & bowling stats and Powerplay / Middle / Death phase splits."
          />
          <SourceCard
            title="2. Kaggle & Community IPL Profiles / Auction History Datasets"
            licence="CC0 / Apache 2.0 / CC BY-NC-SA 4.0 / MIT"
            url="https://www.kaggle.com/datasets/rutvikpatel31/ipl-2007-to-2026-complete-ball-by-ball-dataset"
            summary="Cross-checks batting positions and player biographical styles (DOB, batting hand, bowling style) via bhuvaneshprasad/ipl-dataset, plus historical IPL auction prices (2013–2026) via rixabhh/IPL-Auction-Analysis and abhi227070/IPL-2024-SOLD-PLAYER-DATA-ANALYSIS."
          />
          <SourceCard
            title="3. TATA IPL 2027 Official Auction Pool & Retained Squads"
            licence="Official Public Release (BCCI / IPL)"
            url="https://www.iplt20.com/auction/2027"
            summary="Official 282-player shortlisted pool, 184 retained players across all 10 franchises, 66 vacant slots (25 overseas), and base-price slabs (₹30 L to ₹2 Cr)."
          />
          <SourceCard
            title="4. Wikidata Cricket Entities SPARQL"
            licence="CC0 1.0 Universal"
            url="https://query.wikidata.org/"
            summary="Open-licence knowledge graph queried via ESPNcricinfo ID (P2697) to gap-fill dates of birth, sporting nationalities, and handedness."
          />
        </div>

        <section className="glass-panel mt-6 rounded-2xl p-5 text-xs text-slate-300">
          <div className="flex items-center gap-2 font-bold uppercase tracking-wider text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            Entity Resolution &amp; Per-Field Provenance
          </div>
          <p className="mt-2 leading-relaxed">
            Players are matched across sources by Cricsheet &amp; ESPNcricinfo IDs first, then
            normalized-name &amp; alias tables, and finally strict unambiguous fuzzy matching.
            Ambiguous or unmatched records (primarily uncapped domestic debutants with no prior IPL
            appearances) are written to <code className="font-mono text-amber-300">data/_review.csv</code>{' '}
            for review instead of guessing. Every player record stores a per-field{' '}
            <code className="font-mono text-amber-300">provenance</code> map.
          </p>
          <div className="mt-3 flex items-center gap-2 text-slate-400">
            <FileCheck2 className="h-4 w-4 text-sky-400" />
            <span>Generated: {db.meta.generatedAt}</span>
          </div>
        </section>
      </main>
    </div>
  );
}

function MetricBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-950/70 p-3 text-center">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </div>
      <div className="mt-1 font-mono text-2xl font-extrabold text-amber-300 tabular-nums">
        {value}
      </div>
    </div>
  );
}

function SourceCard({
  title,
  licence,
  url,
  summary,
}: {
  title: string;
  licence: string;
  url: string;
  summary: string;
}) {
  return (
    <div className="glass-panel rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold text-white">{title}</h2>
        <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
          {licence}
        </span>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-300">{summary}</p>
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="mt-2 inline-block font-mono text-xs text-sky-400 underline-offset-4 hover:underline"
      >
        {url}
      </a>
    </div>
  );
}
