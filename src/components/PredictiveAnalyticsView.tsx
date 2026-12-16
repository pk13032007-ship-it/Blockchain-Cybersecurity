import { useEffect, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Cpu, Info, Layers, ShieldAlert, Sparkles } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { DistrictAggregate, ForecastPoint, ModelMetricSnapshot, RiskLevel } from '../types/cybershield';
import { DemoDataBanner, RiskIndicator } from './RiskIndicator';

interface PredictivePayload {
  disclaimer: string;
  dataFreshnessMinutes: number;
  lastTrained: string;
  forecast: ForecastPoint[];
  clusters: DistrictAggregate[];
  models: ModelMetricSnapshot[];
  featureImportance: { feature: string; weight: number; description: string }[];
}

export function PredictiveAnalyticsView() {
  const [horizon, setHorizon] = useState<'12D' | '24D'>('24D');
  const [riskFilter, setRiskFilter] = useState<'ALL' | RiskLevel>('ALL');
  const [data, setData] = useState<PredictivePayload | null>(null);
  const [selectedCluster, setSelectedCluster] = useState<DistrictAggregate | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<PredictivePayload>(`/api/analytics/predictive?horizon=${horizon}`)
      .then((res) => {
        if (!active) return;
        setData(res);
        setSelectedCluster((prev) => prev || res.clusters[0] || null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [horizon]);

  const filteredClusters = (data?.clusters || []).filter(
    (c) => riskFilter === 'ALL' || c.riskLevel === riskFilter
  );

  // Build confidence band helper for Recharts ComposedChart
  const chartData = (data?.forecast || []).map((pt) => ({
    ...pt,
    bandRange:
      pt.lowerBound !== undefined && pt.upperBound !== undefined
        ? [pt.lowerBound, pt.upperBound]
        : undefined,
  }));

  return (
    <div className="space-y-6">
      <DemoDataBanner scopeLabel="ML Demonstration Pipeline" />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-100 tracking-tight">
            AI Predictive Analytics & Regional Risk Engine
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Time-series forecasting, spatial-temporal clustering, and anomaly scoring to prioritize human verification.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-xs text-slate-400 font-mono-tabular">
            Data freshness: {data ? `${data.dataFreshnessMinutes}m ago` : '—'} · Last trained: {data?.lastTrained || '—'}
          </div>
          <div className="flex items-center p-1 rounded-lg bg-[#0D1628] border border-slate-800">
            <button
              onClick={() => setHorizon('12D')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                horizon === '12D' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              12-Day Horizon
            </button>
            <button
              onClick={() => setHorizon('24D')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                horizon === '24D' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              24-Day Horizon
            </button>
          </div>
        </div>
      </div>

      {/* Mandatory Predictive Caution Notice */}
      <div className="p-4 rounded-xl bg-[#0D172B] border border-amber-500/30 flex items-start gap-3">
        <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-300 leading-relaxed">
          <span className="font-semibold text-amber-300">Analytical Decision-Support Scope: </span>
          {data?.disclaimer ||
            'Predictions estimate aggregate regional fraud probability bands to guide investigator triage. They never guarantee future criminal activity and never identify specific ATMs, accounts, or individuals.'}
        </div>
      </div>

      {/* Time-Series Forecasting & Explainable Feature Importance */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 p-5 rounded-xl bg-[#0B1221] border border-slate-800/80">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Complaint Volume Time-Series Forecast (95% Confidence Band)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Historical observed intake vs. SARIMA/Prophet regional aggregate projection (Demo Simulation)
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-400 font-mono-tabular">
              <span>MAE: 38.4</span>
              <span>Horizon: {horizon}</span>
            </div>
          </div>

          <div className="h-72">
            {loading && !data ? (
              <div className="h-full rounded-lg bg-slate-900/50 animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="actualArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#94A3B8" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#94A3B8" stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                  <XAxis dataKey="date" stroke="#64748B" fontSize={11} />
                  <YAxis stroke="#64748B" fontSize={11} />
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
                    dataKey="actual"
                    name="Observed Demo Complaints"
                    stroke="#E2E8F0"
                    strokeWidth={2}
                    fill="url(#actualArea)"
                  />
                  <Area
                    type="monotone"
                    dataKey="upperBound"
                    name="Upper 95% CI"
                    stroke="transparent"
                    fill="#14B8A6"
                    fillOpacity={0.18}
                  />
                  <Area
                    type="monotone"
                    dataKey="lowerBound"
                    name="Lower 95% CI"
                    stroke="transparent"
                    fill="#0B1221"
                    fillOpacity={0.95}
                  />
                  <Line
                    type="monotone"
                    dataKey="forecast"
                    name="Projected Median"
                    stroke="#3B82F6"
                    strokeWidth={2.5}
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Explainable Risk Factors */}
        <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80">
          <div className="flex items-center gap-2 mb-3">
            <Layers className="w-4 h-4 text-cyan-400" />
            <h2 className="text-base font-semibold text-slate-100">Model Feature Attribution</h2>
          </div>
          <p className="text-xs text-slate-400 mb-4">
            Global SHAP-style feature weights explaining elevated aggregate risk classification.
          </p>
          <div className="h-44 mb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data?.featureImportance || []}
                layout="vertical"
                margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
              >
                <XAxis type="number" hide />
                <YAxis
                  type="category"
                  dataKey="feature"
                  width={150}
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
                  }}
                />
                <Bar dataKey="weight" name="Weight (%)" fill="#3B82F6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 border-t border-slate-800 pt-3">
            <div className="text-xs font-medium text-slate-300">Three-Tier Risk Thresholds</div>
            <div className="text-xs text-slate-400 space-y-1">
              <div><span className="text-emerald-400 font-medium">LOW RISK (0–49):</span> Normal observed activity</div>
              <div><span className="text-amber-400 font-medium">MEDIUM RISK (50–74):</span> Increasing complaint velocity</div>
              <div><span className="text-red-400 font-medium">HIGH RISK (75–100):</span> Anomaly requiring human review</div>
            </div>
          </div>
        </div>
      </div>

      {/* ML Architecture Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(data?.models || []).map((m) => (
          <div key={m.modelName} className="p-4 rounded-xl bg-[#0B1221] border border-slate-800/80">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-100">{m.modelName}</h3>
              <Cpu className="w-4 h-4 text-sky-400 shrink-0" />
            </div>
            <p className="text-xs text-cyan-400/90 mt-1">{m.architecture}</p>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">{m.purpose}</p>
            <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-800/80 text-xs font-mono-tabular">
              <div>
                <div className="text-slate-500">F1 Score</div>
                <div className="text-slate-100 font-semibold">{(m.f1Score * 100).toFixed(1)}%</div>
              </div>
              <div>
                <div className="text-slate-500">AUC-ROC</div>
                <div className="text-slate-100 font-semibold">{m.aucRoc.toFixed(3)}</div>
              </div>
              <div>
                <div className="text-slate-500">Drift</div>
                <div className={m.driftStatus === 'Nominal' ? 'text-emerald-400' : 'text-amber-400'}>
                  {m.driftStatus}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Geographic Cluster Table + Selected Region Explainability */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 p-5 rounded-xl bg-[#0B1221] border border-slate-800/80">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Aggregated Regional Anomaly & Risk Scoring Queue
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Select a district cluster to inspect contributing anomaly indicators and verification steps
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0D1628] border border-slate-800">
              {(['ALL', 'HIGH RISK', 'MEDIUM RISK', 'LOW RISK'] as const).map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setRiskFilter(lvl)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    riskFilter === lvl ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {lvl === 'ALL' ? 'All Tiers' : lvl.replace(' RISK', '')}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-[#0B1221]">
                <tr className="border-b border-slate-800 text-[11px] text-slate-400 font-medium">
                  <th className="py-2.5 pr-3">District · State</th>
                  <th className="py-2.5 px-3 text-right">Risk Score</th>
                  <th className="py-2.5 px-3">Classification</th>
                  <th className="py-2.5 px-3 text-right">Velocity Δ</th>
                  <th className="py-2.5 px-3 text-right">Z-Score</th>
                  <th className="py-2.5 pl-3 text-right">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {filteredClusters.map((c) => {
                  const isSelected = selectedCluster?.id === c.id;
                  return (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedCluster(c)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-sky-500/10' : 'hover:bg-slate-800/30'
                      }`}
                    >
                      <td className="py-2.5 pr-3 font-medium text-slate-200">
                        {c.district} <span className="text-slate-500">· {c.state}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular font-semibold text-slate-100">
                        {c.riskScore}/100
                      </td>
                      <td className="py-2.5 px-3">
                        <RiskIndicator level={c.riskLevel} />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular text-cyan-400">
                        +{c.velocityChangePct}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-300">
                        {c.anomalyZScore.toFixed(2)}σ
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono-tabular text-slate-300">
                        {c.confidence}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected Cluster Detail */}
        <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80 flex flex-col justify-between">
          {selectedCluster ? (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-400">Selected Administrative Zone</span>
                  <RiskIndicator level={selectedCluster.riskLevel} />
                </div>
                <h3 className="text-lg font-semibold text-slate-100 mt-1">
                  {selectedCluster.district}, {selectedCluster.state}
                </h3>
                <div className="text-xs text-slate-400 font-mono-tabular mt-1">
                  Aggregate Score: {selectedCluster.riskScore}/100 · Model Confidence: {selectedCluster.confidence}%
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800/80">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200 mb-2">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Why Flagged (Explainable Factors)</span>
                </div>
                <ul className="space-y-2 text-xs text-slate-300">
                  {selectedCluster.riskFactors.map((f, idx) => (
                    <li key={idx} className="leading-relaxed">
                      • {f}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-3 border-t border-slate-800/80">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200 mb-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                  <span>Recommended Human Verification</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {selectedCluster.recommendedAction}
                </p>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-400">Select a regional cluster to view explainable risk factors.</div>
          )}

          <div className="mt-5 pt-3 border-t border-slate-800/80 text-[11px] text-slate-500">
            Safety Guarantee: Outputs reflect district-level statistical aggregates only; no ATM coordinates or personal accounts are modeled.
          </div>
        </div>
      </div>
    </div>
  );
}
