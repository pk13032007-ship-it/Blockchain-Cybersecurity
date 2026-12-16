import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Layers, MapPin, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { apiFetch, formatTimestampShort } from '../lib/api';
import type { DistrictAggregate, FraudCategory, RiskLevel } from '../types/cybershield';
import { DemoDataBanner, RiskIndicator } from './RiskIndicator';

const CATEGORIES: ('ALL' | FraudCategory)[] = [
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

const TIME_PERIODS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

// Simplified administrative India outline polygon for guaranteed dark-canvas visual clarity even if external basemap tiles are throttled
const INDIA_OUTLINE_COORDS: [number, number][] = [
  [35.5, 74.5], [34.2, 77.8], [32.3, 78.6], [30.4, 80.2], [28.7, 81.1],
  [27.5, 88.2], [28.2, 95.8], [26.8, 97.1], [23.8, 93.4], [21.9, 92.5],
  [21.6, 88.8], [19.8, 86.2], [16.5, 82.2], [13.1, 80.3], [9.2, 79.3],
  [8.1, 77.5], [10.8, 75.9], [15.2, 73.9], [19.1, 72.8], [21.6, 72.6],
  [20.8, 70.4], [23.2, 68.6], [24.6, 70.8], [28.0, 72.9], [31.6, 74.5],
  [33.8, 74.1], [35.5, 74.5],
];

function getRiskColor(level: RiskLevel): string {
  if (level === 'HIGH RISK') return '#EF4444';
  if (level === 'MEDIUM RISK') return '#F59E0B';
  return '#22C55E';
}

export function GisHeatmapView() {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [regions, setRegions] = useState<DistrictAggregate[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [stateFilter, setStateFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | FraudCategory>('ALL');
  const [riskFilter, setRiskFilter] = useState<'ALL' | RiskLevel>('ALL');
  const [timeIndex, setTimeIndex] = useState<number>(5); // Default 'Dec'
  const [showRiskZones, setShowRiskZones] = useState(true);
  const [showClusterHalos, setShowClusterHalos] = useState(true);
  const [showEmergingCorridors, setShowEmergingCorridors] = useState(true);

  useEffect(() => {
    apiFetch<{ regions: DistrictAggregate[] }>('/api/gis/regions').then((res) => {
      setRegions(res.regions);
      if (res.regions.length > 0) {
        setSelectedId(res.regions[0].id);
      }
    });
  }, []);

  const availableStates = useMemo(
    () => Array.from(new Set(regions.map((r) => r.state))).sort(),
    [regions]
  );

  // Compute time-sliced risk & volume for selected month
  const filteredRegions = useMemo(() => {
    const periodLabel = TIME_PERIODS[timeIndex];
    return regions
      .map((r) => {
        const trendPt = r.historicalTrend.find((t) => t.period === periodLabel) || r.historicalTrend[r.historicalTrend.length - 1];
        const score = trendPt ? trendPt.riskScore : r.riskScore;
        const level: RiskLevel = score >= 75 ? 'HIGH RISK' : score >= 50 ? 'MEDIUM RISK' : 'LOW RISK';
        return {
          ...r,
          activeRiskScore: score,
          activeRiskLevel: level,
          activePeriodVolume: trendPt ? trendPt.complaints : Math.round(r.complaintVolume / 6),
        };
      })
      .filter((r) => {
        if (stateFilter !== 'ALL' && r.state !== stateFilter) return false;
        if (riskFilter !== 'ALL' && r.activeRiskLevel !== riskFilter) return false;
        if (categoryFilter !== 'ALL') {
          const hasCat = r.topCategories.some((c) => c.category === categoryFilter && c.sharePct >= 8);
          if (!hasCat) return false;
        }
        return true;
      });
  }, [regions, stateFilter, riskFilter, categoryFilter, timeIndex]);

  const selectedRegion = useMemo(() => {
    return filteredRegions.find((r) => r.id === selectedId) || filteredRegions[0] || null;
  }, [filteredRegions, selectedId]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [22.4, 79.2],
      zoom: 5,
      minZoom: 4,
      maxZoom: 10,
      zoomControl: true,
    });

    // Dark CartoDB basemap + fallback administrative boundary polygon
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO · Demo Aggregation Layer',
      subdomains: 'abcd',
      maxZoom: 18,
    }).addTo(map);

    L.polygon(INDIA_OUTLINE_COORDS, {
      color: '#1E3A8A',
      weight: 1.5,
      fillColor: '#0F172A',
      fillOpacity: 0.28,
      interactive: false,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Re-render GIS aggregate layers when filters or selection change
  useEffect(() => {
    const group = layerGroupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;

    group.clearLayers();

    if (showEmergingCorridors) {
      const highZones = filteredRegions.filter((r) => r.activeRiskLevel === 'HIGH RISK');
      if (highZones.length >= 2) {
        const ncr = highZones.filter((h) => ['New Delhi', 'Gurugram', 'Gautam Buddha Nagar', 'Bharatpur'].includes(h.district));
        if (ncr.length >= 2) {
          L.polyline(
            ncr.map((n) => [n.lat, n.lng] as [number, number]),
            { color: '#F59E0B', weight: 1.5, dashArray: '5, 6', opacity: 0.65 }
          ).addTo(group);
        }
      }
    }

    for (const region of filteredRegions) {
      const color = getRiskColor(region.activeRiskLevel);
      const isSelected = selectedRegion?.id === region.id;

      if (showClusterHalos) {
        L.circle([region.lat, region.lng], {
          radius: 42000 + region.complaintVolume * 28,
          color: 'transparent',
          fillColor: color,
          fillOpacity: 0.16,
          interactive: false,
        }).addTo(group);
      }

      if (showRiskZones) {
        const marker = L.circleMarker([region.lat, region.lng], {
          radius: isSelected ? 12 : 8 + (region.activeRiskScore / 100) * 5,
          color: isSelected ? '#38BDF8' : color,
          weight: isSelected ? 3 : 1.5,
          fillColor: color,
          fillOpacity: 0.78,
        });

        marker.bindTooltip(
          `<div style="font-size:12px;"><strong>${region.district}</strong> (${region.state})<br/>Risk Index: ${region.activeRiskScore}/100 · ${region.activeRiskLevel}<br/>Aggregated District Zone Only</div>`,
          { direction: 'top' }
        );

        marker.on('click', () => {
          setSelectedId(region.id);
        });

        marker.addTo(group);
      }
    }
  }, [filteredRegions, selectedRegion?.id, showRiskZones, showClusterHalos, showEmergingCorridors]);

  const handleStateZoom = (st: string) => {
    setStateFilter(st);
    const map = mapRef.current;
    if (!map) return;
    if (st === 'ALL') {
      map.setView([22.4, 79.2], 5);
      return;
    }
    const match = regions.find((r) => r.state === st);
    if (match) {
      map.setView([match.lat, match.lng], 7);
      setSelectedId(match.id);
    }
  };

  return (
    <div className="space-y-5">
      <DemoDataBanner scopeLabel="Aggregated District Boundaries Only · Zero ATM Coordinates" />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-100 tracking-tight">
            India Aggregate GIS Risk Heatmap
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Interactive state and district administrative risk visualization. Exact ATM or operational withdrawal points are intentionally excluded.
          </p>
        </div>

        {/* Layer Visibility & Quick Legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Low Risk
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Medium Risk
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500" /> High Risk
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="p-4 rounded-xl bg-[#0B1221] border border-slate-800/80 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3 items-end">
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">State / UT Filter</label>
          <select
            value={stateFilter}
            onChange={(e) => handleStateZoom(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg bg-[#0D1628] border border-slate-800 text-slate-200"
          >
            <option value="ALL">All States & UTs</option>
            {availableStates.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Fraud Category</label>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | FraudCategory)}
            className="w-full px-3 py-2 text-xs rounded-lg bg-[#0D1628] border border-slate-800 text-slate-200"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? 'All Categories' : c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Risk Classification</label>
          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value as 'ALL' | RiskLevel)}
            className="w-full px-3 py-2 text-xs rounded-lg bg-[#0D1628] border border-slate-800 text-slate-200"
          >
            <option value="ALL">All Risk Levels</option>
            <option value="HIGH RISK">High Risk</option>
            <option value="MEDIUM RISK">Medium Risk</option>
            <option value="LOW RISK">Low Risk</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">
            Time-Based Risk Window: <span className="text-cyan-400 font-mono-tabular">{TIME_PERIODS[timeIndex]} 2026</span>
          </label>
          <input
            type="range"
            min={0}
            max={TIME_PERIODS.length - 1}
            value={timeIndex}
            onChange={(e) => setTimeIndex(Number(e.target.value))}
            className="w-full accent-sky-500 cursor-pointer"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={showRiskZones}
              onChange={(e) => setShowRiskZones(e.target.checked)}
              className="accent-sky-500"
            />
            <span>Risk Zones</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={showClusterHalos}
              onChange={(e) => setShowClusterHalos(e.target.checked)}
              className="accent-sky-500"
            />
            <span>Clusters</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={showEmergingCorridors}
              onChange={(e) => setShowEmergingCorridors(e.target.checked)}
              className="accent-sky-500"
            />
            <span>Corridors</span>
          </label>
        </div>
      </div>

      {/* Map + Side Information Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 rounded-xl overflow-hidden border border-slate-800/80 bg-[#070D1B] relative">
          <div className="flex items-center justify-between px-4 py-2.5 bg-[#0B1221] border-b border-slate-800/80 text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              <span>Showing {filteredRegions.length} aggregated district zones · Period: {TIME_PERIODS[timeIndex]} 2026</span>
            </div>
            <button
              onClick={() => handleStateZoom('ALL')}
              className="text-sky-400 hover:text-sky-300 transition-colors"
            >
              Reset India View
            </button>
          </div>
          <div ref={mapContainerRef} className="w-full h-[540px]" />
        </div>

        {/* Side Region Intelligence Panel */}
        <div className="p-5 rounded-xl bg-[#0B1221] border border-slate-800/80 flex flex-col justify-between space-y-4">
          {selectedRegion ? (
            <>
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <MapPin className="w-3.5 h-3.5 text-sky-400" />
                      <span>Selected Administrative Region</span>
                    </div>
                    <h2 className="text-xl font-semibold text-slate-100 mt-1">
                      {selectedRegion.district}
                    </h2>
                    <div className="text-xs text-slate-400">{selectedRegion.state} · District Centroid Aggregate</div>
                  </div>
                  <RiskIndicator level={selectedRegion.activeRiskLevel} />
                </div>

                {/* Key Regional Metrics */}
                <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-slate-800/80">
                  <div className="p-2.5 rounded-lg bg-[#0D1628] border border-slate-800/70">
                    <div className="text-[11px] text-slate-400">Complaints</div>
                    <div className="text-base font-semibold text-slate-100 font-mono-tabular mt-0.5">
                      {selectedRegion.complaintVolume.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0D1628] border border-slate-800/70">
                    <div className="text-[11px] text-slate-400">Risk Score</div>
                    <div className="text-base font-semibold text-slate-100 font-mono-tabular mt-0.5">
                      {selectedRegion.activeRiskScore}/100
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0D1628] border border-slate-800/70">
                    <div className="text-[11px] text-slate-400">Confidence</div>
                    <div className="text-base font-semibold text-cyan-400 font-mono-tabular mt-0.5">
                      {selectedRegion.confidence}%
                    </div>
                  </div>
                </div>

                {/* Historical Trend Mini Chart */}
                <div className="pt-2">
                  <div className="flex items-center justify-between text-xs text-slate-300 mb-2">
                    <span className="font-medium">6-Month Historical Complaint Trend</span>
                    <span className="text-cyan-400 font-mono-tabular">+{selectedRegion.velocityChangePct}% recent velocity</span>
                  </div>
                  <div className="h-28">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={selectedRegion.historicalTrend}>
                        <XAxis dataKey="period" stroke="#64748B" fontSize={10} />
                        <YAxis hide />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0D1629',
                            borderColor: '#334155',
                            borderRadius: '6px',
                            fontSize: '11px',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="complaints"
                          stroke="#06B6D4"
                          fill="#06B6D4"
                          fillOpacity={0.2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Fraud Category Breakdown */}
                <div className="pt-2 border-t border-slate-800/80">
                  <div className="text-xs font-medium text-slate-200 mb-2">Top Fraud Categories in Region</div>
                  <div className="space-y-2">
                    {selectedRegion.topCategories.slice(0, 4).map((cat) => (
                      <div key={cat.category} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">{cat.category}</span>
                          <span className="font-mono-tabular text-slate-400">{cat.sharePct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-sky-500 rounded-full"
                            style={{ width: `${Math.min(100, cat.sharePct * 2.5)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recommended Action */}
                <div className="pt-2 border-t border-slate-800/80 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                    <span>Recommended Verification Action</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{selectedRegion.recommendedAction}</p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  Privacy-safe aggregate zone
                </span>
                <span className="font-mono-tabular">
                  Updated {formatTimestampShort(selectedRegion.lastUpdated)}
                </span>
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-400">
              No administrative regions match the selected filters. Adjust filters to inspect regional risk zones.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
