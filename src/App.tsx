import { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Briefcase,
  Building2,
  Cpu,
  Database,
  FileBarChart2,
  FileSearch,
  Globe2,
  Landmark,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  Settings,
  Shield,
  Sliders,
  Users,
  X,
} from 'lucide-react';
import { authenticateDemoRole } from './lib/api';
import type { UserProfile } from './types/cybershield';
import { AdminControlCenterView, type AdminSubTab } from './components/AdminControlCenterView';
import { AiAssistantView } from './components/AiAssistantView';
import { AlertCenterView } from './components/AlertCenterView';
import { BankCoordinationView } from './components/BankCoordinationView';
import { CommandCenterView } from './components/CommandCenterView';
import { DataManagementView } from './components/DataManagementView';
import { FraudIntelligenceView } from './components/FraudIntelligenceView';
import { GisHeatmapView } from './components/GisHeatmapView';
import { InvestigatorWorkspaceView } from './components/InvestigatorWorkspaceView';
import { ModelMonitoringView } from './components/ModelMonitoringView';
import { PredictiveAnalyticsView } from './components/PredictiveAnalyticsView';
import { ReportsView } from './components/ReportsView';
import { SettingsSecurityView } from './components/SettingsSecurityView';

type MainTabId =
  | 'command-center'
  | 'predictive'
  | 'gis'
  | 'fraud'
  | 'investigator'
  | 'bank'
  | 'alerts'
  | 'assistant'
  | 'reports'
  | 'data'
  | 'models'
  | 'settings';

const MAIN_NAV: { id: MainTabId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'command-center', label: 'Command Center', icon: LayoutDashboard },
  { id: 'predictive', label: 'Predictive Analytics', icon: BarChart3 },
  { id: 'gis', label: 'GIS Risk Heatmap', icon: MapIcon },
  { id: 'fraud', label: 'Fraud Intelligence', icon: Activity },
  { id: 'investigator', label: 'Investigator Workspace', icon: Briefcase },
  { id: 'bank', label: 'Bank Coordination', icon: Landmark },
  { id: 'alerts', label: 'Alert Center', icon: Bell },
  { id: 'assistant', label: 'AI Intelligence Assistant', icon: Bot },
  { id: 'reports', label: 'Intelligence Reports', icon: FileBarChart2 },
  { id: 'data', label: 'Data Management', icon: Database },
  { id: 'models', label: 'Model Monitoring', icon: Cpu },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const ADMIN_NAV: { id: AdminSubTab; label: string; icon: typeof Globe2 }[] = [
  { id: 'national-overview', label: 'National Overview', icon: Globe2 },
  { id: 'regional-analytics', label: 'Regional Analytics', icon: MapIcon },
  { id: 'officer-management', label: 'Officer Management', icon: Users },
  { id: 'bank-coordination', label: 'Bank Coordination', icon: Building2 },
  { id: 'intelligence-alerts', label: 'Intelligence Alerts', icon: Bell },
  { id: 'model-performance', label: 'Model Performance', icon: Cpu },
  { id: 'audit-logs', label: 'Audit Logs', icon: FileSearch },
  { id: 'system-configuration', label: 'System Configuration', icon: Sliders },
];

const INITIAL_DEMO_USERS: UserProfile[] = [
  {
    id: 'usr-nat-01',
    name: 'Dr. Arvind Deshmukh',
    badgeId: 'I4C-NAT-104',
    role: 'National Administrator',
    assignedState: 'ALL',
    assignedDistrict: 'ALL',
    department: 'National Cyber Intelligence Directorate (Demo)',
    email: 'a.deshmukh@demo.cybershield.gov.in',
    active: true,
    lastActive: '',
  },
  {
    id: 'usr-st-02',
    name: 'DCP Kavita Nair',
    badgeId: 'MH-CYB-218',
    role: 'State-Level Administrator',
    assignedState: 'Maharashtra',
    assignedDistrict: 'ALL',
    department: 'Maharashtra State Cyber Cell (Demo)',
    email: 'k.nair@demo.cybershield.gov.in',
    active: true,
    lastActive: '',
  },
  {
    id: 'usr-dist-03',
    name: 'ACP Rajeshwar Rao',
    badgeId: 'DL-ND-309',
    role: 'District-Level Officer',
    assignedState: 'Delhi NCR',
    assignedDistrict: 'New Delhi',
    department: 'Delhi Cyber Operations Unit (Demo)',
    email: 'r.rao@demo.cybershield.gov.in',
    active: true,
    lastActive: '',
  },
  {
    id: 'usr-inv-04',
    name: 'Inspector Siddharth Menon',
    badgeId: 'KA-BLR-412',
    role: 'Investigation Officer',
    assignedState: 'Karnataka',
    assignedDistrict: 'Bengaluru Urban',
    department: 'CEN Crime Division (Demo)',
    email: 's.menon@demo.cybershield.gov.in',
    active: true,
    lastActive: '',
  },
  {
    id: 'usr-bnk-05',
    name: 'Meenakshi Iyer',
    badgeId: 'FIU-NOD-507',
    role: 'Bank Representative',
    assignedState: 'ALL',
    assignedDistrict: 'ALL',
    department: 'Inter-Bank Fraud Nodal Desk (Demo)',
    email: 'm.iyer@demo.fin-nodal.in',
    active: true,
    lastActive: '',
  },
  {
    id: 'usr-ana-06',
    name: 'Vikramaditya Sen',
    badgeId: 'CERT-ANA-601',
    role: 'Read-Only Analyst',
    assignedState: 'ALL',
    assignedDistrict: 'ALL',
    department: 'Financial Threat Research Wing (Demo)',
    email: 'v.sen@demo.cybershield.gov.in',
    active: true,
    lastActive: '',
  },
];

export default function App() {
  const [workspaceMode, setWorkspaceMode] = useState<'operations' | 'admin'>('operations');
  const [activeTab, setActiveTab] = useState<MainTabId>('command-center');
  const [adminTab, setAdminTab] = useState<AdminSubTab>('national-overview');
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [availableUsers, setAvailableUsers] = useState<UserProfile[]>(INITIAL_DEMO_USERS);
  const [authError, setAuthError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const loginAs = async (userId?: string) => {
    setAuthError(null);
    try {
      const { user } = await authenticateDemoRole(userId);
      setCurrentUser(user);
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Unable to establish demo session.');
    }
  };

  useEffect(() => {
    loginAs('usr-nat-01');
  }, []);

  const currentBreadcrumb =
    workspaceMode === 'operations'
      ? MAIN_NAV.find((n) => n.id === activeTab)?.label || 'Command Center'
      : ADMIN_NAV.find((n) => n.id === adminTab)?.label || 'National Overview';

  if (authError) {
    return (
      <div className="min-h-screen bg-[#060B17] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full p-6 rounded-xl bg-[#0B1221] border border-red-500/40 space-y-4">
          <h1 className="text-lg font-semibold">Session Initialization Error</h1>
          <p className="text-xs text-slate-300">{authError}</p>
          <button
            onClick={() => loginAs('usr-nat-01')}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 text-white"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#060B17] text-slate-300 flex items-center justify-center text-sm">
        Initializing CyberShield AI workspace...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#060B17] text-slate-100 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 shrink-0 bg-[#080F1E] border-r border-slate-800/80 flex flex-col transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-5 h-16 flex items-center justify-between border-b border-slate-800/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-sky-600/20 border border-sky-500/40 flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4 text-sky-400" />
            </div>
            <span className="font-display font-semibold text-base tracking-tight text-white whitespace-nowrap truncate">
              CyberShield AI
            </span>
          </div>
          <button
            aria-label="Close navigation"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Workspace Mode Switcher: Operations vs Admin Portal */}
        <div className="p-3 border-b border-slate-800/80">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0D1628] border border-slate-800">
            <button
              onClick={() => setWorkspaceMode('operations')}
              className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                workspaceMode === 'operations'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Operations
            </button>
            <button
              onClick={() => setWorkspaceMode('admin')}
              className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                workspaceMode === 'admin'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Admin Portal
            </button>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {workspaceMode === 'operations'
            ? MAIN_NAV.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#111E38] text-white border border-sky-500/35'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 border border-transparent'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-500'}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })
            : ADMIN_NAV.map((item) => {
                const Icon = item.icon;
                const active = adminTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setAdminTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#111E38] text-white border border-sky-500/35'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 border border-transparent'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-500'}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
        </nav>

        {/* Active Officer Summary in Sidebar Footer */}
        <div className="p-3.5 border-t border-slate-800/80 text-xs">
          <div className="font-medium text-slate-200 truncate">{currentUser.name}</div>
          <div className="text-[11px] text-cyan-400 truncate mt-0.5">{currentUser.role}</div>
          <div className="text-[11px] text-slate-500 font-mono-tabular mt-0.5">
            {currentUser.badgeId} · {currentUser.assignedState}
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb Left — Role Switcher & Primary Action Right */}
        <header className="sticky top-0 z-30 h-16 px-4 lg:px-6 bg-[#060B17]/95 backdrop-blur border-b border-slate-800/80 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              aria-label="Open navigation"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg bg-[#0D1628] border border-slate-800 text-slate-300"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-400 truncate">
              <span className="text-slate-200 font-medium whitespace-nowrap">
                {workspaceMode === 'operations' ? 'Operations' : 'Administrator Control Center'}
              </span>
              <span aria-hidden="true">/</span>
              <span className="text-cyan-400 font-medium truncate">{currentBreadcrumb}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <select
              aria-label="Switch demonstration role"
              value={currentUser.id}
              onChange={(e) => loginAs(e.target.value)}
              className="hidden sm:block px-3 py-1.5 text-xs rounded-lg bg-[#0D1628] border border-slate-800 text-slate-200 max-w-[230px]"
            >
              {availableUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.role} ({u.assignedState})
                </option>
              ))}
            </select>

            <button
              onClick={() => {
                setWorkspaceMode('operations');
                setActiveTab('assistant');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>AI Assistant</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          {workspaceMode === 'admin' ? (
            <AdminControlCenterView
              currentUser={currentUser}
              activeSubTab={adminTab}
              onSelectSubTab={setAdminTab}
              onUsersUpdated={setAvailableUsers}
            />
          ) : (
            <>
              {activeTab === 'command-center' && (
                <CommandCenterView
                  currentUser={currentUser}
                  onNavigate={(tab) => setActiveTab(tab as MainTabId)}
                />
              )}
              {activeTab === 'predictive' && <PredictiveAnalyticsView />}
              {activeTab === 'gis' && <GisHeatmapView />}
              {activeTab === 'fraud' && <FraudIntelligenceView />}
              {activeTab === 'investigator' && (
                <InvestigatorWorkspaceView
                  currentUser={currentUser}
                  onSwitchUser={loginAs}
                  availableUsers={availableUsers}
                />
              )}
              {activeTab === 'bank' && <BankCoordinationView currentUser={currentUser} />}
              {activeTab === 'alerts' && <AlertCenterView />}
              {activeTab === 'assistant' && <AiAssistantView currentUser={currentUser} />}
              {activeTab === 'reports' && <ReportsView currentUser={currentUser} />}
              {activeTab === 'data' && <DataManagementView />}
              {activeTab === 'models' && <ModelMonitoringView />}
              {activeTab === 'settings' && (
                <SettingsSecurityView
                  currentUser={currentUser}
                  availableUsers={availableUsers}
                  onSwitchUser={loginAs}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
