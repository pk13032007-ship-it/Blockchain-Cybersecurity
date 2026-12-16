import { useEffect, useState } from 'react';
import {
  Activity,
  Lock,
  Plus,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiFetch, formatTimestampShort } from '../lib/api';
import type {
  AuditLogEntry,
  ModelMetricSnapshot,
  RiskLevel,
  UserProfile,
  UserRole,
} from '../types/cybershield';
import { AlertCenterView } from './AlertCenterView';
import { BankCoordinationView } from './BankCoordinationView';
import { ModelMonitoringView } from './ModelMonitoringView';
import { DemoDataBanner, RiskIndicator } from './RiskIndicator';

export type AdminSubTab =
  | 'national-overview'
  | 'regional-analytics'
  | 'officer-management'
  | 'bank-coordination'
  | 'intelligence-alerts'
  | 'model-performance'
  | 'audit-logs'
  | 'system-configuration';

interface AdminPayload {
  users: UserProfile[];
  auditLogs: AuditLogEntry[];
  models: ModelMetricSnapshot[];
  systemConfig: {
    demoModeActive: boolean;
    encryptionAtRest: string;
    transportSecurity: string;
    piiMinimization: string;
    kAnonymityThreshold: number;
    auditRetentionDays: number;
    highRiskThreshold: number;
    mediumRiskThreshold: number;
  };
  regionalSummary: {
    id: string;
    state: string;
    district: string;
    riskScore: number;
    riskLevel: RiskLevel;
    complaintVolume: number;
    recoveryPct: number;
  }[];
}

const ROLES: UserRole[] = [
  'National Administrator',
  'State-Level Administrator',
  'District-Level Officer',
  'Investigation Officer',
  'Bank Representative',
  'Read-Only Analyst',
];

export function AdminControlCenterView({
  currentUser,
  activeSubTab,
  onSelectSubTab,
  onUsersUpdated,
}: {
  currentUser: UserProfile;
  activeSubTab: AdminSubTab;
  onSelectSubTab: (tab: AdminSubTab) => void;
  onUsersUpdated: (users: UserProfile[]) => void;
}) {
  const [data, setData] = useState<AdminPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [auditSearch, setAuditSearch] = useState('');

  // Add Officer Form
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('District-Level Officer');
  const [newState, setNewState] = useState('Maharashtra');
  const [newDistrict, setNewDistrict] = useState('Pune');
  const [formMsg, setFormMsg] = useState<string | null>(null);

  const loadAdminData = async () => {
    setError(null);
    try {
      const res = await apiFetch<AdminPayload>('/api/admin/overview');
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Admin privileges required.');
    }
  };

  useEffect(() => {
    loadAdminData();
  }, [currentUser.id, activeSubTab]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMsg(null);
    try {
      const res = await apiFetch<{ user: UserProfile; users: UserProfile[] }>('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          role: newRole,
          assignedState: newRole === 'National Administrator' ? 'ALL' : newState,
          assignedDistrict:
            newRole === 'National Administrator' || newRole === 'State-Level Administrator'
              ? 'ALL'
              : newDistrict,
        }),
      });
      setNewName('');
      setFormMsg(`Provisioned demo officer profile: ${res.user.name} (${res.user.badgeId})`);
      onUsersUpdated(res.users);
      loadAdminData();
    } catch (err) {
      setFormMsg(err instanceof Error ? err.message : 'Unable to create user.');
    }
  };

  if (error) {
    return (
      <div className="space-y-4">
        <DemoDataBanner scopeLabel="Administrator Control Center" />
        <div className="p-6 rounded-xl bg-[#0B1221] border border-amber-500/40 text-sm text-amber-200 space-y-2">
          <div className="flex items-center gap-2 font-semibold">
            <Lock className="w-4 h-4 text-amber-400" />
            <span>Role-Based Access Restriction Enforced</span>
          </div>
          <p className="text-xs text-slate-300">
            {error} Switch to a National Administrator or State-Level Administrator profile in the header role selector to evaluate the Government Administrator Control Center.
          </p>
        </div>
      </div>
    );
  }

  if (activeSubTab === 'bank-coordination') {
    return <BankCoordinationView currentUser={currentUser} />;
  }
  if (activeSubTab === 'intelligence-alerts') {
    return <AlertCenterView />;
  }
  if (activeSubTab === 'model-performance') {
    return <ModelMonitoringView />;
  }

  const regional = data?.regionalSummary || [];
  const filteredLogs = (data?.auditLogs || []).filter((l) => {
    if (!auditSearch.trim()) return true;
    const q = auditSearch.toLowerCase();
    return (
      l.actorName.toLowerCase().includes(q) ||
      l.action.toLowerCase().includes(q) ||
      l.targetResource.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <DemoDataBanner scopeLabel={`Admin Portal · ${currentUser.role}`} />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-100 tracking-tight">
            Government Administrator Control Center
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            National oversight, role-based regional permissions, officer provisioning, and immutable audit logging.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 p-1 rounded-lg bg-[#0B1221] border border-slate-800/80">
          {(
            [
              ['national-overview', 'National Overview'],
              ['regional-analytics', 'Regional Analytics'],
              ['officer-management', 'Officer Management'],
              ['audit-logs', 'Audit Logs'],
              ['system-configuration', 'System Config'],
            ] as [AdminSubTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => onSelectSubTab(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeSubTab === id ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* National Overview */}
      {activeSubTab === 'national-overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-[#0B1221] border border-slate-800/80">
              <div className="text-xs text-slate-400">Monitored Administrative Zones</div>
              <div className="text-2xl font-semibold text-slate-100 font-mono-tabular mt-2">
                {regional.length} Districts
              </div>
              <div className="text-xs text-slate-500 mt-1">Scoped to {currentUser.assignedState}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#0B1221] border border-slate-800/80">
              <div className="text-xs text-slate-400">High-Risk Districts</div>
              <div className="text-2xl font-semibold text-red-400 font-mono-tabular mt-2">
                {regional.filter((r) => r.riskLevel === 'HIGH RISK').length}
              </div>
              <div className="text-xs text-slate-500 mt-1">Requiring human verification</div>
            </div>
            <div className="p-4 rounded-xl bg-[#0B1221] border border-slate-800/80">
              <div className="text-xs text-slate-400">Active Authorized Personnel</div>
              <div className="text-2xl font-semibold text-cyan-400 font-mono-tabular mt-2">
                {(data?.users || []).length}
              </div>
              <div className="text-xs text-slate-500 mt-1">6 RBAC tiers active</div>
            </div>
            <div className="p-4 rounded-xl bg-[#0B1221] border border-slate-800/80">
              <div className="text-xs text-slate-400">Median Alert Response SLA</div>
              <div className="text-2xl font-semibold text-emerald-400 font-mono-tabular mt-2">
                28 min
              </div>
              <div className="text-xs text-slate-500 mt-1">Demo coordination benchmark</div>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80">
            <h2 className="text-base font-semibold text-slate-100 mb-3">
              Recent Governance Audit Trail
            </h2>
            <div className="space-y-2 text-xs">
              {(data?.auditLogs || []).slice(0, 6).map((log) => (
                <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-slate-800/60">
                  <div>
                    <span className="font-medium text-slate-200">{log.actorName}</span>
                    <span className="text-slate-500"> ({log.actorRole})</span>
                    <span className="text-slate-300"> — {log.action}</span>
                  </div>
                  <div className="font-mono-tabular text-slate-400">
                    {log.outcome} · {formatTimestampShort(log.timestamp)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Regional Analytics */}
      {activeSubTab === 'regional-analytics' && (
        <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80">
          <h2 className="text-base font-semibold text-slate-100 mb-4">
            State & District Aggregate Risk Matrix
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] text-slate-400 font-medium">
                  <th className="py-2.5 pr-3">State</th>
                  <th className="py-2.5 px-3">District</th>
                  <th className="py-2.5 px-3 text-right">Complaint Volume</th>
                  <th className="py-2.5 px-3 text-right">Aggregate Risk Score</th>
                  <th className="py-2.5 px-3">Classification</th>
                  <th className="py-2.5 pl-3 text-right">FI Hold Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {regional.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-800/30">
                    <td className="py-2.5 pr-3 text-slate-200 font-medium">{r.state}</td>
                    <td className="py-2.5 px-3 text-slate-300">{r.district}</td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-200">
                      {r.complaintVolume.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-100 font-semibold">
                      {r.riskScore}/100
                    </td>
                    <td className="py-2.5 px-3"><RiskIndicator level={r.riskLevel} /></td>
                    <td className="py-2.5 pl-3 text-right font-mono-tabular text-emerald-400">
                      {r.recoveryPct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Officer Management */}
      {activeSubTab === 'officer-management' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 p-5 rounded-xl bg-[#0B1221] border border-slate-800/80">
            <div className="flex items-center gap-2 mb-4">
              <Users className="w-4 h-4 text-cyan-400" />
              <h2 className="text-base font-semibold text-slate-100">
                Authorized Personnel & Regional Permissions
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] text-slate-400 font-medium">
                    <th className="py-2.5 pr-3">Badge ID</th>
                    <th className="py-2.5 px-3">Name & Department</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 pl-3">Regional Scope</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-xs">
                  {(data?.users || []).map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-3 font-mono-tabular text-sky-400">{u.badgeId}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-200">{u.name}</div>
                        <div className="text-[11px] text-slate-500">{u.department}</div>
                      </td>
                      <td className="py-2.5 px-3 text-cyan-300">{u.role}</td>
                      <td className="py-2.5 pl-3 text-slate-300">
                        {u.assignedState} · {u.assignedDistrict}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <form onSubmit={handleCreateUser} className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80 space-y-4 h-fit">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <UserPlus className="w-4 h-4 text-sky-400" />
              <span>Provision Demo Officer</span>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Inspector Priya Sharma"
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#0D1628] border border-slate-800 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">RBAC Role</label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#0D1628] border border-slate-800 text-slate-100"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Assigned State</label>
                <input
                  type="text"
                  value={newState}
                  onChange={(e) => setNewState(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg bg-[#0D1628] border border-slate-800 text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">District</label>
                <input
                  type="text"
                  value={newDistrict}
                  onChange={(e) => setNewDistrict(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg bg-[#0D1628] border border-slate-800 text-slate-100"
                />
              </div>
            </div>
            {formMsg && <div className="text-xs text-cyan-300">{formMsg}</div>}
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Demo Officer</span>
            </button>
          </form>
        </div>
      )}

      {/* Audit Logs */}
      {activeSubTab === 'audit-logs' && (
        <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-100">Immutable Security & Access Audit Log</h2>
            <input
              type="text"
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Filter actor, action, or module..."
              className="px-3 py-2 text-xs rounded-lg bg-[#0D1628] border border-slate-800 text-slate-200 w-full sm:w-72"
            />
          </div>
          <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-[#0B1221]">
                <tr className="border-b border-slate-800 text-[11px] text-slate-400 font-medium">
                  <th className="py-2.5 pr-3">Timestamp</th>
                  <th className="py-2.5 px-3">Actor & Role</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Module</th>
                  <th className="py-2.5 px-3">Scope</th>
                  <th className="py-2.5 pl-3 text-right">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {filteredLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 pr-3 font-mono-tabular text-slate-400 whitespace-nowrap">
                      {formatTimestampShort(l.timestamp)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-200">
                      {l.actorName} <span className="text-slate-500">· {l.actorRole}</span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">{l.action}</td>
                    <td className="py-2.5 px-3 text-cyan-400">{l.targetResource}</td>
                    <td className="py-2.5 px-3 text-slate-400">{l.regionScope}</td>
                    <td
                      className={`py-2.5 pl-3 text-right font-medium ${
                        l.outcome === 'Restricted' ? 'text-red-400' : 'text-emerald-400'
                      }`}
                    >
                      {l.outcome}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* System Configuration */}
      {activeSubTab === 'system-configuration' && data && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Security & Privacy Safeguards</span>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-800/60">
                <span className="text-slate-400">Encryption at Rest</span>
                <span className="text-slate-200">{data.systemConfig.encryptionAtRest}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-800/60">
                <span className="text-slate-400">Transport Security</span>
                <span className="text-slate-200">{data.systemConfig.transportSecurity}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-800/60">
                <span className="text-slate-400">PII Minimization</span>
                <span className="text-emerald-400">{data.systemConfig.piiMinimization}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-400">k-Anonymity Aggregation Floor</span>
                <span className="font-mono-tabular text-slate-200">k ≥ {data.systemConfig.kAnonymityThreshold} complaints</span>
              </div>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Activity className="w-4 h-4 text-cyan-400" />
              <span>Risk Scoring Calibration & Retention</span>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-800/60">
                <span className="text-slate-400">High Risk Threshold</span>
                <span className="font-mono-tabular text-red-400">≥ {data.systemConfig.highRiskThreshold}/100</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-800/60">
                <span className="text-slate-400">Medium Risk Threshold</span>
                <span className="font-mono-tabular text-amber-400">≥ {data.systemConfig.mediumRiskThreshold}/100</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-800/60">
                <span className="text-slate-400">Audit Log Retention</span>
                <span className="font-mono-tabular text-slate-200">{data.systemConfig.auditRetentionDays} days</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-400">Demonstration Mode</span>
                <span className="text-cyan-400 font-semibold">Enforced (Synthetic Data Only)</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
