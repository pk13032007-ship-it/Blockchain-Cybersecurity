import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { RiskLevel } from '../types/cybershield';

export function RiskIndicator({ level }: { level: RiskLevel }) {
  if (level === 'HIGH RISK') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-400 whitespace-nowrap shrink-0">
        <ShieldAlert className="w-3.5 h-3.5 text-red-400 shrink-0" />
        <span>HIGH RISK</span>
      </span>
    );
  }
  if (level === 'MEDIUM RISK') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 whitespace-nowrap shrink-0">
        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span>MEDIUM RISK</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap shrink-0">
      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
      <span>LOW RISK</span>
    </span>
  );
}

export function DemoDataBanner({ scopeLabel }: { scopeLabel?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-[#0D1628] border border-sky-500/25 text-xs text-slate-300">
      <div className="flex items-center gap-2.5">
        <span className="font-mono-tabular font-semibold text-cyan-400">DEMO MODE</span>
        <span className="text-slate-600" aria-hidden="true">·</span>
        <span>
          Synthetic Indian cybercrime complaint & regional risk demonstration dataset. Not live government intelligence.
        </span>
      </div>
      {scopeLabel && (
        <span className="font-mono-tabular text-slate-400 whitespace-nowrap">
          Scope: {scopeLabel}
        </span>
      )}
    </div>
  );
}
