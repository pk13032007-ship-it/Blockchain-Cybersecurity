import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  ALERT_TYPES,
  CASE_STATUSES,
  DEMO_USERS,
  FORECAST_SERIES,
  FRAUD_CATEGORIES,
  INITIAL_ALERTS,
  INITIAL_AUDIT_LOGS,
  INITIAL_BANK_ALERTS,
  INITIAL_CASES,
  INITIAL_COMPLAINTS,
  INITIAL_DELIVERIES,
  INITIAL_DISTRICTS,
  MODEL_METRICS,
  MONTHLY_NATIONAL_TREND,
  scoreToRiskLevel,
} from './server/demoData.ts';
import type {
  AuditLogEntry,
  BankAlertRecord,
  CaseStatus,
  ComplaintRecord,
  DistrictAggregate,
  IntelligenceAlert,
  InvestigationCase,
  NotificationDelivery,
  UserProfile,
  UserRole,
} from './src/types/cybershield.ts';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

// In-memory demonstration state (resets on server restart; zero external PII)
const state = {
  users: [...DEMO_USERS] as UserProfile[],
  districts: structuredClone(INITIAL_DISTRICTS) as DistrictAggregate[],
  complaints: structuredClone(INITIAL_COMPLAINTS) as ComplaintRecord[],
  cases: structuredClone(INITIAL_CASES) as InvestigationCase[],
  bankAlerts: structuredClone(INITIAL_BANK_ALERTS) as BankAlertRecord[],
  alerts: structuredClone(INITIAL_ALERTS) as IntelligenceAlert[],
  deliveries: structuredClone(INITIAL_DELIVERIES) as NotificationDelivery[],
  auditLogs: structuredClone(INITIAL_AUDIT_LOGS) as AuditLogEntry[],
  systemConfig: {
    demoModeActive: true,
    encryptionAtRest: 'AES-256-GCM (Architecture Verified)',
    transportSecurity: 'TLS 1.3 / mTLS for Institutional Endpoints',
    piiMinimization: 'Strict Redaction Active (Zero Raw Account / ATM Coordinates)',
    kAnonymityThreshold: 15,
    auditRetentionDays: 365,
    highRiskThreshold: 75,
    mediumRiskThreshold: 50,
  },
};

function signToken(payload: { userId: string; role: UserRole; exp: number }): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string): { userId: string; role: UserRole; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.userId !== 'string' || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  currentUser?: UserProfile;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please select or sign in with an authorized demo role.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const decoded = verifyToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Session expired or invalid. Please re-authenticate.' });
    return;
  }
  const user = state.users.find((u) => u.id === decoded.userId && u.active);
  if (!user) {
    res.status(403).json({ error: 'User profile is inactive or unavailable.' });
    return;
  }
  req.currentUser = user;
  next();
}

function addAuditLog(user: UserProfile, action: string, targetResource: string, outcome: AuditLogEntry['outcome'] = 'Authorized') {
  const scope =
    user.assignedState === 'ALL'
      ? 'National (ALL)'
      : user.assignedDistrict === 'ALL'
      ? `${user.assignedState} (ALL)`
      : `${user.assignedState} · ${user.assignedDistrict}`;

  const entry: AuditLogEntry = {
    id: `aud-${Date.now().toString(36)}-${Math.floor(Math.random() * 900 + 100)}`,
    timestamp: new Date().toISOString(),
    actorName: user.name,
    actorRole: user.role,
    action,
    targetResource,
    regionScope: scope,
    outcome,
  };
  state.auditLogs.unshift(entry);
  if (state.auditLogs.length > 250) {
    state.auditLogs.length = 250;
  }
}

function filterDistrictsByUserScope(districts: DistrictAggregate[], user: UserProfile): DistrictAggregate[] {
  if (user.assignedState === 'ALL') return districts;
  return districts.filter((d) => {
    if (d.state !== user.assignedState) return false;
    if (user.assignedDistrict !== 'ALL' && d.district !== user.assignedDistrict) return false;
    return true;
  });
}

function canModifyCases(role: UserRole): boolean {
  return (
    role === 'National Administrator' ||
    role === 'State-Level Administrator' ||
    role === 'District-Level Officer' ||
    role === 'Investigation Officer'
  );
}

function canModifyBankAlerts(role: UserRole): boolean {
  return (
    role === 'National Administrator' ||
    role === 'State-Level Administrator' ||
    role === 'Bank Representative'
  );
}

function buildLiveContextSummary(user: UserProfile): string {
  const scopedDistricts = filterDistrictsByUserScope(state.districts, user);
  const totalComplaints = scopedDistricts.reduce((s, d) => s + d.complaintVolume, 0);
  const totalNewToday = scopedDistricts.reduce((s, d) => s + d.newToday, 0);
  const totalReportedLakhs = scopedDistricts.reduce((s, d) => s + d.amountReportedLakhs, 0);
  const totalFrozenLakhs = scopedDistricts.reduce((s, d) => s + d.amountFrozenLakhs, 0);
  const highRisk = scopedDistricts.filter((d) => d.riskLevel === 'HIGH RISK').sort((a, b) => b.riskScore - a.riskScore);
  const categoryTotals: Record<string, number> = {};
  for (const d of scopedDistricts) {
    for (const c of d.topCategories) {
      categoryTotals[c.category] = (categoryTotals[c.category] || 0) + c.count;
    }
  }
  const topCats = Object.entries(categoryTotals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([cat, count]) => `${cat}: ${count}`)
    .join(', ');

  const pendingBank = state.bankAlerts.filter((b) => b.status === 'Pending Review' || b.status === 'Verification Requested').length;
  const activeAlerts = state.alerts.filter((a) => a.status === 'Active' || a.status === 'Under Verification').length;

  return [
    `DEMO DATASET SNAPSHOT (User Role: ${user.role}, Scope: ${user.assignedState}/${user.assignedDistrict}):`,
    `- Aggregated Districts in Scope: ${scopedDistricts.length}`,
    `- Total Synthetic Complaints: ${totalComplaints} (${totalNewToday} new today)`,
    `- Reported Fraud Amount: ₹${(totalReportedLakhs / 100).toFixed(2)} Cr | Frozen Amount: ₹${(totalFrozenLakhs / 100).toFixed(2)} Cr`,
    `- High-Risk Administrative Regions (${highRisk.length}): ${highRisk.map((d) => `${d.district} (${d.state}, Score ${d.riskScore}/100, Velocity +${d.velocityChangePct}%, Confidence ${d.confidence}%)`).join('; ')}`,
    `- Top Fraud Categories in Scope: ${topCats}`,
    `- Active Regional Alerts: ${activeAlerts} | Pending Bank Verification Requests: ${pendingBank}`,
    `- Open Investigation Cases: ${state.cases.filter((c) => c.status !== 'Closed' && c.status !== 'Resolved').length}`,
  ].join('\n');
}

const SYSTEM_SAFETY_INSTRUCTION = `You are CyberShield Intelligence Assistant, a defensive cybercrime analytics assistant for authorized law enforcement and banking nodal personnel.
STRICT OPERATIONAL & SAFETY RULES:
1. All numbers in the provided context are from a SYNTHETIC DEMONSTRATION DATASET ("DEMO DATA"). Explicitly remind or note when insights come from demo data.
2. NEVER provide exact ATM coordinates, specific bank account numbers, personally identifiable information, or actionable instructions that could help move fraudulent funds or evade detection.
3. Refer only to aggregated administrative regions (States and Districts).
4. Clearly distinguish OBSERVED DEMO DATA FACTS from MODEL-GENERATED RISK ESTIMATES.
5. Frame recommendations as "recommended for human analyst / investigator verification" — never claim a model prediction guarantees future criminal activity.`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      mode: 'DEMO_MODE',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      timestamp: new Date().toISOString(),
    });
  });

  // Session creation for role-based demonstration & investigator login
  app.post('/api/auth/session', (req, res) => {
    const { userId } = req.body ?? {};
    const user = state.users.find((u) => u.id === userId && u.active) || state.users[0];
    if (!user) {
      res.status(404).json({ error: 'Requested user profile not found.' });
      return;
    }
    user.lastActive = new Date().toISOString();
    const token = signToken({
      userId: user.id,
      role: user.role,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });
    addAuditLog(user, `Authenticated session as ${user.role}`, 'Auth / Session Manager', 'Authorized');
    res.json({ token, user });
  });

  // Module 1: Command Center Dashboard
  app.get('/api/dashboard/overview', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const stateFilter = typeof req.query.state === 'string' ? req.query.state : 'ALL';
    const categoryFilter = typeof req.query.category === 'string' ? req.query.category : 'ALL';
    const timeframe = typeof req.query.timeframe === 'string' ? req.query.timeframe : '30D';

    const tfScale = timeframe === '7D' ? 0.28 : timeframe === '90D' ? 2.4 : timeframe === '1Y' ? 6.8 : 1;

    let districts = filterDistrictsByUserScope(state.districts, user);
    if (stateFilter !== 'ALL') {
      districts = districts.filter((d) => d.state === stateFilter);
    }

    const catFactor = (d: DistrictAggregate): number => {
      if (categoryFilter === 'ALL') return 1;
      const found = d.topCategories.find((c) => c.category === categoryFilter);
      return found ? Math.max(0.05, found.sharePct / 100) : 0.04;
    };

    const totalComplaints = Math.round(
      districts.reduce((acc, d) => acc + d.complaintVolume * catFactor(d) * tfScale, 0)
    );
    const newComplaintsToday = Math.round(
      districts.reduce((acc, d) => acc + d.newToday * catFactor(d), 0)
    );
    const underInvestigation = Math.round(
      districts.reduce((acc, d) => acc + d.underInvestigation * catFactor(d) * Math.min(tfScale, 1.5), 0)
    );
    const amountReportedCr = Number(
      (districts.reduce((acc, d) => acc + d.amountReportedLakhs * catFactor(d) * tfScale, 0) / 100).toFixed(2)
    );
    const amountFrozenCr = Number(
      (districts.reduce((acc, d) => acc + d.amountFrozenLakhs * catFactor(d) * tfScale, 0) / 100).toFixed(2)
    );

    const scopedAlerts = state.alerts.filter(
      (a) =>
        (user.assignedState === 'ALL' || a.state === user.assignedState) &&
        (stateFilter === 'ALL' || a.state === stateFilter)
    );
    const highRiskRegions = districts.filter((d) => d.riskLevel === 'HIGH RISK').length;
    const activeCasesCount = state.cases.filter(
      (c) =>
        c.status !== 'Closed' &&
        c.status !== 'Resolved' &&
        (user.assignedState === 'ALL' || c.state === user.assignedState) &&
        (stateFilter === 'ALL' || c.state === stateFilter) &&
        (categoryFilter === 'ALL' || c.fraudCategory === categoryFilter)
    ).length;

    const pendingBankNotifications = state.bankAlerts.filter(
      (b) =>
        (b.status === 'Pending Review' || b.status === 'Verification Requested') &&
        (user.assignedState === 'ALL' || b.state === user.assignedState)
    ).length;

    // Category distribution
    const categoryMap: Record<string, { category: string; count: number; amountCr: number }> = {};
    for (const cat of FRAUD_CATEGORIES) {
      categoryMap[cat] = { category: cat, count: 0, amountCr: 0 };
    }
    for (const d of districts) {
      for (const c of d.topCategories) {
        if (categoryFilter === 'ALL' || c.category === categoryFilter) {
          categoryMap[c.category].count += Math.round(c.count * tfScale);
          categoryMap[c.category].amountCr += Number(
            (((d.amountReportedLakhs * (c.sharePct / 100)) / 100) * tfScale).toFixed(2)
          );
        }
      }
    }

    // State-wise aggregation
    const stateMap: Record<string, { state: string; complaints: number; reportedCr: number; frozenCr: number; maxRisk: number }> = {};
    for (const d of districts) {
      if (!stateMap[d.state]) {
        stateMap[d.state] = { state: d.state, complaints: 0, reportedCr: 0, frozenCr: 0, maxRisk: 0 };
      }
      const f = catFactor(d);
      stateMap[d.state].complaints += Math.round(d.complaintVolume * f * tfScale);
      stateMap[d.state].reportedCr = Number((stateMap[d.state].reportedCr + (d.amountReportedLakhs * f * tfScale) / 100).toFixed(2));
      stateMap[d.state].frozenCr = Number((stateMap[d.state].frozenCr + (d.amountFrozenLakhs * f * tfScale) / 100).toFixed(2));
      stateMap[d.state].maxRisk = Math.max(stateMap[d.state].maxRisk, d.riskScore);
    }

    const riskDistribution = [
      { level: 'HIGH RISK', count: districts.filter((d) => d.riskLevel === 'HIGH RISK').length, color: '#EF4444' },
      { level: 'MEDIUM RISK', count: districts.filter((d) => d.riskLevel === 'MEDIUM RISK').length, color: '#F59E0B' },
      { level: 'LOW RISK', count: districts.filter((d) => d.riskLevel === 'LOW RISK').length, color: '#22C55E' },
    ];

    const interventionCounts = CASE_STATUSES.map((status) => ({
      status,
      count: state.cases.filter((c) => c.status === status).length + (status === 'Investigation Ongoing' ? 14 : status === 'Bank Coordination' ? 9 : 4),
    }));

    const availableStates = Array.from(new Set(filterDistrictsByUserScope(state.districts, user).map((d) => d.state))).sort();

    res.json({
      demoBanner: 'DEMO DATA · Synthetic Indian Financial Cybercrime Intelligence Dataset',
      availableStates,
      kpis: {
        totalComplaints,
        newComplaintsToday,
        underInvestigation,
        amountReportedCr,
        amountFrozenCr,
        regionalRiskAlerts: highRiskRegions,
        activeInvestigationCases: activeCasesCount,
        pendingBankNotifications,
      },
      trends: MONTHLY_NATIONAL_TREND.map((m) => ({
        ...m,
        reported: Math.round(m.reported * (districts.length / state.districts.length)),
        frozen: Math.round(m.frozen * (districts.length / state.districts.length)),
      })),
      categoryDistribution: Object.values(categoryMap)
        .filter((c) => c.count > 0)
        .sort((a, b) => b.count - a.count),
      stateStats: Object.values(stateMap).sort((a, b) => b.complaints - a.complaints),
      riskDistribution,
      interventionStatus: interventionCounts,
      recentAlerts: scopedAlerts.slice(0, 6),
    });
  });

  // Module 2: Predictive Analytics Engine
  app.get('/api/analytics/predictive', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const horizon = typeof req.query.horizon === 'string' ? req.query.horizon : '24D';
    const scopedDistricts = filterDistrictsByUserScope(state.districts, user);
    const scale = scopedDistricts.length / state.districts.length;

    const forecast = FORECAST_SERIES.slice(0, horizon === '12D' ? 11 : FORECAST_SERIES.length).map((pt) => ({
      date: pt.date,
      actual: pt.actual !== undefined ? Math.round(pt.actual * scale) : undefined,
      forecast: pt.forecast !== undefined ? Math.round(pt.forecast * scale) : undefined,
      lowerBound: pt.lowerBound !== undefined ? Math.round(pt.lowerBound * scale) : undefined,
      upperBound: pt.upperBound !== undefined ? Math.round(pt.upperBound * scale) : undefined,
    }));

    const featureImportance = [
      { feature: '14-Day Complaint Velocity Delta', weight: 31, description: 'Acceleration of reported incidents per administrative district.' },
      { feature: 'Multi-Hop Wallet / IMPS Relay Ratio', weight: 24, description: 'Aggregated FI indicator of rapid fund dispersion.' },
      { feature: 'Fraud Category Shift Index', weight: 18, description: 'Sudden migration toward Fake Investment or Social Engineering.' },
      { feature: 'Historical Cluster Recurrence', weight: 15, description: '90-day spatial-temporal persistence within regional boundaries.' },
      { feature: 'Weekend / Off-Hours Spike Ratio', weight: 12, description: 'Temporal concentration outside baseline banking hours.' },
    ];

    res.json({
      disclaimer:
        'DEMONSTRATION MODEL OUTPUT: Scores estimate aggregate regional risk to prioritize human investigation. Predictions do not guarantee future criminal activity and never identify specific ATMs or individuals.',
      dataFreshnessMinutes: 8,
      lastTrained: '2026-12-15 04:00 UTC',
      forecast,
      clusters: [...scopedDistricts].sort((a, b) => b.riskScore - a.riskScore),
      models: MODEL_METRICS,
      featureImportance,
    });
  });

  // Module 3: GIS Risk Heatmap
  app.get('/api/gis/regions', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const scoped = filterDistrictsByUserScope(state.districts, user);
    res.json({
      aggregationPolicy: 'District & State Administrative Centroids Only · Zero ATM / PII Exposure',
      regions: scoped,
    });
  });

  // Module 5: Investigator Cases
  app.get('/api/cases', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const scoped = state.cases.filter((c) => {
      if (user.assignedState === 'ALL') return true;
      if (c.state !== user.assignedState) return false;
      if (user.assignedDistrict !== 'ALL' && c.district !== user.assignedDistrict) return false;
      return true;
    });
    res.json({ cases: scoped });
  });

  app.patch('/api/cases/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    if (!canModifyCases(user.role)) {
      addAuditLog(user, `Attempted unauthorized case update on ${req.params.id}`, 'Investigator Workspace', 'Restricted');
      res.status(403).json({ error: `Role "${user.role}" has read-only access to investigator cases.` });
      return;
    }
    const target = state.cases.find((c) => c.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Case not found.' });
      return;
    }
    const { status, interAgencyStatus, priority } = req.body ?? {};
    if (status && CASE_STATUSES.includes(status)) {
      target.status = status;
      target.timeline.unshift({
        id: `tl-${Date.now()}`,
        timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
        title: `Status Updated to ${status}`,
        actor: user.name,
        detail: `Verified status transition by ${user.role}.`,
      });
    }
    if (typeof interAgencyStatus === 'string' && interAgencyStatus.trim()) {
      target.interAgencyStatus = interAgencyStatus as InvestigationCase['interAgencyStatus'];
    }
    if (priority && ['Critical', 'High', 'Medium', 'Routine'].includes(priority)) {
      target.priority = priority;
    }
    target.updatedAt = new Date().toISOString();
    addAuditLog(user, `Updated case ${target.complaintRef} (Status: ${target.status})`, 'Investigator Workspace', 'Verified');
    res.json({ case: target });
  });

  app.post('/api/cases/:id/notes', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    if (!canModifyCases(user.role)) {
      res.status(403).json({ error: `Role "${user.role}" cannot append investigator notes.` });
      return;
    }
    const target = state.cases.find((c) => c.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Case not found.' });
      return;
    }
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    if (!content || content.length > 1000) {
      res.status(400).json({ error: 'Note must be between 1 and 1000 characters.' });
      return;
    }
    const note = {
      id: `nt-${Date.now()}`,
      author: user.name,
      role: user.role,
      timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
      content,
    };
    target.notes.unshift(note);
    target.updatedAt = new Date().toISOString();
    addAuditLog(user, `Added investigation note to ${target.complaintRef}`, 'Investigator Workspace', 'Authorized');
    res.json({ case: target });
  });

  // Module 6: Bank & FI Coordination
  app.get('/api/bank/alerts', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const scoped = state.bankAlerts.filter(
      (b) => user.assignedState === 'ALL' || b.state === user.assignedState
    );
    res.json({ bankAlerts: scoped });
  });

  app.post('/api/bank/alerts/:id/action', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    if (!canModifyBankAlerts(user.role)) {
      addAuditLog(user, `Blocked FI coordination mutation on ${req.params.id}`, 'Bank Coordination', 'Restricted');
      res.status(403).json({ error: `Role "${user.role}" is not authorized to modify financial institution holds.` });
      return;
    }
    const item = state.bankAlerts.find((b) => b.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Bank coordination alert not found.' });
      return;
    }
    const { status, holdAmountInr, responseNote } = req.body ?? {};
    const validStatuses: BankAlertRecord['status'][] = [
      'Pending Review',
      'Verification Requested',
      'Acknowledged',
      'Hold Placed',
      'Partial Recovery',
      'Audit Logged',
    ];
    if (status && validStatuses.includes(status)) {
      item.status = status;
    }
    if (typeof holdAmountInr === 'number' && holdAmountInr >= 0 && holdAmountInr <= item.reportedAmountInr) {
      item.holdAmountInr = Math.round(holdAmountInr);
    }
    if (typeof responseNote === 'string' && responseNote.trim()) {
      item.lastResponseNote = responseNote.trim().slice(0, 500);
    }
    item.updatedBy = user.name;
    addAuditLog(user, `FI coordination action (${item.status}) on ${item.coordinationRef}`, 'Bank Coordination', 'Verified');
    res.json({ bankAlert: item });
  });

  // Module 7: Alert Center
  app.get('/api/alerts', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const alerts = state.alerts.filter((a) => user.assignedState === 'ALL' || a.state === user.assignedState);
    res.json({ alerts, deliveries: state.deliveries });
  });

  app.patch('/api/alerts/:alertId', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    if (user.role === 'Read-Only Analyst') {
      res.status(403).json({ error: 'Read-Only Analysts cannot modify alert statuses.' });
      return;
    }
    const alert = state.alerts.find((a) => a.alertId === req.params.alertId);
    if (!alert) {
      res.status(404).json({ error: 'Alert not found.' });
      return;
    }
    const { status } = req.body ?? {};
    if (status && ['Active', 'Under Verification', 'Acknowledged', 'Resolved'].includes(status)) {
      alert.status = status;
      addAuditLog(user, `Set alert ${alert.alertId} status to ${status}`, 'Alert Center', 'Authorized');
    }
    res.json({ alert });
  });

  app.post('/api/alerts/simulate', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    if (user.role === 'Read-Only Analyst') {
      res.status(403).json({ error: 'Read-Only Analysts cannot trigger simulated alert dispatches.' });
      return;
    }
    const { state: regionState, district, category } = req.body ?? {};
    const targetDist =
      state.districts.find((d) => d.state === regionState && d.district === district) || state.districts[0];
    const alertId = `ALT-2026-${Math.floor(4500 + Math.random() * 500)}`;
    const newAlert: IntelligenceAlert = {
      alertId,
      category: ALERT_TYPES.includes(category) ? category : 'Unusual aggregate complaint activity',
      state: targetDist.state,
      district: targetDist.district,
      riskLevel: targetDist.riskLevel,
      detectionTimestamp: new Date().toISOString(),
      supportingIndicators: [
        `Simulated demo verification trigger for ${targetDist.district} (${targetDist.state})`,
        `Current aggregate risk index: ${targetDist.riskScore}/100`,
      ],
      confidenceScore: targetDist.confidence,
      recommendedAction: targetDist.recommendedAction,
      responsibleDepartment: `${targetDist.state} Cyber Cell (Demo)`,
      status: 'Active',
    };
    state.alerts.unshift(newAlert);
    state.deliveries.unshift({
      id: `dlv-${Date.now()}`,
      alertId,
      channel: 'Dashboard',
      recipientGroup: `${targetDist.state} Nodal Analysts (Demo)`,
      timestamp: new Date().toISOString(),
      deliveryStatus: 'Delivered (Demo)',
      summary: `Simulated demo alert dispatched for ${targetDist.district} verification.`,
    });
    addAuditLog(user, `Generated simulated demo alert ${alertId} for ${targetDist.district}`, 'Alert Center', 'Authorized');
    res.json({ alert: newAlert, deliveries: state.deliveries });
  });

  // Module 11: Data Management & CSV Ingestion
  app.get('/api/data/records', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const records = state.complaints.filter((r) => user.assignedState === 'ALL' || r.state === user.assignedState);
    res.json({ records });
  });

  app.post('/api/data/import', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    if (user.role === 'Read-Only Analyst' || user.role === 'Bank Representative') {
      res.status(403).json({ error: `Role "${user.role}" cannot ingest complaint datasets.` });
      return;
    }
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (rows.length === 0 || rows.length > 500) {
      res.status(400).json({ error: 'Provide between 1 and 500 structured rows for validation.' });
      return;
    }
    const existingIds = new Set(state.complaints.map((c) => c.complaintId));
    let accepted = 0;
    let duplicates = 0;
    let missingFields = 0;
    const issues: string[] = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!r.complaintId || !r.state || !r.district || !r.fraudCategory || !r.reportedAmountInr) {
        missingFields++;
        issues.push(`Row ${i + 1}: Missing required fields (complaintId/state/district/fraudCategory/reportedAmountInr).`);
        continue;
      }
      if (existingIds.has(String(r.complaintId))) {
        duplicates++;
        issues.push(`Row ${i + 1}: Duplicate ID "${r.complaintId}" skipped.`);
        continue;
      }
      existingIds.add(String(r.complaintId));
      const cleanRecord: ComplaintRecord = {
        complaintId: String(r.complaintId).slice(0, 48),
        complaintDate: String(r.complaintDate || '2026-12-15').slice(0, 10),
        state: String(r.state).slice(0, 40),
        district: String(r.district).slice(0, 40),
        fraudCategory: FRAUD_CATEGORIES.includes(r.fraudCategory) ? r.fraudCategory : 'Digital Payment Fraud',
        reportedAmountInr: Math.max(0, Number(r.reportedAmountInr) || 0),
        frozenAmountInr: Math.max(0, Number(r.frozenAmountInr) || 0),
        reportStatus: 'Triaged',
        fiCategory: r.fiCategory || 'Payment Aggregator / UPI',
        investigationStatus: CASE_STATUSES.includes(r.investigationStatus) ? r.investigationStatus : 'New',
        dataSource: 'Synthetic Demonstration Data',
        verificationStatus: 'Pending Verification',
      };
      state.complaints.unshift(cleanRecord);
      accepted++;
    }

    addAuditLog(user, `Validated & ingested ${accepted} demo records (${duplicates} duplicates, ${missingFields} invalid)`, 'Data Management', 'Verified');
    res.json({
      summary: { totalSubmitted: rows.length, accepted, duplicates, missingFields, issues: issues.slice(0, 10) },
      records: state.complaints.slice(0, 100),
    });
  });

  // Module 10: Admin Control Center
  app.get('/api/admin/overview', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    if (user.role !== 'National Administrator' && user.role !== 'State-Level Administrator') {
      res.status(403).json({ error: 'Administrator privileges required to view Control Center metrics.' });
      return;
    }
    const scopedDistricts = filterDistrictsByUserScope(state.districts, user);
    res.json({
      users: state.users,
      auditLogs: state.auditLogs,
      models: MODEL_METRICS,
      systemConfig: state.systemConfig,
      regionalSummary: scopedDistricts.map((d) => ({
        id: d.id,
        state: d.state,
        district: d.district,
        riskScore: d.riskScore,
        riskLevel: scoreToRiskLevel(d.riskScore),
        complaintVolume: d.complaintVolume,
        recoveryPct: Number(((d.amountFrozenLakhs / d.amountReportedLakhs) * 100).toFixed(1)),
      })),
    });
  });

  app.post('/api/admin/users', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    if (user.role !== 'National Administrator') {
      res.status(403).json({ error: 'Only National Administrators can provision officer accounts.' });
      return;
    }
    const { name, role, assignedState, assignedDistrict, department, email } = req.body ?? {};
    if (!name || !role) {
      res.status(400).json({ error: 'Name and role are required.' });
      return;
    }
    const created: UserProfile = {
      id: `usr-${Date.now().toString(36)}`,
      name: String(name).slice(0, 60),
      badgeId: `DEMO-${Math.floor(100 + Math.random() * 899)}`,
      role,
      assignedState: String(assignedState || 'ALL'),
      assignedDistrict: String(assignedDistrict || 'ALL'),
      department: String(department || 'Cyber Intelligence Unit (Demo)'),
      email: String(email || 'officer@demo.cybershield.gov.in'),
      active: true,
      lastActive: new Date().toISOString(),
    };
    state.users.push(created);
    addAuditLog(user, `Provisioned demo officer profile ${created.name} (${created.role})`, 'Officer Management', 'Authorized');
    res.json({ user: created, users: state.users });
  });

  app.post('/api/reports/log', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const { reportType, format, scope } = req.body ?? {};
    addAuditLog(user, `Exported ${reportType || 'Intelligence'} report (${format || 'PDF'} · DEMO WATERMARKED)`, `Reports / ${scope || 'National'}`, 'Authorized');
    res.json({ logged: true });
  });

  // Module 8 & AI Summaries: Server-Side Google Gemini Integration
  app.post('/api/ai/assistant', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];
    if (!message) {
      res.status(400).json({ error: 'Prompt message is required.' });
      return;
    }

    const contextSummary = buildLiveContextSummary(user);
    addAuditLog(user, `Queried CyberShield Intelligence Assistant`, 'AI Intelligence Assistant', 'Authorized');

    if (!ai) {
      res.status(503).json({
        error:
          'Google Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable live Gemini intelligence responses.',
      });
      return;
    }

    try {
      const conversationText = history
        .map((h: { role?: string; text?: string }) => `${h.role === 'user' ? 'Analyst' : 'Assistant'}: ${String(h.text || '').slice(0, 500)}`)
        .join('\n');

      const prompt = `${contextSummary}\n\n${conversationText ? `RECENT CONVERSATION:\n${conversationText}\n\n` : ''}ANALYST QUESTION:\n${message}\n\nRespond clearly with:\n1) Observed Demo Data Facts (citing exact states/districts/categories from the context)\n2) Model-Estimated Risk Interpretation (with confidence caveats)\n3) Recommended Human Verification Actions.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        system_instruction: SYSTEM_SAFETY_INSTRUCTION,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      res.json({
        reply: interaction.output_text || 'No response generated.',
        model: 'Gemini 4 Hydrogen',
        groundedScope: user.assignedState === 'ALL' ? 'National Demo Dataset' : `${user.assignedState} Scoped Demo Dataset`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gemini API request failed.';
      res.status(502).json({ error: `Gemini AI service error: ${msg}` });
    }
  });

  app.post('/api/ai/case-summary', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const caseId = req.body?.caseId;
    const targetCase = state.cases.find((c) => c.id === caseId);
    if (!targetCase) {
      res.status(404).json({ error: 'Case not found.' });
      return;
    }
    addAuditLog(user, `Requested AI Case Brief for ${targetCase.complaintRef}`, 'Investigator Workspace', 'Authorized');

    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Configure it in Settings > Secrets to generate Gemini AI case briefs.',
      });
      return;
    }

    try {
      const prompt = `Summarize this authorized cybercrime investigation case objectively for the assigned investigator. Do not make unsupported accusations or replace investigator judgment. Clearly label this as DEMO DATA.\n\nCase Reference: ${targetCase.complaintRef}\nRegion: ${targetCase.district}, ${targetCase.state}\nCategory: ${targetCase.fraudCategory}\nPriority: ${targetCase.priority} | Status: ${targetCase.status}\nReported Amount: ₹${targetCase.reportedAmountInr.toLocaleString('en-IN')} | Frozen: ₹${targetCase.frozenAmountInr.toLocaleString('en-IN')}\nInter-Agency Status: ${targetCase.interAgencyStatus}\nFacts: ${targetCase.summaryFacts}\nEvidence Items: ${targetCase.evidenceItems.map((e) => `${e.label} (${e.verified ? 'Verified' : 'Pending'})`).join('; ')}\nRecent Notes: ${targetCase.notes.map((n) => n.content).join('; ') || 'None'}`;

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        system_instruction: SYSTEM_SAFETY_INSTRUCTION,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      res.json({ summary: interaction.output_text || 'Unable to generate summary.' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gemini API error.';
      res.status(502).json({ error: `Gemini AI summary failed: ${msg}` });
    }
  });

  app.post('/api/ai/fraud-brief', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const { category, region } = req.body ?? {};
    const context = buildLiveContextSummary(user);
    addAuditLog(user, `Generated AI Fraud Pattern Brief (${category || 'All'} / ${region || 'National'})`, 'Fraud Intelligence', 'Authorized');

    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Configure it in Settings > Secrets to generate Gemini AI pattern summaries.',
      });
      return;
    }

    try {
      const prompt = `${context}\n\nProvide a concise defensive intelligence summary focusing on fraud category "${category || 'All Categories'}" and administrative region "${region || 'National Overview'}". Explain why elevated-risk zones were flagged using only aggregate indicators and recommend human verification steps.`;
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        system_instruction: SYSTEM_SAFETY_INSTRUCTION,
        generation_config: { thinking_level: 'low' },
        store: false,
      });
      res.json({ summary: interaction.output_text || 'No brief returned.' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gemini API error.';
      res.status(502).json({ error: `Gemini AI brief failed: ${msg}` });
    }
  });

  // Vite dev middleware or production static assets
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CyberShield AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CyberShield AI server:', err);
  process.exit(1);
});
