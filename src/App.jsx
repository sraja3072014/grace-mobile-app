// src/App.jsx
import { useCallback, useEffect, useState } from 'react';
import { useWeatherEngine } from './hooks/useWeatherEngine';
import { DEFAULT_CAMPUSES } from './constants/churchDefaults';

// Common Components
import AmbientBackdrop from './components/common/AmbientBackdrop';
import TickerNotice from './components/common/TickerNotice';
import PullToRefresh from './components/common/PullToRefresh';

// Layout Components
import MobileHeader from './components/layout/MobileHeader';
import DynamicIslandDock from './components/layout/DynamicIslandDock';
import ChurchSpaceModal from './components/modals/ChurchSpaceModal';
import UnifiedSettingsModal from './components/layout/UnifiedSettingsModal';
import NavSubPopups from './components/layout/NavSubPopups';

// Modals
import MemberProfileModal from './components/modals/MemberProfileModal';
import QuickAttendanceModal from './components/modals/QuickAttendanceModal';
import FinanceEntryModal from './components/modals/FinanceEntryModal';
import TerminalPairingModal from './components/modals/TerminalPairingModal';
import { upsertMember } from './services/memberService';
import { getSupabase } from './utils/supabaseClient';
import { clearSession, getActiveSession, isAuthenticated, saveSession, signOut } from './utils/authSession';
import { ROLES, canAccessTab, hasPermission } from './utils/accessControl';
import LoginPage from './components/auth/LoginPage';
import UserProfileEditModal from './components/auth/UserProfileEditModal';
import UserProfilePage from './pages/2_People/UserProfilePage';

// Pages
import OverviewTab from './pages/1_Overview/OverviewTab';
import MembersPage from './pages/2_People/MembersPage';
import VisitorsPage from './pages/2_People/VisitorsPage';
import MinistriesPage from './pages/2_People/MinistriesPage';
import FinancePage from './pages/3_ChurchLife/FinancePage';
import EventsPage from './pages/3_ChurchLife/EventsPage';
import ServicePlansPage from './pages/3_ChurchLife/ServicePlansPage';
import LiveStreamPage from './pages/4_Connect/LiveStreamPage';
import BroadcastPage from './pages/4_Connect/BroadcastPage';
import PrayerWallPage from './pages/4_Connect/PrayerWallPage';
import BiblePage from './pages/4_Connect/BiblePage';
import ReportsAuditPage from './pages/ReportsAuditPage';
import HelpSupportPage from './pages/HelpSupportPage';

export default function App() {
  const themeEngine = useWeatherEngine();
  const { currentTheme } = themeEngine;
  const [authUser, setAuthUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [isPairingModalOpen, setIsPairingModalOpen] = useState(false);
  const [loginInitialMode, setLoginInitialMode] = useState('signin');
  const [isProfileEditorOpen, setIsProfileEditorOpen] = useState(false);
  const [profileEditorMode, setProfileEditorMode] = useState('profile');

  const refreshAuthSession = useCallback(async () => {
    const client = getSupabase();
    if (!client) {
      const localSession = getActiveSession();
      if (localSession?.isDemoMode) {
        setAuthUser(localSession);
      } else {
        clearSession();
        setAuthUser(null);
      }
      setAuthReady(true);
      return;
    }

    setAuthReady(false);
    try {
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      if (data.session?.user) {
        setAuthUser(saveSession(data.session.user));
      } else if (getActiveSession()?.isDemoMode) {
        setAuthUser(getActiveSession());
      } else {
        clearSession();
        setAuthUser(null);
      }
    } catch (error) {
      console.error('[App] Unable to restore the Supabase session:', error);
      const localSession = getActiveSession();
      if (localSession?.isDemoMode) {
        setAuthUser(localSession);
      } else {
        clearSession();
        setAuthUser(null);
      }
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    let authSubscription = null;
    const handleAuthStateChange = (_event, session) => {
      if (session?.user) {
        setAuthUser(saveSession(session.user));
      } else if (getActiveSession()?.isDemoMode) {
        setAuthUser(getActiveSession());
      } else {
        clearSession();
        setAuthUser(null);
      }
    };
    const refreshConfiguredClient = () => {
      authSubscription?.unsubscribe();
      const client = getSupabase();
      authSubscription = client?.auth.onAuthStateChange(handleAuthStateChange).data.subscription || null;
      refreshAuthSession();
    };

    window.addEventListener('grace_vault_credentials_changed', refreshConfiguredClient);
    const restoreTimer = window.setTimeout(refreshConfiguredClient, 0);

    return () => {
      window.clearTimeout(restoreTimer);
      authSubscription?.unsubscribe();
      window.removeEventListener('grace_vault_credentials_changed', refreshConfiguredClient);
    };
  }, [refreshAuthSession]);

  // Navigation & Sub-Menu States
  const [activeTab, setActiveTab] = useState('home');
  const [activeSubMenu, setActiveSubMenu] = useState(null);
  const [isIslandExpanded, setIsIslandExpanded] = useState(false);

  // Settings Deep-linking Sub-Tab ('vault' | 'cloud' | 'staff' | 'ministry' | 'theme')
  const [settingsSubTab, setSettingsSubTab] = useState('vault');

  // Drawers Trigger States (Left Church Modal & Right User Drawer)
  const [isChurchHubOpen, setIsChurchHubOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  // Modals States
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
  const [selectedMemberForEdit, setSelectedMemberForEdit] = useState(null);
  const [membersRefreshCount, setMembersRefreshCount] = useState(0);
  const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState(false);
  const [isFinanceModalOpen, setIsFinanceModalOpen] = useState(false);

  // App Data States
  const [branches, setBranches] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('grace_campuses') || '[]');
      return Array.isArray(saved) && saved.length ? saved : DEFAULT_CAMPUSES;
    } catch (error) {
      console.warn('[App] Unable to restore saved campuses:', error);
      return DEFAULT_CAMPUSES;
    }
  });
  const [selectedBranch, setSelectedBranch] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('grace_campuses') || '[]');
      const campuses = Array.isArray(saved) && saved.length ? saved : DEFAULT_CAMPUSES;
      return campuses.find(campus => campus.isHQ) || campuses[0];
    } catch {
      return DEFAULT_CAMPUSES[0];
    }
  });
  const role = authUser?.role || ROLES.MEMBER;
  const userProfile = {
    name: authUser?.name || authUser?.email || 'GraceOS User',
    role,
    adminRole: role,
    email: authUser?.email || '',
    id: authUser?.id || '',
    mobileNumber: authUser?.mobileNumber || '',
    organizationName: authUser?.organizationName || '',
    isDemoMode: authUser?.isDemoMode === true,
    gender: authUser?.gender || '',
    birthDate: authUser?.birthDate || '',
    conversionDate: authUser?.conversionDate || '',
    memberSince: authUser?.memberSince || '',
    title: authUser?.title || '',
    ministries: authUser?.ministries || [],
    baptized: authUser?.baptized || false,
    baptismDate: authUser?.baptismDate || '',
    avatar: authUser?.avatar || '',
    familyMembers: authUser?.familyMembers || []
  };
  const [financeType, setFinanceType] = useState('income');
  const [liveCheckins, setLiveCheckins] = useState(142);
  const visibleTab = canAccessTab(role, activeTab) ? activeTab : 'home';

  const handleOpenAddMember = (initialData = null) => {
    if (!hasPermission(role, 'MANAGE_MEMBERS')) return;
    setSelectedMemberForEdit(initialData);
    setIsMemberModalOpen(true);
  };

  const handleOpenEditMember = (member) => {
    if (!hasPermission(role, 'MANAGE_MEMBERS')) return;
    setSelectedMemberForEdit(member);
    setIsMemberModalOpen(true);
  };

  // 🌟 Deep Navigation Linking: Direct Registration Route from anywhere
  const handleDirectRegister = (initialData = null) => {
    if (!hasPermission(role, 'MANAGE_MEMBERS')) return;
    setIsAttendanceModalOpen(false);
    setIsChurchHubOpen(false);
    setActiveTab('members');
    handleOpenAddMember(initialData);
  };

  // 🌟 Deep Navigation Linking: Settings Sub-Tab Navigation
  const handleOpenSettings = (subTab = 'vault') => {
    setSettingsSubTab(subTab);
    setIsUserMenuOpen(true);
  };

  const handleSaveMember = async (memberData) => {
    if (!hasPermission(role, 'MANAGE_MEMBERS')) {
      alert('You do not have permission to manage member profiles.');
      return false;
    }
    try {
      await upsertMember(memberData);
      setMembersRefreshCount((count) => count + 1);
      alert('Believer profile successfully saved to vault!');
      return true;
    } catch (err) {
      alert(`Vault save note: Saved locally. (${err.message})`);
      setMembersRefreshCount((count) => count + 1);
      return true;
    }
  };

  const handleCreateBranch = () => {
    const name = window.prompt('Enter the campus or branch name to create or join:');
    const trimmedName = name?.trim();
    if (!trimmedName) return;
    if (branches.some(branch => branch.name.toLowerCase() === trimmedName.toLowerCase())) {
      alert('A campus with that name already exists.');
      return;
    }

    const branch = {
      id: `branch-${trimmedName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: trimmedName,
      code: 'GCC-NEW',
      city: 'New Campus',
      isHQ: false
    };

    handleCampusesChange([...branches, branch]);
    setSelectedBranch(branch);
    setIsChurchHubOpen(false);
  };

  const handleCampusesChange = (nextCampuses) => {
    if (!nextCampuses.length) return;
    setBranches(nextCampuses);
    localStorage.setItem('grace_campuses', JSON.stringify(nextCampuses));
    setSelectedBranch(current => nextCampuses.find(campus => campus.id === current?.id) || nextCampuses[0]);
  };

  // Dynamic Island Action Handler
  const handleTriggerAction = (actionId) => {
    if (actionId === 'action_checkin') {
      if (!hasPermission(role, 'MARK_ATTENDANCE')) return;
      setIsAttendanceModalOpen(true);
    } else if (actionId === 'action_tithe') {
      if (!canAccessTab(role, 'finance')) return;
      if (hasPermission(role, 'VIEW_FINANCE_DESK')) {
        setFinanceType('income');
        setIsFinanceModalOpen(true);
      } else {
        setActiveTab('finance');
      }
    } else if (actionId === 'action_add_member') {
      handleDirectRegister();
    } else if (actionId === 'action_add_visitor') {
      if (!canAccessTab(role, 'visitors')) return;
      setActiveTab('visitors');
    } else if (actionId === 'action_service_flow') {
      alert('Sunday Stage Service Flow opened');
    }
  };

  const handleGlobalRefresh = async () => {
    await new Promise((resolve) => setTimeout(resolve, 800));
  };

  const handlePaired = (user) => {
    setIsPairingModalOpen(false);
    if (user?.isDemoMode) {
      setAuthUser(saveSession(user));
      setAuthReady(true);
      return;
    }
    refreshAuthSession();
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      setAuthUser(null);
      setIsUserMenuOpen(false);
      setActiveTab('home');
    } catch (error) {
      console.error('[App] Sign out failed:', error);
      alert(`Unable to sign out: ${error.message}`);
    }
  };

  const handleStartStaffSignup = async () => {
    setLoginInitialMode('signup');
    await handleSignOut();
  };

  if (!authReady) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm font-semibold text-white/70">Restoring secure session…</div>;
  }

  if (!authUser || !isAuthenticated()) {
    return (
      <>
        <LoginPage
          theme={currentTheme}
          initialMode={loginInitialMode}
          onLoginSuccess={(user) => {
            setAuthUser(user);
            setLoginInitialMode('signin');
          }}
          onOpenPairing={() => setIsPairingModalOpen(true)}
        />
        <TerminalPairingModal
          isOpen={isPairingModalOpen}
          onClose={() => setIsPairingModalOpen(false)}
          onPaired={handlePaired}
          theme={currentTheme}
        />
      </>
    );
  }

  return (
    <PullToRefresh onRefresh={handleGlobalRefresh} theme={currentTheme}>
      <div 
        className="min-h-screen pb-36 relative overflow-x-hidden font-sans transition-all duration-1000 select-none"
        style={{
          color: currentTheme?.textMain || '#ffffff'
        }}
      >
        {/* 1. GPU-Accelerated Dynamic Ambient Backdrop Engine */}
        <AmbientBackdrop theme={currentTheme} />

        {/* 2. Top Header Bar */}
        <MobileHeader 
          userProfile={userProfile}
          selectedBranch={selectedBranch}
          onOpenProfile={() => setActiveTab('profile')}
          onOpenReports={() => setActiveTab('reports')}
          onOpenSettings={() => handleOpenSettings('vault')}
          onOpenHelp={() => setActiveTab('help')}
          onSignOut={handleSignOut}
        />

        {/* 3. Church Space Modal */}
        <ChurchSpaceModal
          isOpen={isChurchHubOpen}
          onClose={() => setIsChurchHubOpen(false)}
          branches={branches}
          selectedBranch={selectedBranch}
          onSelectBranch={(branch) => {
            setSelectedBranch(branch);
            setIsChurchHubOpen(false);
          }}
          onCreateBranch={handleCreateBranch}
          theme={currentTheme}
        />

        {/* 4. GraceOS Settings & Vault Console (5 Clean Sub-Tabs) */}
        <UnifiedSettingsModal
          isOpen={isUserMenuOpen}
          onClose={() => setIsUserMenuOpen(false)}
          userProfile={userProfile}
          theme={currentTheme}
          initialTab={settingsSubTab}
          themeEngine={themeEngine}
          onSignOut={handleSignOut}
          onAddStaff={handleStartStaffSignup}
          onSwitchAccount={handleSignOut}
          campuses={branches}
          onCampusesChange={handleCampusesChange}
          onOpenProfile={() => {
            setIsUserMenuOpen(false);
            setActiveTab('profile');
          }}
          onOpenPassword={() => {
            setIsUserMenuOpen(false);
            setProfileEditorMode('password');
            setIsProfileEditorOpen(true);
          }}
        />

        {isProfileEditorOpen && (
          <UserProfileEditModal
            isOpen={isProfileEditorOpen}
            initialMode={profileEditorMode}
            userProfile={userProfile}
            onClose={() => setIsProfileEditorOpen(false)}
            onSave={setAuthUser}
          />
        )}

        {/* 5. Marquee Notice Ticker */}
        <TickerNotice theme={currentTheme} />

        {/* 6. Main Content Area */}
        <main className="relative z-10 max-w-lg mx-auto px-5 pt-4 space-y-4">
          {visibleTab === 'profile' && (
            <UserProfilePage
              key={`${userProfile.id}:${userProfile.name}:${userProfile.email}:${userProfile.mobileNumber}`}
              userProfile={userProfile}
              onBack={() => setActiveTab('home')}
              onProfileChange={setAuthUser}
              onEditProfile={() => {
                setProfileEditorMode('profile');
                setIsProfileEditorOpen(true);
              }}
              onChangePassword={() => {
                setProfileEditorMode('password');
                setIsProfileEditorOpen(true);
              }}
              onDeactivateSession={handleSignOut}
            />
          )}
          {visibleTab === 'reports' && (
            <ReportsAuditPage
              theme={currentTheme}
              onBack={() => setActiveTab('home')}
              onOpenFinance={() => setActiveTab('finance')}
              onOpenMembers={() => setActiveTab('members')}
            />
          )}
          {visibleTab === 'help' && (
            <HelpSupportPage
              theme={currentTheme}
              onBack={() => setActiveTab('home')}
            />
          )}
          {visibleTab === 'home' && (
            <OverviewTab 
              theme={currentTheme}
              userProfile={userProfile}
              liveCheckins={liveCheckins}
              onOpenAttendance={() => setIsAttendanceModalOpen(true)}
              onOpenMembers={() => canAccessTab(role, 'members') && setActiveTab('members')}
              onRegisterMember={hasPermission(role, 'MANAGE_MEMBERS') ? handleDirectRegister : undefined}
              onOpenSettings={handleOpenSettings}
              onOpenFinance={() => {
                if (!canAccessTab(role, 'finance')) return;
                if (hasPermission(role, 'VIEW_FINANCE_DESK')) {
                  setFinanceType('income');
                  setIsFinanceModalOpen(true);
                } else {
                  setActiveTab('finance');
                }
              }}
            />
          )}

          {visibleTab === 'members' && (
            <MembersPage 
              theme={currentTheme} 
              onAddNewMember={handleOpenAddMember}
              onEditMember={handleOpenEditMember}
              refreshTrigger={membersRefreshCount}
              role={role}
            />
          )}

          {visibleTab === 'visitors' && <VisitorsPage theme={currentTheme} role={role} />}
          {visibleTab === 'ministries' && <MinistriesPage theme={currentTheme} />}
          {visibleTab === 'finance' && (
            <FinancePage 
              theme={currentTheme}
              userProfile={userProfile}
              role={role}
              onRecordTransaction={(type) => {
                setFinanceType(type);
                setIsFinanceModalOpen(true);
              }}
            />
          )}
          {visibleTab === 'events' && <EventsPage theme={currentTheme} />}
          {visibleTab === 'service_plans' && <ServicePlansPage theme={currentTheme} />}
          {visibleTab === 'livestream' && <LiveStreamPage theme={currentTheme} />}
          {visibleTab === 'broadcast' && <BroadcastPage theme={currentTheme} />}
          {visibleTab === 'prayer' && <PrayerWallPage theme={currentTheme} />}
          {visibleTab === 'bible' && <BiblePage theme={currentTheme} />}
        </main>

        {/* 7. Sub-Menu Popup */}
        <NavSubPopups 
          activeSubMenu={activeSubMenu}
          onClose={() => setActiveSubMenu(null)}
          onSelectSubItem={(subId) => {
            if (!canAccessTab(role, subId)) return;
            setActiveTab(subId);
            setActiveSubMenu(null);
          }}
          theme={currentTheme}
          role={role}
        />

        {/* 8. Bottom Navigation Dynamic Island Dock */}
        <DynamicIslandDock 
          activeTab={visibleTab}
          setActiveTab={setActiveTab}
          setActiveSubMenu={setActiveSubMenu}
          isIslandExpanded={isIslandExpanded}
          setIsIslandExpanded={setIsIslandExpanded}
          onTriggerAction={handleTriggerAction}
          theme={currentTheme}
          role={role}
        />

        {/* 9. Standalone Modals */}
        {hasPermission(role, 'MANAGE_MEMBERS') && (
          <MemberProfileModal
          isOpen={isMemberModalOpen}
          onClose={() => {
            setIsMemberModalOpen(false);
            setSelectedMemberForEdit(null);
          }}
          initialData={selectedMemberForEdit}
          onSaveMember={handleSaveMember}
          theme={currentTheme}
          />
        )}

        {hasPermission(role, 'MARK_ATTENDANCE') && <QuickAttendanceModal
          isOpen={isAttendanceModalOpen}
          onClose={() => setIsAttendanceModalOpen(false)}
          onMarkAttendance={() => setLiveCheckins(prev => prev + 1)}
          onRegisterMember={hasPermission(role, 'MANAGE_MEMBERS') ? handleDirectRegister : undefined}
          theme={currentTheme}
        />}

        {hasPermission(role, 'VIEW_FINANCE_DESK') && (
          <FinanceEntryModal
            isOpen={isFinanceModalOpen}
            onClose={() => setIsFinanceModalOpen(false)}
            initialType={financeType}
            onAddTransaction={(tx) => alert(`Recorded: ${tx.title} (${tx.amount})`)}
            theme={currentTheme}
          />
        )}

        <TerminalPairingModal
          isOpen={isPairingModalOpen}
          onClose={() => setIsPairingModalOpen(false)}
          onPaired={handlePaired}
          theme={currentTheme}
        />

      </div>
    </PullToRefresh>
  );
}
