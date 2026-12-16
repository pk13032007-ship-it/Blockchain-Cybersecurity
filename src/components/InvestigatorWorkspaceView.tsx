import { useEffect, useState } from 'react';
import {
  BrainCircuit,
  CheckCircle2,
  Clock,
  FileText,
  FolderLock,
  Loader2,
  Paperclip,
  Plus,
  Shield,
  UserCheck,
} from 'lucide-react';
import { apiFetch, formatInrCompact, formatTimestampShort } from '../lib/api';
import type { CaseStatus, InvestigationCase, UserProfile } from '../types/cybershield';
import { DemoDataBanner, RiskIndicator } from './RiskIndicator';

const STATUS_OPTIONS: CaseStatus[] = [
  'New',
  'Under Review',
  'Investigation Ongoing',
  'Bank Coordination',
  'Evidence Verified',
  'Resolved',
  'Closed',
];

export function InvestigatorWorkspaceView({
  currentUser,
  onSwitchUser,
  availableUsers,
}: {
  currentUser: UserProfile;
  onSwitchUser: (userId: string) => void;
  availableUsers: UserProfile[];
}) {
  const [cases, setCases] = useState<InvestigationCase[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | CaseStatus>('ALL');
  const [noteInput, setNoteInput] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadCases = async () => {
    const res = await apiFetch<{ cases: InvestigationCase[] }>('/api/cases');
    setCases(res.cases);
    if (res.cases.length > 0) {
      setSelectedId((prev) => (res.cases.some((c) => c.id === prev) ? prev : res.cases[0].id));
    }
  };

  useEffect(() => {
    loadCases();
  }, [currentUser.id]);

  const filteredCases = cases.filter((c) => statusFilter === 'ALL' || c.status === statusFilter);
  const activeCase = filteredCases.find((c) => c.id === selectedId) || filteredCases[0] || null;

  useEffect(() => {
    setAiSummary(null);
    setAiError(null);
    setActionMsg(null);
  }, [activeCase?.id]);

  const handleStatusChange = async (newStatus: CaseStatus) => {
    if (!activeCase) return;
    setUpdatingStatus(true);
    setActionMsg(null);
    try {
      const res = await apiFetch<{ case: InvestigationCase }>(`/api/cases/${activeCase.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      setCases((prev) => prev.map((c) => (c.id === res.case.id ? res.case : c)));
      setActionMsg(`Case status updated to "${newStatus}" and logged in audit trail.`);
    } catch (e) {
      setActionMsg(e instanceof Error ? e.message : 'Status update denied.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase || !noteInput.trim()) return;
    setSavingNote(true);
    setActionMsg(null);
    try {
      const res = await apiFetch<{ case: InvestigationCase }>(`/api/cases/${activeCase.id}/notes`, {
        method: 'POST',
        body: JSON.stringify({ content: noteInput.trim() }),
      });
      setCases((prev) => prev.map((c) => (c.id === res.case.id ? res.case : c)));
      setNoteInput('');
      setActionMsg('Investigator note recorded.');
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Unable to add note.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleAiCaseSummary = async () => {
    if (!activeCase) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await apiFetch<{ summary: string }>('/api/ai/case-summary', {
        method: 'POST',
        body: JSON.stringify({ caseId: activeCase.id }),
      });
      setAiSummary(res.summary);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI case summary unavailable.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <DemoDataBanner scopeLabel={`Investigator Session: ${currentUser.badgeId}`} />

      {/* Header + Investigator Login / Session Switcher */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-100 tracking-tight">
            Secure Investigator Workspace & Case Register
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Privacy-protected case management with masked complaint references, forensic hashes, and inter-agency coordination.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 p-2.5 rounded-xl bg-[#0B1221] border border-slate-800/80">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <UserCheck className="w-4 h-4 text-cyan-400" />
            <span>Active Officer:</span>
          </div>
          <select
            aria-label="Switch active investigator session"
            value={currentUser.id}
            onChange={(e) => onSwitchUser(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg bg-[#0D1628] border border-slate-700 text-slate-100"
          >
            {availableUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} · {u.role} ({u.assignedState})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#0B1221] border border-slate-800/80">
        <button
          onClick={() => setStatusFilter('ALL')}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
            statusFilter === 'ALL' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          All Cases ({cases.length})
        </button>
        {STATUS_OPTIONS.map((st) => {
          const count = cases.filter((c) => c.status === st).length;
          return (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                statusFilter === st ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {st} ({count})
            </button>
          );
        })}
      </div>

      {/* Main Split: Case List + Case Detail */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Case Register List */}
        <div className="space-y-2.5">
          {filteredCases.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#0B1221] border border-slate-800/80 text-xs text-slate-400">
              No cases match the selected status filter within your regional scope.
            </div>
          ) : (
            filteredCases.map((c) => {
              const selected = activeCase?.id === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors ${
                    selected
                      ? 'bg-[#101C36] border-sky-500/70'
                      : 'bg-[#0B1221] border-slate-800/80 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-xs font-semibold text-sky-400">
                      {c.complaintRef}
                    </span>
                    <RiskIndicator level={c.riskLevel} />
                  </div>
                  <div className="text-sm font-medium text-slate-100 mt-1.5">{c.fraudCategory}</div>
                  <div className="text-xs text-slate-400 mt-1">
                    {c.district}, {c.state} · Priority: <span className="text-slate-200">{c.priority}</span>
                  </div>
                  <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-slate-800/70 text-xs">
                    <span className="text-cyan-400 font-medium">{c.status}</span>
                    <span className="font-mono-tabular text-slate-300">
                      {formatInrCompact(c.reportedAmountInr)}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Active Case Detail Workspace */}
        {activeCase && (
          <div className="xl:col-span-2 p-5 rounded-xl bg-[#0B1221] border border-slate-800/80 space-y-6">
            {/* Case Header */}
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-4 border-b border-slate-800/80">
              <div>
                <div className="flex items-center gap-3 text-xs text-slate-400">
                  <span className="font-mono-tabular text-sky-400 font-semibold">{activeCase.complaintRef}</span>
                  <span aria-hidden="true">·</span>
                  <span>Priority: {activeCase.priority}</span>
                  <span aria-hidden="true">·</span>
                  <span>Unit: {activeCase.assignedUnit}</span>
                </div>
                <h2 className="text-xl font-semibold text-slate-100 mt-1.5">
                  {activeCase.fraudCategory} — {activeCase.district}, {activeCase.state}
                </h2>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 mt-2">
                  <span>Assigned: <strong className="text-slate-200">{activeCase.assignedOfficer}</strong></span>
                  <span>Inter-Agency: <strong className="text-cyan-400">{activeCase.interAgencyStatus}</strong></span>
                  <span>Reported: <strong className="font-mono-tabular text-slate-200">{formatInrCompact(activeCase.reportedAmountInr)}</strong></span>
                  <span>Frozen: <strong className="font-mono-tabular text-emerald-400">{formatInrCompact(activeCase.frozenAmountInr)}</strong></span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  aria-label="Update investigation status"
                  value={activeCase.status}
                  disabled={updatingStatus}
                  onChange={(e) => handleStatusChange(e.target.value as CaseStatus)}
                  className="px-3 py-2 text-xs font-medium rounded-lg bg-[#0D1628] border border-slate-700 text-slate-100"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      Status: {st}
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleAiCaseSummary}
                  disabled={aiLoading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white transition-colors whitespace-nowrap"
                >
                  {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BrainCircuit className="w-3.5 h-3.5" />}
                  <span>AI Case Brief</span>
                </button>
              </div>
            </div>

            {actionMsg && (
              <div className="px-3.5 py-2 rounded-lg bg-[#0D172B] border border-sky-500/30 text-xs text-sky-300">
                {actionMsg}
              </div>
            )}

            {/* Gemini AI Case Brief Output */}
            {(aiSummary || aiError) && (
              <div
                className={`p-4 rounded-xl border text-xs leading-relaxed ${
                  aiError
                    ? 'bg-red-950/30 border-red-500/40 text-red-200'
                    : 'bg-[#0D172B] border-cyan-500/35 text-slate-200'
                }`}
              >
                <div className="font-semibold text-cyan-400 mb-1.5">
                  {aiError ? 'AI Brief Notice' : 'Gemini Secure Investigator Case Summary (Demo Facts Only)'}
                </div>
                <div className="whitespace-pre-wrap">{aiError || aiSummary}</div>
              </div>
            )}

            {/* Authorized Case Facts */}
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200 mb-2">
                <FolderLock className="w-4 h-4 text-sky-400" />
                <span>Redacted Authorized Case Summary</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed bg-[#0D1628] p-3.5 rounded-lg border border-slate-800/70">
                {activeCase.summaryFacts}
              </p>
            </div>

            {/* Evidence & Attachments */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                  <Shield className="w-4 h-4 text-emerald-400" />
                  <span>Evidence Documentation ({activeCase.evidenceItems.length})</span>
                </div>
                {activeCase.evidenceItems.map((ev) => (
                  <div key={ev.id} className="p-3 rounded-lg bg-[#0D1628] border border-slate-800/70 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-200">{ev.label}</span>
                      <span className={ev.verified ? 'text-emerald-400' : 'text-amber-400'}>
                        {ev.verified ? 'Verified' : 'Pending'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono-tabular mt-1">
                      {ev.type} · {ev.hashDigest}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                  <Paperclip className="w-4 h-4 text-cyan-400" />
                  <span>Document Attachments ({activeCase.attachments.length})</span>
                </div>
                {activeCase.attachments.length === 0 ? (
                  <div className="p-3 rounded-lg bg-[#0D1628] border border-slate-800/70 text-xs text-slate-500">
                    No redacted attachments uploaded to this demo file yet.
                  </div>
                ) : (
                  activeCase.attachments.map((att) => (
                    <div key={att.id} className="p-3 rounded-lg bg-[#0D1628] border border-slate-800/70 text-xs flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="text-slate-200 truncate">{att.filename}</span>
                      </div>
                      <span className="font-mono-tabular text-[11px] text-slate-400 shrink-0">
                        {att.sizeKb} KB · {att.classification}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Timeline & Internal Notes */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-3 border-t border-slate-800/80">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-200 mb-3">
                  <Clock className="w-4 h-4 text-sky-400" />
                  <span>Case Timeline</span>
                </div>
                <div className="space-y-3">
                  {activeCase.timeline.map((tl) => (
                    <div key={tl.id} className="pb-3 border-b border-slate-800/60 last:border-0 text-xs">
                      <div className="flex items-center justify-between text-slate-400 font-mono-tabular text-[11px]">
                        <span>{tl.timestamp}</span>
                        <span>{tl.actor}</span>
                      </div>
                      <div className="font-medium text-slate-200 mt-0.5">{tl.title}</div>
                      <div className="text-slate-400 mt-0.5">{tl.detail}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-200 mb-3">
                  <CheckCircle2 className="w-4 h-4 text-cyan-400" />
                  <span>Internal Investigator Notes</span>
                </div>
                <form onSubmit={handleAddNote} className="flex gap-2 mb-3">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Add verified note (no PII)..."
                    className="flex-1 px-3 py-2 text-xs rounded-lg bg-[#0D1628] border border-slate-800 text-slate-100 focus:outline-none focus:border-sky-500"
                  />
                  <button
                    type="submit"
                    disabled={savingNote || !noteInput.trim()}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Log</span>
                  </button>
                </form>

                <div className="space-y-2.5 max-h-48 overflow-y-auto">
                  {activeCase.notes.length === 0 ? (
                    <div className="text-xs text-slate-500">No internal notes logged yet.</div>
                  ) : (
                    activeCase.notes.map((nt) => (
                      <div key={nt.id} className="p-3 rounded-lg bg-[#0D1628] border border-slate-800/70 text-xs">
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span className="font-medium text-slate-300">{nt.author} · {nt.role}</span>
                          <span className="font-mono-tabular">{formatTimestampShort(nt.timestamp)}</span>
                        </div>
                        <p className="text-slate-200 mt-1">{nt.content}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
