import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertOctagon,
  Briefcase,
  Building2,
  FileWarning,
  IndianRupee,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { apiFetch, formatTimestampShort } from '../lib/api';
import type { IntelligenceAlert, UserProfile } from '../types/cybershield';
import { DemoDataBanner, RiskIndicator } from './RiskIndicator';

interface DashboardData {
  demoBanner: string;
  availableStates: string[];
  kpis: {
    totalComplaints: number;
    newComplaintsToday: number;
    underInvestigation: number;
    amountReportedCr: number;
    amountFrozenCr: number;
    regionalRiskAlerts: number;
    activeInvestigationCases: number;
    pendingBankNotifications: number;
  };
  trends: { month: string; reported: number; frozen: number; resolved: number }[];
  categoryDistribution: { category: string; count: number; amountCr: number }[];
  stateStats: { state: string; complaints: number; reportedCr: number; frozenCr: number; maxRisk: number }[];
  riskDistribution: { level: string; count: number; color: string }[];
  interventionStatus: { status: string; count: number }[];
  recentAlerts: IntelligenceAlert[];
}

const FRAUD_CAT_OPTIONS = [
  'ALL',
  'UPI Fraud',
  'Phishing',
  'Fake Investment Schemes',
  'Internet Banking Fraud',
  'Identity Theft',
  'Social Engineering',
  'Digital Payment Fraud',
  'Online Shopping Fraud',
  'Loan and Financial Scams',
];

export function CommandCenterView({
  currentUser,
  onNavigate,
}: {
  currentUser: UserProfile;
  onNavigate: (tab: string) => void;
}) {
  const [timeframe, setTimeframe] = useState<'7D' | '30D' | '90D' | '1Y'>('30D');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        timeframe,
        state: stateFilter,
        category: categoryFilter,
      });
      const res = await apiFetch<DashboardData>(`/api/dashboard/overview?${params.toString()}`);
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load command center data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setStateFilter('ALL');
  }, [currentUser.id]);

  useEffect(() => {
    loadDashboard();
  }, [timeframe, stateFilter, categoryFilter, currentUser.id]);

  if (error) {
    return (
      <div className="p-6 rounded-xl bg-[#0B1221] border border-red-500/40 text-red-300 flex items-center justify-between">
        <span>{error}</span>
        <button
          onClick={loadDashboard}
          className="px-4 py-2 text-xs font-medium rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-200 transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  const kpis = data?.kpis;
  const freezeRate =
    kpis && kpis.amountReportedCr > 0
      ? ((kpis.amountFrozenCr / kpis.amountReportedCr) * 100).toFixed(1)
      : '0.0';

  const summaryCards = kpis
    ? [
        {
          label: 'Total Cybercrime Complaints',
          value: kpis.totalComplaints.toLocaleString('en-IN'),
          sub: `${timeframe} aggregate window · Demo`,
          icon: FileWarning,
          accent: 'text-sky-400',
        },
        {
          label: 'New Complaints Today',
          value: kpis.newComplaintsToday.toLocaleString('en-IN'),
          sub: '24h intake velocity · Synthetic',
          icon: TrendingUp,
          accent: 'text-cyan-400',
        },
        {
          label: 'Complaints Under Investigation',
          value: kpis.underInvestigation.toLocaleString('en-IN'),
          sub: 'Active LEA verification queue',
          icon: Activity,
          accent: 'text-amber-400',
        },
        {
          label: 'Financial Fraud Reported',
          value: `₹${kpis.amountReportedCr.toFixed(2)} Cr`,
          sub: 'Aggregated reported losses',
          icon: IndianRupee,
          accent: 'text-rose-400',
        },
        {
          label: 'Amount Successfully Frozen',
          value: `₹${kpis.amountFrozenCr.toFixed(2)} Cr`,
          sub: `${freezeRate}% provisional lien rate`,
          icon: ShieldCheck,
          accent: 'text-emerald-400',
        },
        {
          label: 'Aggregate Regional Risk Alerts',
          value: String(kpis.regionalRiskAlerts),
          sub: 'High-risk districts requiring review',
          icon: AlertOctagon,
          accent: 'text-red-400',
        },
        {
          label: 'Active Investigation Cases',
          value: String(kpis.activeInvestigationCases),
          sub: 'Assigned to operational units',
          icon: Briefcase,
          accent: 'text-blue-400',
        },
        {
          label: 'Pending Bank Notifications',
          value: String(kpis.pendingBankNotifications),
          sub: 'Awaiting FI nodal acknowledgment',
          icon: Building2,
          accent: 'text-orange-400',
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <DemoDataBanner
        scopeLabel={
          currentUser.assignedState === 'ALL'
            ? 'National (All States)'
            : `${currentUser.assignedState}${currentUser.assignedDistrict !== 'ALL' ? ` · ${currentUser.assignedDistrict}` : ''}`
        }
      />

      {/* Header & Interactive Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-100 tracking-tight">
            National Cybercrime Intelligence Command Center
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Aggregated regional fraud risk posture, financial lien progress, and investigator coordination metrics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center p-1 rounded-lg bg-[#0D1628] border border-slate-800">
            {(['7D', '30D', '90D', '1Y'] as const).map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  timeframe === tf
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by state"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg bg-[#0D1628] border border-slate-800 text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="ALL">All Accessible States</option>
            {(data?.availableStates || []).map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by fraud category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg bg-[#0D1628] border border-slate-800 text-slate-200 focus:outline-none focus:border-sky-500"
          >
            {FRAUD_CAT_OPTIONS.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'ALL' ? 'All Fraud Categories' : cat}
              </option>
            ))}
          </select>

          <button
            onClick={loadDashboard}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#0D1628] border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 8 Summary Metric Cards */}
      {loading && !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl bg-[#0B1221] border border-slate-800/80 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {summaryCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="p-4 rounded-xl bg-[#0B1221] border border-slate-800/80 hover:border-slate-700/90 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-medium text-slate-400">{card.label}</span>
                  <Icon className={`w-4 h-4 shrink-0 ${card.accent}`} />
                </div>
                <div className="mt-3 text-2xl font-semibold text-slate-100 font-mono-tabular tracking-tight">
                  {card.value}
                </div>
                <div className="mt-1.5 text-xs text-slate-500">{card.sub}</div>
              </div>
            );
          })}
        </div>
      )}

      {/* Primary Charts Row */}
      {data && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Complaint Trends Over Time */}
          <div className="xl:col-span-2 p-5 rounded-xl bg-[#0B1221] border border-slate-800/80">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-100">
                  Complaint Volume & Intervention Trajectory
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Monthly reported complaints vs. cases with bank hold / resolution actions (Demo Data)
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-sky-500" />
                  Reported
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-teal-400" />
                  Lien / Frozen Activity
                </span>
              </div>
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.trends} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="reportedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="frozenGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#14B8A6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#14B8A6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                  <XAxis dataKey="month" stroke="#64748B" fontSize={12} tickLine={false} />
                  <YAxis stroke="#64748B" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0D1629',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#E2E8F0',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="reported"
                    name="Reported Complaints"
                    stroke="#3B82F6"
                    strokeWidth={2}
                    fill="url(#reportedGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="frozen"
                    name="FI Hold Actions"
                    stroke="#14B8A6"
                    strokeWidth={2}
                    fill="url(#frozenGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Risk-Level Distribution & Intervention Status */}
          <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80 flex flex-col justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Regional Risk Distribution
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Aggregated district classification across monitored zones
              </p>
            </div>

            <div className="h-48 my-2">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.riskDistribution}
                    dataKey="count"
                    nameKey="level"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={76}
                    paddingAngle={3}
                  >
                    {data.riskDistribution.map((entry) => (
                      <Cell key={entry.level} fill={entry.color} stroke="none" />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0D1629',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#E2E8F0',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
              {data.riskDistribution.map((r) => (
                <div key={r.level} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: r.color }} />
                    <span className="text-slate-300 font-medium">{r.level}</span>
                  </div>
                  <span className="font-mono-tabular text-slate-200 font-semibold">
                    {r.count} Districts
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Secondary Row: Category Distribution & State-wise Stats */}
      {data && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* Fraud Category Distribution */}
          <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-100">
                  Financial Fraud Category Distribution
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Complaint volume breakdown across major cyber-financial typologies
                </p>
              </div>
              <button
                onClick={() => onNavigate('fraud')}
                className="text-xs font-medium text-cyan-400 hover:text-cyan-300 transition-colors whitespace-nowrap"
              >
                Explore Patterns →
              </button>
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.categoryDistribution.slice(0, 7)}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" horizontal={false} />
                  <XAxis type="number" stroke="#64748B" fontSize={11} />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={155}
                    stroke="#94A3B8"
                    fontSize={11}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0D1629',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#E2E8F0',
                    }}
                  />
                  <Bar dataKey="count" name="Demo Complaints" fill="#06B6D4" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* State-wise Complaint Statistics */}
          <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-100">
                  State-Wise Complaint & Recovery Overview
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Aggregated administrative state totals (Demo Data · No PII)
                </p>
              </div>
              <button
                onClick={() => onNavigate('gis')}
                className="text-xs font-medium text-cyan-400 hover:text-cyan-300 transition-colors whitespace-nowrap"
              >
                Open GIS Heatmap →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] text-slate-400 font-medium">
                    <th className="py-2.5 pr-3">State / UT</th>
                    <th className="py-2.5 px-3 text-right">Complaints</th>
                    <th className="py-2.5 px-3 text-right">Reported (₹ Cr)</th>
                    <th className="py-2.5 px-3 text-right">Frozen (₹ Cr)</th>
                    <th className="py-2.5 pl-3 text-right">Peak Index</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-xs">
                  {data.stateStats.slice(0, 7).map((st) => (
                    <tr key={st.state} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-2.5 pr-3 font-medium text-slate-200">{st.state}</td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-300">
                        {st.complaints.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-300">
                        ₹{st.reportedCr.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular text-emerald-400">
                        ₹{st.frozenCr.toFixed(2)}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono-tabular font-semibold text-slate-100">
                        {st.maxRisk}/100
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Recent Intelligence Alerts */}
      {data && (
        <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Recent Intelligence Alerts & Intervention Status
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Aggregated regional anomalies queued for human analyst or FI verification
              </p>
            </div>
            <button
              onClick={() => onNavigate('alerts')}
              className="text-xs font-medium text-cyan-400 hover:text-cyan-300 transition-colors whitespace-nowrap"
            >
              Manage All Alerts →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] text-slate-400 font-medium">
                  <th className="py-2.5 pr-3">Alert ID</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Administrative Region</th>
                  <th className="py-2.5 px-3">Risk Level</th>
                  <th className="py-2.5 px-3 text-right">Confidence</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 text-right">Detected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {data.recentAlerts.map((al) => (
                  <tr key={al.alertId} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-2.5 pr-3 font-mono-tabular text-sky-400 font-medium">
                      {al.alertId}
                    </td>
                    <td className="py-2.5 px-3 text-slate-200">{al.category}</td>
                    <td className="py-2.5 px-3 text-slate-300">
                      {al.district} · {al.state}
                    </td>
                    <td className="py-2.5 px-3">
                      <RiskIndicator level={al.riskLevel} />
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-300">
                      {al.confidenceScore}%
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">{al.status}</td>
                    <td className="py-2.5 pl-3 text-right font-mono-tabular text-slate-400">
                      {formatTimestampShort(al.detectionTimestamp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
