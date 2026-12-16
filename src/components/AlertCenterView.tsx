import { useEffect, useState } from 'react';
import { BellRing, Check, Mail, MessageSquare, Plus, Server, ShieldAlert } from 'lucide-react';
import { apiFetch, formatTimestampShort } from '../lib/api';
import type { AlertType, IntelligenceAlert, NotificationDelivery } from '../types/cybershield';
import { DemoDataBanner, RiskIndicator } from './RiskIndicator';

const ALERT_CATEGORIES: ('ALL' | AlertType)[] = [
  'ALL',
  'Emerging regional fraud trend',
  'Unusual aggregate complaint activity',
  'High-risk regional anomaly',
  'Bank coordination request',
  'Pending investigator review',
  'Model confidence warning',
];

export function AlertCenterView() {
  const [alerts, setAlerts] = useState<IntelligenceAlert[]>([]);
  const [deliveries, setDeliveries] = useState<NotificationDelivery[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | AlertType>('ALL');
  const [simRegion, setSimRegion] = useState('Delhi NCR|New Delhi');
  const [simCategory, setSimCategory] = useState<AlertType>('High-risk regional anomaly');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ alerts: IntelligenceAlert[]; deliveries: NotificationDelivery[] }>('/api/alerts').then((res) => {
      setAlerts(res.alerts);
      setDeliveries(res.deliveries);
    });
  }, []);

  const updateAlertStatus = async (alertId: string, status: IntelligenceAlert['status']) => {
    setFeedback(null);
    try {
      const res = await apiFetch<{ alert: IntelligenceAlert }>(`/api/alerts/${alertId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setAlerts((prev) => prev.map((a) => (a.alertId === alertId ? res.alert : a)));
      setFeedback(`Alert ${alertId} updated to "${status}".`);
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : 'Unable to update alert.');
    }
  };

  const simulateAlert = async () => {
    setFeedback(null);
    const [state, district] = simRegion.split('|');
    try {
      const res = await apiFetch<{ alert: IntelligenceAlert; deliveries: NotificationDelivery[] }>(
        '/api/alerts/simulate',
        {
          method: 'POST',
          body: JSON.stringify({ state, district, category: simCategory }),
        }
      );
      setAlerts((prev) => [res.alert, ...prev]);
      setDeliveries(res.deliveries);
      setFeedback(`Simulated demo alert ${res.alert.alertId} generated for ${district}.`);
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : 'Unable to simulate alert.');
    }
  };

  const filtered = alerts.filter((a) => categoryFilter === 'ALL' || a.category === categoryFilter);

  return (
    <div className="space-y-6">
      <DemoDataBanner scopeLabel="Simulated Notification Architecture · Zero External Alerts Sent" />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-100 tracking-tight">
            Real-Time Alert & Notification Center
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Regional anomaly alerts, verification routing, and simulated institutional notification channels.
          </p>
        </div>

        {/* Simulated Trigger Bar */}
        <div className="flex flex-wrap items-center gap-2 p-2 rounded-xl bg-[#0B1221] border border-slate-800/80">
          <select
            value={simRegion}
            onChange={(e) => setSimRegion(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg bg-[#0D1628] border border-slate-800 text-slate-200"
          >
            <option value="Delhi NCR|New Delhi">New Delhi (Delhi NCR)</option>
            <option value="Maharashtra|Mumbai Suburban">Mumbai Suburban (Maharashtra)</option>
            <option value="Karnataka|Bengaluru Urban">Bengaluru Urban (Karnataka)</option>
            <option value="Jharkhand|Jamtara">Jamtara (Jharkhand)</option>
            <option value="Rajasthan|Bharatpur">Bharatpur (Rajasthan)</option>
          </select>
          <select
            value={simCategory}
            onChange={(e) => setSimCategory(e.target.value as AlertType)}
            className="px-2.5 py-1.5 text-xs rounded-lg bg-[#0D1628] border border-slate-800 text-slate-200"
          >
            {ALERT_CATEGORIES.filter((c) => c !== 'ALL').map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button
            onClick={simulateAlert}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 text-white whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Simulate Demo Alert</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="px-4 py-2.5 rounded-lg bg-[#0D172B] border border-sky-500/30 text-xs text-sky-300">
          {feedback}
        </div>
      )}

      {/* Channel Architecture Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            title: 'Dashboard Notifications',
            status: 'Active (Demo Stream)',
            detail: 'Real-time workspace queue for authorized analysts',
            icon: BellRing,
          },
          {
            title: 'Email Integration Architecture',
            status: 'Simulated Queue Only',
            detail: 'PGP-signed daily regional risk digests (SMTP unconfigured)',
            icon: Mail,
          },
          {
            title: 'SMS Integration Architecture',
            status: 'Simulated Queue Only',
            detail: 'PII-free duty officer escalation IDs (Gateway unconfigured)',
            icon: MessageSquare,
          },
          {
            title: 'Secure Institutional API',
            status: 'mTLS Schema Ready',
            detail: 'Webhook contract for LEA & FI nodal platforms',
            icon: Server,
          },
        ].map((ch) => {
          const Icon = ch.icon;
          return (
            <div key={ch.title} className="p-4 rounded-xl bg-[#0B1221] border border-slate-800/80">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">{ch.title}</span>
                <Icon className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="text-xs font-mono-tabular text-sky-400 mt-2">{ch.status}</div>
              <div className="text-xs text-slate-400 mt-1">{ch.detail}</div>
            </div>
          );
        })}
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#0B1221] border border-slate-800/80">
        {ALERT_CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              categoryFilter === cat ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {cat === 'ALL' ? 'All Alert Types' : cat}
          </button>
        ))}
      </div>

      {/* Active Alerts List */}
      <div className="space-y-3">
        {filtered.map((al) => (
          <div key={al.alertId} className="p-4 rounded-xl bg-[#0B1221] border border-slate-800/80 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-mono-tabular font-semibold text-sky-400">{al.alertId}</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="font-medium text-slate-100">{al.category}</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="text-slate-300">{al.district}, {al.state}</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <RiskIndicator level={al.riskLevel} />
              </div>

              <div className="flex items-center gap-3 text-xs">
                <span className="font-mono-tabular text-slate-400">
                  Confidence: <strong className="text-cyan-400">{al.confidenceScore}%</strong>
                </span>
                <span className="font-mono-tabular text-slate-500">
                  {formatTimestampShort(al.detectionTimestamp)}
                </span>
                <select
                  aria-label={`Status for ${al.alertId}`}
                  value={al.status}
                  onChange={(e) => updateAlertStatus(al.alertId, e.target.value as IntelligenceAlert['status'])}
                  className="px-2.5 py-1 text-xs rounded-md bg-[#0D1628] border border-slate-700 text-slate-200"
                >
                  <option value="Active">Active</option>
                  <option value="Under Verification">Under Verification</option>
                  <option value="Acknowledged">Acknowledged</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-2 border-t border-slate-800/60 text-xs">
              <div>
                <div className="text-slate-400 font-medium mb-1">Supporting Indicators</div>
                <ul className="space-y-1 text-slate-300">
                  {al.supportingIndicators.map((s, idx) => (
                    <li key={idx}>• {s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="text-slate-400 font-medium mb-1">Recommended Verification Action</div>
                <div className="flex items-start gap-1.5 text-amber-300">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{al.recommendedAction}</span>
                </div>
              </div>
              <div>
                <div className="text-slate-400 font-medium mb-1">Responsible Department</div>
                <div className="flex items-center gap-1.5 text-slate-200">
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{al.responsibleDepartment}</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Notification Delivery History */}
      <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80">
        <h2 className="text-base font-semibold text-slate-100 mb-3">
          Notification Dispatch & Delivery Log (Simulated Demo Mode)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] text-slate-400 font-medium">
                <th className="py-2 pr-3">Alert ID</th>
                <th className="py-2 px-3">Channel</th>
                <th className="py-2 px-3">Recipient Group</th>
                <th className="py-2 px-3">Delivery Status</th>
                <th className="py-2 px-3">Summary</th>
                <th className="py-2 pl-3 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {deliveries.map((d) => (
                <tr key={d.id}>
                  <td className="py-2.5 pr-3 font-mono-tabular text-sky-400">{d.alertId}</td>
                  <td className="py-2.5 px-3 text-slate-200">{d.channel}</td>
                  <td className="py-2.5 px-3 text-slate-300">{d.recipientGroup}</td>
                  <td className="py-2.5 px-3 text-cyan-400">{d.deliveryStatus}</td>
                  <td className="py-2.5 px-3 text-slate-400">{d.summary}</td>
                  <td className="py-2.5 pl-3 text-right font-mono-tabular text-slate-500">
                    {formatTimestampShort(d.timestamp)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
