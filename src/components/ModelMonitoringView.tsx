import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, CheckCircle2, Clock, Cpu } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { DistrictAggregate, ModelMetricSnapshot } from '../types/cybershield';
import { DemoDataBanner, RiskIndicator } from './RiskIndicator';

export function ModelMonitoringView() {
  const [models, setModels] = useState<ModelMetricSnapshot[]>([]);
  const [clusters, setClusters] = useState<DistrictAggregate[]>([]);
  const [freshness, setFreshness] = useState(8);

  useEffect(() => {
    apiFetch<{ models: ModelMetricSnapshot[]; clusters: DistrictAggregate[]; dataFreshnessMinutes: number }>(
      '/api/analytics/predictive?horizon=24D'
    ).then((res) => {
      setModels(res.models);
      setClusters(res.clusters.slice(0, 8));
      setFreshness(res.dataFreshnessMinutes);
    });
  }, []);

  const evalChart = models.map((m) => ({
    name: m.modelName.split(' ').slice(0, 2).join(' '),
    precision: Math.round(m.precision * 100),
    recall: Math.round(m.recall * 100),
    f1: Math.round(m.f1Score * 100),
  }));

  return (
    <div className="space-y-6">
      <DemoDataBanner scopeLabel="ML Governance & Evaluation Telemetry" />

      <div>
        <h1 className="text-2xl font-semibold text-slate-100 tracking-tight">
          Model Monitoring, Drift & Evaluation Metrics
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Continuous validation of synthetic demonstration models, data freshness pipelines, and prediction calibration history.
        </p>
      </div>

      {/* Freshness & Training Health Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#0B1221] border border-slate-800/80">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Data Freshness</span>
            <Clock className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-semibold text-slate-100 font-mono-tabular mt-2">{freshness} min</div>
          <div className="text-xs text-slate-500 mt-1">Last synthetic batch sync</div>
        </div>
        <div className="p-4 rounded-xl bg-[#0B1221] border border-slate-800/80">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Model Training Status</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-semibold text-emerald-400 mt-2">Healthy</div>
          <div className="text-xs text-slate-500 mt-1">3/3 pipelines calibrated</div>
        </div>
        <div className="p-4 rounded-xl bg-[#0B1221] border border-slate-800/80">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Mean Validation F1</span>
            <Cpu className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-semibold text-slate-100 font-mono-tabular mt-2">86.0%</div>
          <div className="text-xs text-slate-500 mt-1">Holdout synthetic validation</div>
        </div>
        <div className="p-4 rounded-xl bg-[#0B1221] border border-slate-800/80">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Feature Drift Index</span>
            <Activity className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-semibold text-slate-100 font-mono-tabular mt-2">0.041</div>
          <div className="text-xs text-slate-500 mt-1">Below 0.15 recalibration threshold</div>
        </div>
      </div>

      {/* Model Comparison Chart + Metrics Table */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80">
          <h2 className="text-base font-semibold text-slate-100 mb-1">
            Evaluation Benchmark (Precision / Recall / F1 %)
          </h2>
          <p className="text-xs text-slate-400 mb-4">Evaluated on 18-month synthetic demonstration splits</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={evalChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                <YAxis domain={[60, 100]} stroke="#64748B" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0D1629',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="precision" name="Precision %" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="recall" name="Recall %" fill="#14B8A6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="f1" name="F1 %" fill="#06B6D4" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Prediction History Log */}
        <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80">
          <h2 className="text-base font-semibold text-slate-100 mb-1">
            Recent Regional Prediction History (Aggregated)
          </h2>
          <p className="text-xs text-slate-400 mb-4">
            Latest district-level scoring runs logged with confidence intervals
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] text-slate-400 font-medium">
                  <th className="py-2 pr-2">District · State</th>
                  <th className="py-2 px-2 text-right">Score</th>
                  <th className="py-2 px-2">Tier</th>
                  <th className="py-2 pl-2 text-right">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {clusters.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 pr-2 text-slate-200">{c.district}, {c.state}</td>
                    <td className="py-2.5 px-2 text-right font-mono-tabular text-slate-100">{c.riskScore}/100</td>
                    <td className="py-2.5 px-2"><RiskIndicator level={c.riskLevel} /></td>
                    <td className="py-2.5 pl-2 text-right font-mono-tabular text-cyan-400">{c.confidence}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
