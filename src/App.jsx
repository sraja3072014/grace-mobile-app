// src/App.jsx
import { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { useWeatherEngine } from './hooks/useWeatherEngine';
import { DEFAULT_CAMPUSES } from './constants/churchDefaults';

// Common Components
import AmbientBackdrop from './components/common/AmbientBackdrop';
import PullToRefresh from './components/common/PullToRefresh';

// Layout Components
import MobileHeader from './components/layout/MobileHeader';
import DynamicIslandDock from './components/layout/DynamicIslandDock';
import ChurchSpaceModal from './components/modals/ChurchSpaceModal';
import UnifiedSettingsModal from './components/layout/UnifiedSettingsModal';

// Modals
import MemberProfileModal from './components/modals/MemberProfileModal';
import QuickAttendanceModal from './components/modals/QuickAttendanceModal';
import FinanceEntryModal from './components/modals/FinanceEntryModal';
import TerminalPairingModal from './components/modals/TerminalPairingModal';
import LicenseRenewalModal from './components/modals/LicenseRenewalModal';
import { fetchAndEvaluateServerLicense, getCachedLicenseState } from './services/licenseService';
import { upsertMember } from './services/memberService';
import { getSupabase } from './utils/supabaseClient';
import { clearSession, getActiveSession, isAuthenticated, saveSession, signOut } from './utils/authSession';
import { ROLES, canAccessTab, hasPermission } from './utils/accessControl';
import { fetchAndCacheChurchSettings, subscribeToChurchSettings } from './utils/settingsSyncEngine';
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
import CertificatesPage from './pages/3_ChurchLife/CertificatesPage';
import LiveStreamPage from './pages/4_Connect/LiveStreamPage';
import BroadcastPage from './pages/4_Connect/BroadcastPage';
import PrayerWallPage from './pages/4_Connect/PrayerWallPage';
import PollingPage from './pages/4_Connect/PollingPage';
import BiblePage from './pages/4_Connect/BiblePage';
import ReportsAuditPage from './pages/ReportsAuditPage';
import HelpSupportPage from './pages/HelpSupportPage';
import LicenseExpiredLockScreen from './components/LicenseExpiredLockScreen';
import { getMobileLicenseState, isMobileLicenseExpired } from './utils/mobileLicenseManager';

export default function App() {
  const themeEngine = useWeatherEngine();
  const { currentTheme } = themeEngine;
  const [authUser, setAuthUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [licenseState, setLicenseState] = useState(getMobileLicenseState);
  const [isPairingModalOpen, setIsPairingModalOpen] = useState(false);
  const [isMemberAuthModalOpen, setIsMemberAuthModalOpen] = useState(false);
  const [raisePrayerTrigger, setRaisePrayerTrigger] = useState(0);
  const [loginInitialMode, setLoginInitialMode] = useState('signin');
  const [previewRole, setPreviewRole] = useState(null);
  const [serverLicense, setServerLicense] = useState(getCachedLicenseState);
  const [isProfileEditorOpen, setIsProfileEditorOpen] = useState(false);
  const [profileEditorMode, setProfileEditorMode] = useState('profile');

  const refreshAuthSession = useCallback(async () => {
    const client = getSupabase();
    if (!client) {
      const localSession = getActiveSession();
      if (localSession?.isDemoMode || localSession?.id?.startsWith('MASTER-')) {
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
      } else if (getActiveSession()?.isDemoMode || getActiveSession()?.id?.startsWith('MASTER-')) {
        setAuthUser(getActiveSession());
      } else {
        clearSession();
        setAuthUser(null);
      }
    } catch (error) {
      console.error('[App] Unable to restore the Supabase session:', error);
      const localSession = getActiveSession();
      if (localSession?.isDemoMode || localSession?.id?.startsWith('MASTER-')) {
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
      } else if (getActiveSession()?.isDemoMode || getActiveSession()?.id?.startsWith('MASTER-')) {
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

  // 🌟 Real-time Bidirectional Settings Sync Engine & Dynamic Server License Guard
  useEffect(() => {
    fetchAndCacheChurchSettings();
    const unsubscribe = subscribeToChurchSettings();
    let active = true;
    const syncLicense = () => {
      fetchAndEvaluateServerLicense()
        .then((res) => { if (active) setServerLicense(res); })
        .catch(() => {});
    };
    syncLicense();
    window.addEventListener('grace_license_updated', syncLicense);
    return () => {
      active = false;
      window.removeEventListener('grace_license_updated', syncLicense);
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    const refreshLicense = () => setLicenseState(getMobileLicenseState());
    window.addEventListener('grace_license_updated', refreshLicense);
    return () => window.removeEventListener('grace_license_updated', refreshLicense);
  }, []);

  // 🌟 Native Android StatusBar Dark Theme Alignment
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    StatusBar.setBackgroundColor({ color: '#0a0d14' }).catch(() => {});
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
  }, []);

  // Navigation & Sub-Menu States
  const [activeTab, setActiveTab] = useState('home');
  const [activeSubMenu, setActiveSubMenu] = useState(null);
  const [isIslandExpanded, setIsIslandExpanded] = useState(false);

  // Settings Deep-linking Sub-Tab ('vault' | 'cloud' | 'staff' | 'ministry' | 'theme')
  const [settingsSubTab, setSettingsSubTab] = useState('vault');

  // Drawers Trigger States (Left Church Modal & Right User Drawer)
  const [isChurchHubOpen, setIsChurchHubOpen] = useState(false);
  const [churchHubSection, setChurchHubSection] = useState('info');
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
  const realRole = authUser?.role || ROLES.MEMBER;
  const isRealSuperAdmin = realRole === ROLES.SUPER_ADMIN;
  const role = (isRealSuperAdmin && previewRole) ? previewRole : realRole;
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
    categories: authUser?.categories || [],
    baptized: authUser?.baptized || false,
    baptismDate: authUser?.baptismDate || '',
    avatar: authUser?.avatar || '',
    familyMembers: authUser?.familyMembers || []
  };
  const [financeType, setFinanceType] = useState('income');
  const [liveCheckins, setLiveCheckins] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('graceos_vault_attendance') || '[]');
      const todayIso = new Date().toISOString().slice(0, 10);
      if (!Array.isArray(stored)) return 0;
      return stored.filter((r) => (r.attendance_date || r.record_date || r.timestamp || '').slice(0, 10) === todayIso).length;
    } catch {
      return 0;
    }
  });
  const visibleTab = canAccessTab(role, activeTab) ? activeTab : 'home';

  // 🌟 Native Android Hardware Back-Button Handler (Overlays -> Home -> Exit)
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;
    const listenerPromise = CapApp.addListener('backButton', () => {
      if (isMemberAuthModalOpen) { setIsMemberAuthModalOpen(false); return; }
      if (isProfileEditorOpen) { setIsProfileEditorOpen(false); return; }
      if (isUserMenuOpen) { setIsUserMenuOpen(false); return; }
      if (isChurchHubOpen) { setIsChurchHubOpen(false); return; }
      if (isPairingModalOpen) { setIsPairingModalOpen(false); return; }
      if (isFinanceModalOpen) { setIsFinanceModalOpen(false); return; }
      if (isAttendanceModalOpen) { setIsAttendanceModalOpen(false); return; }
      if (isMemberModalOpen) { setIsMemberModalOpen(false); return; }
      if (activeSubMenu) { setActiveSubMenu(null); return; }
      if (isIslandExpanded) { setIsIslandExpanded(false); return; }

      if (activeTab !== 'home') {
        setActiveTab('home');
        return;
      }

      CapApp.exitApp();
    });

    return () => {
      listenerPromise.then((handle) => handle.remove()).catch(() => {});
    };
  }, [
    isMemberAuthModalOpen,
    isProfileEditorOpen,
    isUserMenuOpen,
    isChurchHubOpen,
    isPairingModalOpen,
    isFinanceModalOpen,
    isAttendanceModalOpen,
    isMemberModalOpen,
    activeSubMenu,
    isIslandExpanded,
    activeTab
  ]);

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
    if (actionId === 'action_checkin' || actionId === 'action_offline_entry') {
      if (!hasPermission(role, 'MARK_ATTENDANCE') && !hasPermission(role, 'MANAGE_ATTENDANCE')) return;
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
      handleOpenAddMember();
    } else if (actionId === 'action_add_visitor') {
      if (!canAccessTab(role, 'visitors')) return;
      setActiveTab('visitors');
    } else if (actionId === 'action_prayer') {
      if (!canAccessTab(role, 'prayer')) return;
      setActiveTab('prayer');
      setRaisePrayerTrigger((prev) => prev + 1);
    } else if (actionId === 'action_member_login') {
      setIsMemberAuthModalOpen(true);
    } else if (actionId === 'action_service_flow') {
      setActiveTab('service_plans');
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
        {isMemberAuthModalOpen && (
          <div className="fixed inset-0 z-[80] overflow-y-auto no-scrollbar bg-[#0a0d14]">
            <LoginPage
              initialMode="signin"
              branches={branches}
              onClose={() => setIsMemberAuthModalOpen(false)}
              onLoginSuccess={(user) => {
                setAuthUser(user);
                setIsMemberAuthModalOpen(false);
              }}
              onOpenPairing={() => {
                setIsMemberAuthModalOpen(false);
                setIsPairingModalOpen(true);
              }}
            />
          </div>
        )}

        <TerminalPairingModal
          isOpen={isPairingModalOpen}
          onClose={() => setIsPairingModalOpen(false)}
          onPaired={handlePaired}
          theme={currentTheme}
        />

        <LicenseRenewalModal
          isOpen={Boolean(serverLicense?.isExpired)}
          licenseStatus={serverLicense}
          onRenewed={setServerLicense}
        />
      </>
    );
  }

  if (isMobileLicenseExpired(licenseState)) {
    return (
      <LicenseExpiredLockScreen
        licenseState={licenseState}
        onActivated={setLicenseState}
      />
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
          branches={branches}
          selectedBranch={selectedBranch}
          onSelectBranch={setSelectedBranch}
          realRole={realRole}
          previewRole={previewRole}
          onChangePreviewRole={(nextRole) => {
            if (isRealSuperAdmin) {
              setPreviewRole(nextRole || null);
            }
          }}
          onNavigate={(tabId) => canAccessTab(role, tabId) && setActiveTab(tabId)}
          onOpenProfile={() => setActiveTab('profile')}
          onOpenReports={() => setActiveTab('reports')}
          onOpenSettings={(tab) => handleOpenSettings(tab || 'profile')}
          onOpenHelp={() => setActiveTab('help')}
          onSignOut={handleSignOut}
          onOpenCampusModal={(section) => {
            setChurchHubSection(typeof section === 'string' ? section : 'info');
            setIsChurchHubOpen(true);
          }}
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
          onCampusesChange={handleCampusesChange}
          onOpenCareQueue={() => canAccessTab(role, 'visitors') && setActiveTab('visitors')}
          initialSection={churchHubSection}
          role={role}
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
          selectedBranch={selectedBranch}
          onSelectBranch={setSelectedBranch}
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

        {/* 6. Main Content Area */}
        <main className="relative z-10 max-w-lg mx-auto px-4 pt-1.5 pb-32 space-y-3">
          {isRealSuperAdmin && previewRole && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-200 text-[11px] font-bold">
              <span className="truncate">Previewing as: <strong className="text-white">{previewRole}</strong></span>
              <button
                type="button"
                onClick={() => setPreviewRole(null)}
                className="shrink-0 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black cursor-pointer"
              >
                Reset to Super Admin
              </button>
            </div>
          )}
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
              userProfile={userProfile}
              role={role}
              selectedBranch={selectedBranch}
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
              selectedBranch={selectedBranch}
              liveCheckins={liveCheckins}
              onOpenAttendance={() => setIsAttendanceModalOpen(true)}
              onOpenMembers={() => canAccessTab(role, 'members') && setActiveTab('members')}
              onRegisterMember={hasPermission(role, 'MANAGE_MEMBERS') ? handleDirectRegister : undefined}
              onOpenSettings={handleOpenSettings}
              onNavigate={(tabId) => canAccessTab(role, tabId) && setActiveTab(tabId)}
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
          {visibleTab === 'ministries' && <MinistriesPage theme={currentTheme} role={role} />}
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
          {visibleTab === 'events' && <EventsPage theme={currentTheme} role={role} />}
          {visibleTab === 'service_plans' && <ServicePlansPage theme={currentTheme} role={role} />}
          {visibleTab === 'certificates' && <CertificatesPage theme={currentTheme} userProfile={userProfile} />}
          {visibleTab === 'livestream' && <LiveStreamPage theme={currentTheme} />}
          {visibleTab === 'broadcast' && <BroadcastPage theme={currentTheme} role={role} selectedBranch={selectedBranch} />}
          {visibleTab === 'prayer' && (
            <PrayerWallPage
              key={`prayer-${raisePrayerTrigger}`}
              theme={currentTheme}
              userProfile={userProfile}
              role={role}
              autoOpenRaisePrayer={raisePrayerTrigger}
            />
          )}
          {visibleTab === 'polling' && <PollingPage theme={currentTheme} />}
          {visibleTab === 'bible' && <BiblePage theme={currentTheme} />}
        </main>



        {/* 8. Bottom Navigation Dynamic Island Dock */}
        <DynamicIslandDock
          activeTab={visibleTab}
          setActiveTab={setActiveTab}
          activeSubMenu={activeSubMenu}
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

        {(hasPermission(role, 'MARK_ATTENDANCE') || hasPermission(role, 'MANAGE_ATTENDANCE')) && <QuickAttendanceModal
          isOpen={isAttendanceModalOpen}
          onClose={() => setIsAttendanceModalOpen(false)}
          onMarkAttendance={() => setLiveCheckins(prev => prev + 1)}
          onRegisterMember={hasPermission(role, 'MANAGE_MEMBERS') ? handleDirectRegister : undefined}
          theme={currentTheme}
          userProfile={userProfile}
          role={role}
        />}

        {hasPermission(role, 'VIEW_FINANCE_DESK') && (
          <FinanceEntryModal
            isOpen={isFinanceModalOpen}
            onClose={() => setIsFinanceModalOpen(false)}
            initialType={financeType}
            onAddTransaction={async (tx) => {
              const nowIso = tx.updated_at || new Date().toISOString();
              const isExpense = tx.type === 'expense';
              const cacheKey = isExpense ? 'graceos_expenses_ledger' : 'graceos_finance_ledger';
              const payload = isExpense
                ? {
                    id: tx.id,
                    category: tx.category || 'Operations',
                    amount: Number(tx.rawAmount || 0),
                    record_date: tx.record_date || nowIso.slice(0, 10),
                    raw_payload: {
                      title: tx.title,
                      payment_mode: tx.payment_mode || 'CASH',
                      transaction_reference: tx.transaction_reference || '',
                      campus: tx.campus || 'MAIN',
                      type: 'expense'
                    },
                    updated_at: nowIso
                  }
                : {
                    id: tx.id,
                    donor_name: tx.donor_name || tx.title || 'Church Offering',
                    category: tx.category || 'Tithe & Offerings',
                    amount: Number(tx.rawAmount || 0),
                    payment_mode: tx.payment_mode || 'UPI',
                    transaction_reference: tx.transaction_reference || '',
                    status: 'COMPLETED',
                    receipt_no: tx.id,
                    campus: tx.campus || 'MAIN',
                    record_date: tx.record_date || nowIso.slice(0, 10),
                    raw_payload: {
                      title: tx.title,
                      type: 'income'
                    },
                    updated_at: nowIso
                  };

              try {
                const existing = JSON.parse(localStorage.getItem(cacheKey) || '[]');
                const next = [payload, ...(Array.isArray(existing) ? existing : [])];
                localStorage.setItem(cacheKey, JSON.stringify(next));
              } catch {
                // ignore storage errors
              }
              window.dispatchEvent(new Event('grace_finance_updated'));

              const client = getSupabase();
              if (client) {
                try {
                  await client.from(isExpense ? 'expenses' : 'finance').upsert(payload);
                } catch {
                  // cached locally for offline sync
                }
              }
            }}
            theme={currentTheme}
          />
        )}

        {isMemberAuthModalOpen && (
          <div className="fixed inset-0 z-[80] overflow-y-auto no-scrollbar bg-[#0a0d14]">
            <LoginPage
              initialMode="signin"
              branches={branches}
              onClose={() => setIsMemberAuthModalOpen(false)}
              onLoginSuccess={(user) => {
                setAuthUser(user);
                setIsMemberAuthModalOpen(false);
              }}
              onOpenPairing={() => {
                setIsMemberAuthModalOpen(false);
                setIsPairingModalOpen(true);
              }}
            />
          </div>
        )}

        <TerminalPairingModal
          isOpen={isPairingModalOpen}
          onClose={() => setIsPairingModalOpen(false)}
          onPaired={handlePaired}
          theme={currentTheme}
        />

        <LicenseRenewalModal
          isOpen={Boolean(serverLicense?.isExpired)}
          licenseStatus={serverLicense}
          onRenewed={setServerLicense}
        />

      </div>
    </PullToRefresh>
  );
}
