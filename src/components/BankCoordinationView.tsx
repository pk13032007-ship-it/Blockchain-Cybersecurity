import { useEffect, useState } from 'react';
import { Building2, CheckCircle, FileCheck2, Landmark, ShieldCheck } from 'lucide-react';
import { apiFetch, formatInrCompact, formatTimestampShort } from '../lib/api';
import type { BankAlertRecord, UserProfile } from '../types/cybershield';
import { DemoDataBanner, RiskIndicator } from './RiskIndicator';

export function BankCoordinationView({ currentUser }: { currentUser: UserProfile }) {
  const [alerts, setAlerts] = useState<BankAlertRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [holdInput, setHoldInput] = useState<string>('');
  const [responseNote, setResponseNote] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ bankAlerts: BankAlertRecord[] }>('/api/bank/alerts').then((res) => {
      setAlerts(res.bankAlerts);
      if (res.bankAlerts.length > 0) {
        setSelectedId(res.bankAlerts[0].id);
        setHoldInput(String(res.bankAlerts[0].holdAmountInr));
        setResponseNote(res.bankAlerts[0].lastResponseNote);
      }
    });
  }, [currentUser.id]);

  const activeAlert = alerts.find((a) => a.id === selectedId) || alerts[0] || null;

  useEffect(() => {
    if (activeAlert) {
      setHoldInput(String(activeAlert.holdAmountInr));
      setResponseNote(activeAlert.lastResponseNote);
      setFeedback(null);
    }
  }, [activeAlert?.id]);

  const totalReported = alerts.reduce((s, a) => s + a.reportedAmountInr, 0);
  const totalHold = alerts.reduce((s, a) => s + a.holdAmountInr, 0);
  const pendingCount = alerts.filter(
    (a) => a.status === 'Pending Review' || a.status === 'Verification Requested'
  ).length;
  const recoveryPct = totalReported > 0 ? ((totalHold / totalReported) * 100).toFixed(1) : '0.0';

  const submitWorkflowAction = async (nextStatus: BankAlertRecord['status']) => {
    if (!activeAlert) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ bankAlert: BankAlertRecord }>(
        `/api/bank/alerts/${activeAlert.id}/action`,
        {
          method: 'POST',
          body: JSON.stringify({
            status: nextStatus,
            holdAmountInr: Number(holdInput) || activeAlert.holdAmountInr,
            responseNote: responseNote.trim(),
          }),
        }
      );
      setAlerts((prev) => prev.map((a) => (a.id === res.bankAlert.id ? res.bankAlert : a)));
      setFeedback(`Action "${nextStatus}" recorded and audited for ${res.bankAlert.coordinationRef}.`);
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : 'Unable to submit coordination update.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <DemoDataBanner scopeLabel="FI Nodal Gateway · Masked References Only" />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-100 tracking-tight">
            Bank & Financial Institution Coordination Desk
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Structured inter-agency alert review, provisional lien verification, and recovery tracking without exposing raw account numbers.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 text-xs text-emerald-400">
          <ShieldCheck className="w-4 h-4" />
          <span>Data Minimization Active: Raw Bank Account Numbers Masked</span>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#0B1221] border border-slate-800/80">
          <div className="text-xs text-slate-400">Authorized FI Alerts</div>
          <div className="text-2xl font-semibold text-slate-100 font-mono-tabular mt-2">{alerts.length}</div>
          <div className="text-xs text-slate-500 mt-1">Active nodal coordination items</div>
        </div>
        <div className="p-4 rounded-xl bg-[#0B1221] border border-slate-800/80">
          <div className="text-xs text-slate-400">Pending Verification Requests</div>
          <div className="text-2xl font-semibold text-amber-400 font-mono-tabular mt-2">{pendingCount}</div>
          <div className="text-xs text-slate-500 mt-1">Awaiting FI acknowledgment</div>
        </div>
        <div className="p-4 rounded-xl bg-[#0B1221] border border-slate-800/80">
          <div className="text-xs text-slate-400">Provisional Fund Hold Total</div>
          <div className="text-2xl font-semibold text-emerald-400 font-mono-tabular mt-2">
            {formatInrCompact(totalHold)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Out of {formatInrCompact(totalReported)} reported</div>
        </div>
        <div className="p-4 rounded-xl bg-[#0B1221] border border-slate-800/80">
          <div className="text-xs text-slate-400">Lien / Recovery Progress</div>
          <div className="text-2xl font-semibold text-cyan-400 font-mono-tabular mt-2">{recoveryPct}%</div>
          <div className="text-xs text-slate-500 mt-1">Inter-agency verification SLA active</div>
        </div>
      </div>

      {/* Coordination Queue + Structured Workflow Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 p-5 rounded-xl bg-[#0B1221] border border-slate-800/80">
          <h2 className="text-base font-semibold text-slate-100 mb-4">
            Authorized Inter-Agency Coordination Queue
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] text-slate-400 font-medium">
                  <th className="py-2.5 pr-3">Coord Ref</th>
                  <th className="py-2.5 px-3">Financial Institution (Demo)</th>
                  <th className="py-2.5 px-3">Region</th>
                  <th className="py-2.5 px-3">Risk</th>
                  <th className="py-2.5 px-3 text-right">Hold / Reported</th>
                  <th className="py-2.5 pl-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {alerts.map((al) => {
                  const selected = activeAlert?.id === al.id;
                  return (
                    <tr
                      key={al.id}
                      onClick={() => setSelectedId(al.id)}
                      className={`cursor-pointer transition-colors ${
                        selected ? 'bg-sky-500/10' : 'hover:bg-slate-800/30'
                      }`}
                    >
                      <td className="py-3 pr-3 font-mono-tabular text-sky-400 font-medium">
                        {al.coordinationRef}
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-slate-200 font-medium">{al.fiInstitution}</div>
                        <div className="text-[11px] text-slate-500">{al.fiCategory} · Case {al.caseRef}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-300">
                        {al.district}, {al.state}
                      </td>
                      <td className="py-3 px-3">
                        <RiskIndicator level={al.riskLevel} />
                      </td>
                      <td className="py-3 px-3 text-right font-mono-tabular">
                        <span className="text-emerald-400">{formatInrCompact(al.holdAmountInr)}</span>
                        <span className="text-slate-500"> / {formatInrCompact(al.reportedAmountInr)}</span>
                      </td>
                      <td className="py-3 pl-3 text-cyan-300 font-medium">{al.status}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Structured FI Workflow Panel */}
        {activeAlert && (
          <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80 space-y-4">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-800/80">
              <div>
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Landmark className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="font-mono-tabular">{activeAlert.coordinationRef}</span>
                </div>
                <h3 className="text-base font-semibold text-slate-100 mt-1">
                  {activeAlert.fiInstitution}
                </h3>
                <div className="text-xs text-slate-400 mt-0.5">
                  {activeAlert.fraudCategory} · Requested {formatTimestampShort(activeAlert.requestTimestamp)}
                </div>
              </div>
              <RiskIndicator level={activeAlert.riskLevel} />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-200">Verified Supporting Indicators</div>
              <ul className="space-y-1.5 text-xs text-slate-300 bg-[#0D1628] p-3 rounded-lg border border-slate-800/70">
                {activeAlert.supportingIndicators.map((ind, i) => (
                  <li key={i}>• {ind}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-3 pt-2">
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Verified Provisional Hold Amount (INR)
                </label>
                <input
                  type="number"
                  min={0}
                  max={activeAlert.reportedAmountInr}
                  value={holdInput}
                  onChange={(e) => setHoldInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg bg-[#0D1628] border border-slate-800 text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Nodal Officer Response / Audit Note
                </label>
                <textarea
                  rows={3}
                  value={responseNote}
                  onChange={(e) => setResponseNote(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg bg-[#0D1628] border border-slate-800 text-slate-100"
                />
              </div>
            </div>

            {feedback && (
              <div className="p-2.5 rounded-lg bg-[#0D172B] border border-sky-500/35 text-xs text-sky-300">
                {feedback}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                disabled={submitting}
                onClick={() => submitWorkflowAction('Acknowledged')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#0D1628] border border-slate-700 hover:border-slate-500 text-slate-200 transition-colors"
              >
                <CheckCircle className="w-3.5 h-3.5 text-sky-400" />
                <span>Acknowledge</span>
              </button>
              <button
                disabled={submitting}
                onClick={() => submitWorkflowAction('Hold Placed')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Confirm Hold</span>
              </button>
              <button
                disabled={submitting}
                onClick={() => submitWorkflowAction('Verification Requested')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#0D1628] border border-slate-700 hover:border-slate-500 text-amber-300 transition-colors"
              >
                <span>Request Info</span>
              </button>
              <button
                disabled={submitting}
                onClick={() => submitWorkflowAction('Audit Logged')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-colors"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                <span>Log Audit</span>
              </button>
            </div>

            <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-800/80">
              Last updated by {activeAlert.updatedBy} · SLA Window: {activeAlert.slaMinutesRemaining} min
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
