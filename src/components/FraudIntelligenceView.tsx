import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BrainCircuit, HelpCircle, Loader2, ShieldAlert } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { DistrictAggregate, FraudCategory } from '../types/cybershield';
import { DemoDataBanner, RiskIndicator } from './RiskIndicator';

const ALL_NINE_CATEGORIES: {
  name: FraudCategory;
  indicators: string[];
  typicalVector: string;
}[] = [
  {
    name: 'UPI Fraud',
    indicators: ['Collect-request spoofing', 'QR mandate tampering', 'Fake refund links'],
    typicalVector: 'Social engineering + rapid sub-minute UPI transfer chains',
  },
  {
    name: 'Phishing',
    indicators: ['Impersonated KYC SMS alerts', 'Lookalike utility/tax portals', 'Credential harvest links'],
    typicalVector: 'Bulk SMS / messaging lure directing to cloned banking login screens',
  },
  {
    name: 'Fake Investment Schemes',
    indicators: ['Guaranteed daily return groups', 'Cloned trading dashboards', 'Fake institutional IPO apps'],
    typicalVector: 'Messaging-group grooming followed by multi-tier mule bank deposits',
  },
  {
    name: 'Internet Banking Fraud',
    indicators: ['Off-hours session anomalies', 'Remote access trojan overlap', 'Compromised corporate tokens'],
    typicalVector: 'Credential theft or remote screen control triggering high-value IMPS/NEFT',
  },
  {
    name: 'Identity Theft',
    indicators: ['Unauthorized SIM swap attempts', 'Synthetic KYC document reuse', 'Dormant account takeover'],
    typicalVector: 'Compromised identity tokens leveraged for unauthorized credit or wallet onboarding',
  },
  {
    name: 'Social Engineering',
    indicators: ['Authority / courier impersonation', 'Urgency & fear coercion tactics', 'Spoofed caller headers'],
    typicalVector: 'Voice/video impersonation pressuring victims into authorized self-transfers',
  },
  {
    name: 'Digital Payment Fraud',
    indicators: ['Unauthorized wallet debits', 'Merchant aggregator velocity spikes', 'Card-not-present anomalies'],
    typicalVector: 'Exploitation of stolen card tokens or unverified payment links',
  },
  {
    name: 'Online Shopping Fraud',
    indicators: ['Non-delivery marketplace clones', 'Advance-fee classified scams', 'Counterfeit festive portals'],
    typicalVector: 'Deep-discount social ads collecting advance UPI payments without fulfillment',
  },
  {
    name: 'Loan and Financial Scams',
    indicators: ['Unlicensed instant loan APKs', 'Upfront processing fee demands', 'Contact-list coercion'],
    typicalVector: 'Malicious loan apps extracting fees and harvesting device telemetry',
  },
];

export function FraudIntelligenceView() {
  const [selectedCategory, setSelectedCategory] = useState<FraudCategory>('Fake Investment Schemes');
  const [regions, setRegions] = useState<DistrictAggregate[]>([]);
  const [selectedRegionId, setSelectedRegionId] = useState<string>('');
  const [aiBrief, setAiBrief] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    apiFetch<{ regions: DistrictAggregate[] }>('/api/gis/regions').then((res) => {
      const sorted = [...res.regions].sort((a, b) => b.riskScore - a.riskScore);
      setRegions(sorted);
      if (sorted.length > 0) setSelectedRegionId(sorted[0].id);
    });
  }, []);

  const categoryStats = useMemo(() => {
    return ALL_NINE_CATEGORIES.map((meta) => {
      let totalCount = 0;
      const topRegions: { district: string; state: string; count: number; sharePct: number }[] = [];
      for (const r of regions) {
        const match = r.topCategories.find((c) => c.category === meta.name);
        if (match) {
          totalCount += match.count;
          topRegions.push({
            district: r.district,
            state: r.state,
            count: match.count,
            sharePct: match.sharePct,
          });
        }
      }
      topRegions.sort((a, b) => b.count - a.count);
      return {
        ...meta,
        totalCount,
        topRegions: topRegions.slice(0, 5),
      };
    });
  }, [regions]);

  const activeCategoryObj =
    categoryStats.find((c) => c.name === selectedCategory) || categoryStats[0];

  const selectedRegion = regions.find((r) => r.id === selectedRegionId) || regions[0] || null;

  // Synthetic 6-month frequency comparison for the selected category
  const categoryTrendData = useMemo(() => {
    const base = Math.max(180, Math.round((activeCategoryObj?.totalCount || 1200) / 6));
    const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return months.map((m, idx) => ({
      month: m,
      currentYear: Math.round(base * (0.76 + idx * 0.08)),
      priorBaseline: Math.round(base * (0.64 + idx * 0.03)),
    }));
  }, [activeCategoryObj?.totalCount]);

  const generateAiBrief = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await apiFetch<{ summary: string }>('/api/ai/fraud-brief', {
        method: 'POST',
        body: JSON.stringify({
          category: selectedCategory,
          region: selectedRegion ? `${selectedRegion.district}, ${selectedRegion.state}` : 'National',
        }),
      });
      setAiBrief(res.summary);
    } catch (e) {
      setAiError(e instanceof Error ? e.message : 'Unable to generate AI brief.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <DemoDataBanner scopeLabel="9 Financial Fraud Typologies" />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-100 tracking-tight">
            Fraud Pattern Intelligence & Typology Matrix
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Category frequency trends, emerging behavioral indicators, and explainable regional risk drivers.
          </p>
        </div>

        <button
          onClick={generateAiBrief}
          disabled={aiLoading}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white transition-colors whitespace-nowrap shrink-0"
        >
          {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BrainCircuit className="w-3.5 h-3.5" />}
          <span>Generate Gemini Pattern Summary</span>
        </button>
      </div>

      {/* Gemini AI Summary Panel if triggered */}
      {(aiBrief || aiError) && (
        <div
          className={`p-4 rounded-xl border text-xs leading-relaxed ${
            aiError
              ? 'bg-red-950/30 border-red-500/40 text-red-200'
              : 'bg-[#0D172B] border-cyan-500/35 text-slate-200'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-semibold text-cyan-400">
              {aiError ? 'AI Service Notice' : `Gemini Intelligence Brief · ${selectedCategory}`}
            </span>
            <button
              onClick={() => {
                setAiBrief(null);
                setAiError(null);
              }}
              className="text-slate-400 hover:text-slate-200"
            >
              Dismiss
            </button>
          </div>
          <div className="whitespace-pre-wrap">{aiError || aiBrief}</div>
        </div>
      )}

      {/* 9-Category Selector Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {categoryStats.map((cat) => {
          const active = cat.name === selectedCategory;
          return (
            <button
              key={cat.name}
              onClick={() => setSelectedCategory(cat.name)}
              className={`text-left p-4 rounded-xl border transition-colors ${
                active
                  ? 'bg-[#101C36] border-sky-500/70'
                  : 'bg-[#0B1221] border-slate-800/80 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-100">{cat.name}</span>
                <span className="font-mono-tabular text-xs text-cyan-400">
                  {cat.totalCount.toLocaleString('en-IN')}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1.5 line-clamp-2">{cat.typicalVector}</p>
            </button>
          );
        })}
      </div>

      {/* Category Analytics & Regional Pattern Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              {selectedCategory} · Historical Pattern Comparison
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              2026 observed demo intake vs. prior baseline across monitored districts
            </p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={categoryTrendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                <XAxis dataKey="month" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0D1629',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="currentYear"
                  name="2026 Demo Frequency"
                  stroke="#38BDF8"
                  strokeWidth={2.5}
                />
                <Line
                  type="monotone"
                  dataKey="priorBaseline"
                  name="Historical Baseline"
                  stroke="#64748B"
                  strokeDasharray="4 4"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="pt-3 border-t border-slate-800/80">
            <div className="text-xs font-medium text-slate-200 mb-2">Emerging Behavioral Indicators</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {activeCategoryObj.indicators.map((ind) => (
                <div key={ind} className="p-2.5 rounded-lg bg-[#0D1628] border border-slate-800/70 text-xs text-slate-300">
                  {ind}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Regional Pattern Analysis & Why Region is Elevated Risk */}
        <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Top Districts Reporting {selectedCategory}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">Aggregated regional complaint counts (Demo Data)</p>
            <div className="h-44 mt-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activeCategoryObj.topRegions} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <XAxis type="number" stroke="#64748B" fontSize={11} />
                  <YAxis type="category" dataKey="district" width={135} stroke="#94A3B8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0D1629',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" name="Complaints" fill="#14B8A6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-100">
                <HelpCircle className="w-4 h-4 text-amber-400" />
                <span>Why is This Region Classified as Elevated Risk?</span>
              </div>
              <select
                value={selectedRegionId}
                onChange={(e) => setSelectedRegionId(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg bg-[#0D1628] border border-slate-800 text-slate-200"
              >
                {regions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.district} ({r.state}) — {r.riskScore}/100
                  </option>
                ))}
              </select>
            </div>

            {selectedRegion && (
              <div className="p-3.5 rounded-lg bg-[#0D1628] border border-slate-800/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-200">
                    {selectedRegion.district}, {selectedRegion.state}
                  </span>
                  <RiskIndicator level={selectedRegion.riskLevel} />
                </div>
                <ul className="space-y-1.5 text-xs text-slate-300">
                  {selectedRegion.riskFactors.map((rf, i) => (
                    <li key={i}>• {rf}</li>
                  ))}
                </ul>
                <div className="flex items-start gap-2 pt-2 border-t border-slate-800/70 text-xs text-amber-300">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{selectedRegion.recommendedAction}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
