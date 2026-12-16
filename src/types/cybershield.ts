export type UserRole =
  | 'National Administrator'
  | 'State-Level Administrator'
  | 'District-Level Officer'
  | 'Investigation Officer'
  | 'Bank Representative'
  | 'Read-Only Analyst';

export type RiskLevel = 'LOW RISK' | 'MEDIUM RISK' | 'HIGH RISK';

export type FraudCategory =
  | 'UPI Fraud'
  | 'Phishing'
  | 'Fake Investment Schemes'
  | 'Internet Banking Fraud'
  | 'Identity Theft'
  | 'Social Engineering'
  | 'Digital Payment Fraud'
  | 'Online Shopping Fraud'
  | 'Loan and Financial Scams';

export type CaseStatus =
  | 'New'
  | 'Under Review'
  | 'Investigation Ongoing'
  | 'Bank Coordination'
  | 'Evidence Verified'
  | 'Resolved'
  | 'Closed';

export type AlertType =
  | 'Emerging regional fraud trend'
  | 'Unusual aggregate complaint activity'
  | 'High-risk regional anomaly'
  | 'Bank coordination request'
  | 'Pending investigator review'
  | 'Model confidence warning';

export type DataSourceTier =
  | 'Synthetic Demonstration Data'
  | 'Verified Historical Data'
  | 'Live Integrated Data';

export interface UserProfile {
  id: string;
  name: string;
  badgeId: string;
  role: UserRole;
  assignedState: string; // 'ALL' for National
  assignedDistrict: string; // 'ALL' for State/National
  department: string;
  email: string;
  active: boolean;
  lastActive: string;
}

export interface DistrictAggregate {
  id: string;
  state: string;
  district: string;
  lat: number; // District administrative centroid only
  lng: number;
  complaintVolume: number;
  newToday: number;
  underInvestigation: number;
  amountReportedLakhs: number;
  amountFrozenLakhs: number;
  riskScore: number; // 0-100 aggregate index
  riskLevel: RiskLevel;
  confidence: number; // 0-100
  velocityChangePct: number;
  anomalyZScore: number;
  topCategories: { category: FraudCategory; count: number; sharePct: number }[];
  historicalTrend: { period: string; complaints: number; riskScore: number }[];
  riskFactors: string[];
  recommendedAction: string;
  lastUpdated: string;
}

export interface ComplaintRecord {
  complaintId: string;
  complaintDate: string;
  state: string;
  district: string;
  fraudCategory: FraudCategory;
  reportedAmountInr: number;
  frozenAmountInr: number;
  reportStatus: 'Submitted' | 'Acknowledged' | 'Triaged' | 'Flagged Anomaly';
  fiCategory: 'Public Sector Bank' | 'Private Sector Bank' | 'Payment Aggregator / UPI' | 'NBFC / Wallet';
  investigationStatus: CaseStatus;
  dataSource: DataSourceTier;
  verificationStatus: 'Pending Verification' | 'Analyst Verified' | 'Demo Sample';
}

export interface CaseNote {
  id: string;
  author: string;
  role: UserRole;
  timestamp: string;
  content: string;
}

export interface CaseTimelineItem {
  id: string;
  timestamp: string;
  title: string;
  actor: string;
  detail: string;
}

export interface InvestigationCase {
  id: string;
  complaintRef: string;
  state: string;
  district: string;
  fraudCategory: FraudCategory;
  priority: 'Critical' | 'High' | 'Medium' | 'Routine';
  status: CaseStatus;
  reportedAmountInr: number;
  frozenAmountInr: number;
  assignedOfficer: string;
  assignedUnit: string;
  interAgencyStatus: 'Pending Bank Hold' | 'FI Hold Confirmed' | 'Inter-State Liaison' | 'Joint Review Active' | 'Closed';
  riskLevel: RiskLevel;
  createdAt: string;
  updatedAt: string;
  summaryFacts: string;
  evidenceItems: { id: string; label: string; type: string; verified: boolean; hashDigest: string }[];
  attachments: { id: string; filename: string; sizeKb: number; classification: string }[];
  timeline: CaseTimelineItem[];
  notes: CaseNote[];
}

export interface BankAlertRecord {
  id: string;
  coordinationRef: string;
  caseRef: string;
  fiInstitution: string;
  fiCategory: 'Public Sector Bank' | 'Private Sector Bank' | 'Payment Aggregator / UPI' | 'NBFC / Wallet';
  state: string;
  district: string;
  fraudCategory: FraudCategory;
  reportedAmountInr: number;
  holdAmountInr: number;
  riskLevel: RiskLevel;
  requestTimestamp: string;
  slaMinutesRemaining: number;
  status: 'Pending Review' | 'Verification Requested' | 'Acknowledged' | 'Hold Placed' | 'Partial Recovery' | 'Audit Logged';
  supportingIndicators: string[];
  lastResponseNote: string;
  updatedBy: string;
}

export interface IntelligenceAlert {
  alertId: string;
  category: AlertType;
  state: string;
  district: string;
  riskLevel: RiskLevel;
  detectionTimestamp: string;
  supportingIndicators: string[];
  confidenceScore: number;
  recommendedAction: string;
  responsibleDepartment: string;
  status: 'Active' | 'Under Verification' | 'Acknowledged' | 'Resolved';
}

export interface NotificationDelivery {
  id: string;
  alertId: string;
  channel: 'Dashboard' | 'Email Integration' | 'SMS Integration' | 'Secure Institutional API';
  recipientGroup: string;
  timestamp: string;
  deliveryStatus: 'Delivered (Demo)' | 'Simulated Queue' | 'Architecture Ready';
  summary: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetResource: string;
  regionScope: string;
  outcome: 'Authorized' | 'Restricted' | 'Verified';
}

export interface ForecastPoint {
  date: string;
  actual?: number;
  forecast?: number;
  lowerBound?: number;
  upperBound?: number;
}

export interface ModelMetricSnapshot {
  modelName: string;
  architecture: string;
  purpose: string;
  precision: number;
  recall: number;
  f1Score: number;
  aucRoc: number;
  mae: number;
  driftStatus: 'Nominal' | 'Minor Shift' | 'Recalibration Scheduled';
  lastTrained: string;
  trainingWindow: string;
  dataFreshnessMinutes: number;
}
