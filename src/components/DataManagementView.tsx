import { useEffect, useState } from 'react';
import { CheckCircle2, Database, FileUp, ShieldAlert } from 'lucide-react';
import { apiFetch, formatInrCompact } from '../lib/api';
import type { ComplaintRecord, DataSourceTier } from '../types/cybershield';
import { DemoDataBanner } from './RiskIndicator';

interface ImportSummary {
  totalSubmitted: number;
  accepted: number;
  duplicates: number;
  missingFields: number;
  issues: string[];
}

const SAMPLE_CSV = `complaintId,complaintDate,state,district,fraudCategory,reportedAmountInr,frozenAmountInr,fiCategory,investigationStatus
DEMO-IMP-2026-901,2026-12-15,Maharashtra,Pune,UPI Fraud,125000,48000,Payment Aggregator / UPI,New
DEMO-IMP-2026-902,2026-12-15,Delhi NCR,New Delhi,Fake Investment Schemes,640000,210000,Private Sector Bank,Under Review
DEMO-CYB-2026-DL-1040,2026-12-15,Delhi NCR,New Delhi,Phishing,95000,0,Public Sector Bank,New
DEMO-IMP-BAD-ROW,2026-12-15,,Bengaluru Urban,UPI Fraud,,0,Payment Aggregator / UPI,New`;

export function DataManagementView() {
  const [records, setRecords] = useState<ComplaintRecord[]>([]);
  const [sourceTab, setSourceTab] = useState<DataSourceTier>('Synthetic Demonstration Data');
  const [search, setSearch] = useState('');
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    apiFetch<{ records: ComplaintRecord[] }>('/api/data/records').then((res) => {
      setRecords(res.records);
    });
  }, []);

  const parseAndImportCsv = async (csvText: string) => {
    setUploading(true);
    setImportError(null);
    setImportSummary(null);
    try {
      const lines = csvText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        throw new Error('CSV must contain a header row and at least one data row.');
      }
      const headers = lines[0].split(',').map((h) => h.trim());
      const rows = lines.slice(1).map((line) => {
        const cols = line.split(',').map((c) => c.trim());
        const obj: Record<string, string | number> = {};
        headers.forEach((h, idx) => {
          const val = cols[idx] ?? '';
          if (h === 'reportedAmountInr' || h === 'frozenAmountInr') {
            obj[h] = val === '' ? '' : Number(val);
          } else {
            obj[h] = val;
          }
        });
        return obj;
      });

      const res = await apiFetch<{ summary: ImportSummary; records: ComplaintRecord[] }>(
        '/api/data/import',
        {
          method: 'POST',
          body: JSON.stringify({ rows }),
        }
      );
      setImportSummary(res.summary);
      setRecords(res.records);
      setSourceTab('Synthetic Demonstration Data');
    } catch (e) {
      setImportError(e instanceof Error ? e.message : 'CSV validation failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        parseAndImportCsv(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const filteredRecords = records.filter((r) => {
    if (r.dataSource !== sourceTab) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      r.complaintId.toLowerCase().includes(q) ||
      r.state.toLowerCase().includes(q) ||
      r.district.toLowerCase().includes(q) ||
      r.fraudCategory.toLowerCase().includes(q)
    );
  });

  const tierCounts = {
    'Synthetic Demonstration Data': records.filter((r) => r.dataSource === 'Synthetic Demonstration Data').length,
    'Verified Historical Data': records.filter((r) => r.dataSource === 'Verified Historical Data').length,
    'Live Integrated Data': records.filter((r) => r.dataSource === 'Live Integrated Data').length,
  };

  return (
    <div className="space-y-6">
      <DemoDataBanner scopeLabel="Strict Data Provenance Separation Active" />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-100 tracking-tight">
            Data Management, Validation & Ingestion
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Structured cybercrime complaint ingestion with automated missing-value checks, duplicate detection, and source isolation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => parseAndImportCsv(SAMPLE_CSV)}
            disabled={uploading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#0D1628] border border-slate-700 hover:border-slate-500 text-slate-200 transition-colors"
          >
            <Database className="w-3.5 h-3.5 text-cyan-400" />
            <span>Test Sample CSV Validation</span>
          </button>
          <label className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 text-white cursor-pointer transition-colors">
            <FileUp className="w-3.5 h-3.5" />
            <span>Upload CSV Dataset</span>
            <input type="file" accept=".csv" onChange={handleFileChange} className="hidden" />
          </label>
        </div>
      </div>

      {/* Data Provenance Tabs (Never mixed) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {(['Synthetic Demonstration Data', 'Verified Historical Data', 'Live Integrated Data'] as DataSourceTier[]).map(
          (tier) => {
            const active = sourceTab === tier;
            return (
              <button
                key={tier}
                onClick={() => setSourceTab(tier)}
                className={`text-left p-4 rounded-xl border transition-colors ${
                  active ? 'bg-[#101C36] border-sky-500/70' : 'bg-[#0B1221] border-slate-800/80 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-100">{tier}</span>
                  <span className="font-mono-tabular text-xs text-cyan-400">{tierCounts[tier]} rows</span>
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  {tier === 'Synthetic Demonstration Data'
                    ? 'Fictional demo records for modeling and workflow demonstration.'
                    : tier === 'Verified Historical Data'
                    ? 'Sanitized historical benchmark partition (synthetic demo subset).'
                    : 'Requires verified I4C / FI gateway credentials (not connected in Demo Mode).'}
                </div>
              </button>
            );
          }
        )}
      </div>

      {/* Validation & Cleaning Status */}
      {(importSummary || importError) && (
        <div
          className={`p-4 rounded-xl border text-xs space-y-2 ${
            importError
              ? 'bg-red-950/30 border-red-500/40 text-red-200'
              : 'bg-[#0D172B] border-sky-500/35 text-slate-200'
          }`}
        >
          {importError ? (
            <div>{importError}</div>
          ) : (
            importSummary && (
              <>
                <div className="flex flex-wrap items-center gap-4 font-medium">
                  <span className="inline-flex items-center gap-1.5 text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    CSV Validation Complete
                  </span>
                  <span className="font-mono-tabular">Submitted: {importSummary.totalSubmitted}</span>
                  <span className="font-mono-tabular text-emerald-400">Accepted: {importSummary.accepted}</span>
                  <span className="font-mono-tabular text-amber-400">Duplicates Skipped: {importSummary.duplicates}</span>
                  <span className="font-mono-tabular text-red-400">Missing Values Rejected: {importSummary.missingFields}</span>
                </div>
                {importSummary.issues.length > 0 && (
                  <ul className="space-y-1 text-slate-300 pt-1 border-t border-slate-800/80">
                    {importSummary.issues.map((iss, idx) => (
                      <li key={idx}>• {iss}</li>
                    ))}
                  </ul>
                )}
              </>
            )
          )}
        </div>
      )}

      {/* Structured 11-Field Dataset Table */}
      <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-100">{sourceTab} Partition</h2>
            <p className="text-xs text-slate-400">
              All 11 structured intelligence schema fields with automated PII minimization.
            </p>
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, state, district, or category..."
            className="px-3 py-2 text-xs rounded-lg bg-[#0D1628] border border-slate-800 text-slate-200 w-full sm:w-72"
          />
        </div>

        {sourceTab === 'Live Integrated Data' ? (
          <div className="p-8 rounded-lg bg-[#0D1628] border border-slate-800/80 text-center space-y-2">
            <ShieldAlert className="w-6 h-6 text-amber-400 mx-auto" />
            <div className="text-sm font-semibold text-slate-100">
              Live Institutional Feed Not Connected (Demo Mode)
            </div>
            <p className="text-xs text-slate-400 max-w-xl mx-auto">
              CyberShield AI keeps Live Integrated Data strictly separated from Synthetic Demonstration Data. Connect an authorized mTLS institutional ingestion connector in System Configuration to populate this partition.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-[#0B1221]">
                <tr className="border-b border-slate-800 text-[11px] text-slate-400 font-medium">
                  <th className="py-2.5 pr-3">Complaint ID</th>
                  <th className="py-2.5 px-2">Date</th>
                  <th className="py-2.5 px-2">State</th>
                  <th className="py-2.5 px-2">District</th>
                  <th className="py-2.5 px-2">Fraud Category</th>
                  <th className="py-2.5 px-2 text-right">Reported</th>
                  <th className="py-2.5 px-2">Report Status</th>
                  <th className="py-2.5 px-2">FI Category</th>
                  <th className="py-2.5 px-2">Investigation</th>
                  <th className="py-2.5 px-2">Data Source</th>
                  <th className="py-2.5 pl-2">Verification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {filteredRecords.map((r) => (
                  <tr key={r.complaintId} className="hover:bg-slate-800/30">
                    <td className="py-2.5 pr-3 font-mono-tabular text-sky-400 whitespace-nowrap">{r.complaintId}</td>
                    <td className="py-2.5 px-2 font-mono-tabular text-slate-400 whitespace-nowrap">{r.complaintDate}</td>
                    <td className="py-2.5 px-2 text-slate-200 whitespace-nowrap">{r.state}</td>
                    <td className="py-2.5 px-2 text-slate-300 whitespace-nowrap">{r.district}</td>
                    <td className="py-2.5 px-2 text-slate-200 whitespace-nowrap">{r.fraudCategory}</td>
                    <td className="py-2.5 px-2 text-right font-mono-tabular text-slate-100 whitespace-nowrap">
                      {formatInrCompact(r.reportedAmountInr)}
                    </td>
                    <td className="py-2.5 px-2 text-slate-300 whitespace-nowrap">{r.reportStatus}</td>
                    <td className="py-2.5 px-2 text-slate-400 whitespace-nowrap">{r.fiCategory}</td>
                    <td className="py-2.5 px-2 text-cyan-400 whitespace-nowrap">{r.investigationStatus}</td>
                    <td className="py-2.5 px-2 text-slate-400 whitespace-nowrap">{r.dataSource}</td>
                    <td className="py-2.5 pl-2 text-slate-300 whitespace-nowrap">{r.verificationStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
