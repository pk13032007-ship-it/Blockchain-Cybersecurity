import { KeyRound, Lock, Shield, ShieldCheck, UserCheck } from 'lucide-react';
import type { UserProfile } from '../types/cybershield';
import { DemoDataBanner } from './RiskIndicator';

const RBAC_MATRIX = [
  {
    role: 'National Administrator',
    geoScope: 'All States & UTs',
    caseEdit: 'Full',
    bankAction: 'Full',
    adminPortal: 'Full',
  },
  {
    role: 'State-Level Administrator',
    geoScope: 'Assigned State Only',
    caseEdit: 'State Scope',
    bankAction: 'State Scope',
    adminPortal: 'State Scope',
  },
  {
    role: 'District-Level Officer',
    geoScope: 'Assigned District Only',
    caseEdit: 'District Scope',
    bankAction: 'View Only',
    adminPortal: 'Restricted',
  },
  {
    role: 'Investigation Officer',
    geoScope: 'Assigned State/District',
    caseEdit: 'Assigned Cases',
    bankAction: 'View Only',
    adminPortal: 'Restricted',
  },
  {
    role: 'Bank Representative',
    geoScope: 'FI Nodal Alerts',
    caseEdit: 'No Access',
    bankAction: 'Hold / Ack Workflow',
    adminPortal: 'Restricted',
  },
  {
    role: 'Read-Only Analyst',
    geoScope: 'Aggregate Analytics',
    caseEdit: 'No Access',
    bankAction: 'View Only',
    adminPortal: 'Restricted',
  },
];

export function SettingsSecurityView({
  currentUser,
  availableUsers,
  onSwitchUser,
}: {
  currentUser: UserProfile;
  availableUsers: UserProfile[];
  onSwitchUser: (userId: string) => void;
}) {
  return (
    <div className="space-y-6">
      <DemoDataBanner scopeLabel="Security, Privacy & RBAC Architecture" />

      <div>
        <h1 className="text-2xl font-semibold text-slate-100 tracking-tight">
          Security, Privacy & Session Settings
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Role-based geographic access control, data minimization safeguards, and institutional API readiness.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Active Session & Role Simulator */}
        <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <UserCheck className="w-4 h-4 text-cyan-400" />
            <span>Active Session & Role-Based Access Switcher</span>
          </div>
          <div className="p-3.5 rounded-lg bg-[#0D1628] border border-slate-800/80 text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-400">Authenticated Identity</span>
              <span className="text-slate-100 font-medium">{currentUser.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Badge / Nodal ID</span>
              <span className="font-mono-tabular text-sky-400">{currentUser.badgeId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Assigned Role</span>
              <span className="text-cyan-400 font-medium">{currentUser.role}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Geographic Access Boundary</span>
              <span className="text-slate-200">
                {currentUser.assignedState} · {currentUser.assignedDistrict}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Token Storage Policy</span>
              <span className="text-emerald-400">In-Memory Bearer Token (Zero LocalStorage)</span>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-2">
              Switch Demonstration Role (Server re-issues signed HMAC token & logs audit event)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {availableUsers.map((u) => {
                const active = u.id === currentUser.id;
                return (
                  <button
                    key={u.id}
                    onClick={() => onSwitchUser(u.id)}
                    className={`text-left p-2.5 rounded-lg border text-xs transition-colors ${
                      active
                        ? 'bg-[#101C36] border-sky-500/70 text-white'
                        : 'bg-[#0D1628] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-medium">{u.role}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {u.name} ({u.assignedState})
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Security & Privacy Architecture */}
        <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Defensive Privacy & Encryption Architecture</span>
          </div>
          <div className="space-y-3 text-xs text-slate-300">
            <div className="p-3 rounded-lg bg-[#0D1628] border border-slate-800/70 flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-medium text-slate-100">Zero Exact ATM or Withdrawal Destination Exposure</div>
                <div className="text-slate-400 mt-0.5">
                  GIS heatmaps and predictive scores strictly compute over administrative district centroids to prevent operational leakage or criminal evasion.
                </div>
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#0D1628] border border-slate-800/70 flex items-start gap-2.5">
              <Shield className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-medium text-slate-100">PII Redaction & Data Minimization</div>
                <div className="text-slate-400 mt-0.5">
                  Complainant names, phone numbers, and raw bank account numbers are excluded from analytics tables, CSV exports, and AI assistant prompts.
                </div>
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#0D1628] border border-slate-800/70 flex items-start gap-2.5">
              <KeyRound className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-medium text-slate-100">Server-Verified Sessions & Immutable Audit Trail</div>
                <div className="text-slate-400 mt-0.5">
                  Every API call verifies HMAC-signed session claims and geographic scope on the server, recording every view, mutation, and export.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* RBAC Matrix */}
      <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80">
        <h2 className="text-base font-semibold text-slate-100 mb-3">Role-Based Access Control Matrix</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] text-slate-400 font-medium">
                <th className="py-2.5 pr-3">Role</th>
                <th className="py-2.5 px-3">Geographic Scope</th>
                <th className="py-2.5 px-3">Case Management</th>
                <th className="py-2.5 px-3">Bank Coordination</th>
                <th className="py-2.5 pl-3">Admin Control Center</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {RBAC_MATRIX.map((r) => (
                <tr key={r.role}>
                  <td className="py-2.5 pr-3 font-medium text-slate-200">{r.role}</td>
                  <td className="py-2.5 px-3 text-slate-300">{r.geoScope}</td>
                  <td className="py-2.5 px-3 text-cyan-400">{r.caseEdit}</td>
                  <td className="py-2.5 px-3 text-sky-400">{r.bankAction}</td>
                  <td className="py-2.5 pl-3 text-slate-300">{r.adminPortal}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
