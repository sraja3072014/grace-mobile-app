# GraceOS Desktop vs. GraceOS Mobile — A-to-Z Parity & Gap Analysis Report

**Audit Date:** 2026-12-02  
**Desktop Reference Repo:** `C:\Users\Public\Documents\Python Project\grace-church-os`  
**Mobile Target Repo:** `C:\Users\Public\Documents\Python Project\grace-mobile-app`  
**Scope:** Exhaustive comparative audit of Navigation Hierarchy, Supabase Schema & Sync Parity, and 8 Core Feature Domains (reflecting current Mobile state after Phase 1–3 upgrades).

---

## Executive Summary

| Dimension | Current Parity | Critical Findings |
| :--- | :--- | :--- |
| **Navigation & Routes** | **~68% Functional Parity** | Core workflows (`home`, `visitors`, `ministries`, `events`, `finance` basics, `prayer`, `broadcast`, `settings`) are reachable via `MobileHeader.jsx` + `DynamicIslandDock.jsx`. `ServicePlansPage.jsx` and `LiveStreamPage.jsx` are static/mocked; `Absentee Care`, `Sanctuary Booking`, `80G Certificates`, and `CommunityHub` are missing. |
| **Supabase Schema & Sync** | **Critical Drifts Remain** | `visitors`, `prayers`, `prayer_chain_slots`, `cottage_area_circuits`, `church_settings`, `finance`, `expenses`, and `events` JS payloads are aligned. **Critical mismatches remain** on `attendance` (`MobileAttendanceCheckIn.jsx`), `campuses` vs `branches`, `staff_access` vs `staff`, Mobile-only `profiles`/`families`, `useVaultStorage.js` bypassing `sanitizeMemberPayload`, and `ReportsAuditPage.jsx` querying `donor_name` instead of `member_name` on `finance_donations`. |
| **Feature Depth & Live Data** | **Mixed (Live Core + Static Cards)** | `OverviewTab.jsx` KPIs (except `liveCheckins`), `MinistriesPage` Youth/Women/Roster/Ordinances, `ServicePlansPage.jsx`, `LiveStreamPage.jsx`, and `BiblePage.jsx` still rely on hardcoded arrays. `OverviewTab` needs live vault/Supabase hydration. |
| **Native Android APK Readiness** | **Web/Capacitor Ready; JDK Blocker** | Safe-area CSS, StatusBar dark theme, and Android hardware back button are wired and `npx cap sync android` succeeds; `gradlew.bat assembleDebug` is blocked only by a missing `java.exe` in `C:\Program Files\Eclipse Adoptium\jdk-21.0.13.9-hotspot\bin`. |

---

## 1. Navigation Hierarchy (Menus & Sub-Menus)

### Architecture Comparison
- **Desktop (`grace-church-os/src`):** Flat `src/components/` architecture driven by `activeTab` in `src/App.jsx`, configured in `src/config/navigationConfig.js` (`NAVIGATION_MODULES`, `FINANCE_SUB_TABS`, `SETTINGS_SUB_TABS`), and rendered via `FusionSidebar.jsx`, `TaskbarDock.jsx`, and `Header.jsx`.
- **Mobile (`grace-mobile-app/src`):** Layered `src/pages/` hierarchy (`1_Overview/`, `2_People/`, `3_ChurchLife/`, `4_Connect/`, `5_AdminDesk/`, `ReportsAuditPage.jsx`, `HelpSupportPage.jsx`), gated by `src/utils/accessControl.js` (`TAB_ROLES`, `PERMISSIONS`), and navigated via `MobileHeader.jsx`, `DynamicIslandDock.jsx` (`Home`, `People`, `+`, `Church`, `Connect`), `ChurchSpaceModal.jsx`, and `SettingsDrawer.jsx`.

### Route, Sub-Tab & Modal Classification

| Category | Desktop Item | Desktop Source (`grace-church-os/src/...`) | Status | Mobile Equivalent (`grace-mobile-app/src/...`) | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Route** | `dashboard` | `App.jsx`, `components/dashboard/MainDashboard.jsx` | **[DONE]** | `activeTab === 'home'` → `pages/1_Overview/OverviewTab.jsx` | Role-adaptive cards via `getDashboardModules`. |
| **Route** | `members` | `App.jsx`, `components/members/MembersDesk.jsx` | **[PARTIAL]** | `activeTab === 'members'` → `pages/2_People/MembersPage.jsx` + `MemberProfileModal.jsx` + `MemberIdCardModal.jsx` | Missing `ExcelDataEngineModal` and `ProfileApprovalQueueModal`. |
| **Route** | `attendance` | `App.jsx`, `components/attendance/AttendanceDesk.jsx` | **[PARTIAL]** | `modals/QuickAttendanceModal.jsx` → `components/mobile/MobileAttendanceCheckIn.jsx` | Supports GPS geofence & QR check-in; lacks dedicated desk page & absentee follow-up. |
| **Sub-Tab** | `attendance` → `scanner` | `AttendanceDesk.jsx` → `AttendanceDeskScanner` | **[PARTIAL]** | `QuickAttendanceModal.jsx` → `MobileAttendanceCheckIn.jsx` | Single-tap/QR check-in modal instead of rapid desk scanner. |
| **Sub-Tab** | `attendance` → `followup` | `AttendanceDesk.jsx` → `AttendanceAnalyticsFollowUp` | **[MISSING]** | — | No absentee care / follow-up desk in Mobile. |
| **Sub-Tab** | `attendance` → `kiosk` | `AttendanceDesk.jsx` → `DynamicAuraKiosk` | **[DESKTOP-ONLY]** | `MobileAttendanceCheckIn.jsx` covers GPS | Kiosk display mode is desktop/tablet-only. |
| **Route** | `visitors` | `App.jsx`, `components/visitors/VisitorsFunnelDesk.jsx` | **[DONE]** | `activeTab === 'visitors'` → `pages/2_People/VisitorsPage.jsx` | 4-stage funnel, leader allocation, member conversion. |
| **Route** | `ministries` | `App.jsx`, `components/ministry/MinistriesHubDesk.jsx` | **[DONE]** | `activeTab === 'ministries'` → `pages/2_People/MinistriesPage.jsx` | All 5 sub-tabs (`fellowships`, `cottage`, `roster`, `attendance`, `ordinances`). |
| **Route** | `prayer` | `App.jsx`, `components/prayer/PrayerWallDesk.jsx` | **[PARTIAL]** | `activeTab === 'prayer'` → `pages/4_Connect/PrayerWallPage.jsx` | Has Prayer Wall & 24/7 Slots; lacks `IndiaPrayerMap` & `NationalPrayerReportModal`. |
| **Route** | `events` | `App.jsx`, `components/events/EventsHub.jsx` | **[PARTIAL]** | `activeTab === 'events'` → `EventsPage.jsx` + `ServicePlansPage.jsx` | `EventsPage` has CRUD + RSVP; `ServicePlansPage` is static; lacks `space_booking`. |
| **Sub-Tab** | `events` → `events` | `EventsHub.jsx` → `EventsHubDesk` | **[DONE]** | `pages/3_ChurchLife/EventsPage.jsx` | Live Supabase `events` sync + member RSVP. |
| **Sub-Tab** | `events` → `roster` | `EventsHub.jsx` → `ServiceRosterDesk` | **[PARTIAL]** | `pages/3_ChurchLife/ServicePlansPage.jsx` | Mobile is read-only static flow; `ServicePlanModal.jsx` is 0 bytes. |
| **Sub-Tab** | `events` → `space_booking` | `EventsHub.jsx` → `SanctuaryEventBookingDesk` | **[MISSING]** | — | No sanctuary space booking desk in Mobile. |
| **Route** | `livestream` | `App.jsx`, `components/media/LiveStreamMediaDesk.jsx` | **[PARTIAL]** | `activeTab === 'livestream'` → `pages/4_Connect/LiveStreamPage.jsx` | Static viewer UI; lacks YouTube/RTMP stream key & broadcast config. |
| **Route** | `finance` | `App.jsx`, `components/finance/FinanceDesk.jsx` | **[PARTIAL]** | `pages/3_ChurchLife/FinancePage.jsx` + `FinanceEntryModal.jsx` + `MemberGivingPortal.jsx` | Has income/expense ledger & giving portal; missing 6 of 8 Desktop finance sub-tabs. |
| **Sub-Tab** | `finance` → `donations`, `expenses` | `FINANCE_SUB_TABS`, `FinanceDesk.jsx` | **[DONE]** | `FinancePage.jsx` + `FinanceEntryModal.jsx` | Syncs `public.finance` & `public.expenses`. |
| **Sub-Tab** | `finance` → `receipts_80g`, `sponsorships` | `Annual80GCertificateModal.jsx`, `PrintableReceiptModal.jsx`, `FinanceDesk.jsx` | **[MISSING]** | — | No 80G certificate generator/printable receipt or sponsorships tab in Mobile. |
| **Sub-Tab** | `finance` → `analytics` | `FinanceAnalyticsTab.jsx` | **[PARTIAL]** | `pages/ReportsAuditPage.jsx` | Summary totals only; no charts. |
| **Sub-Tab** | `finance` → `equipment`, `payroll`, `agm_audit` | `TreasuryAndAssetDesk`, `StaffPayrollDesk`, `AnnualAuditAGMDesk` | **[DESKTOP-ONLY]** | — | Heavy desktop treasury/HR/AGM desks. |
| **Route** | `broadcast` | `App.jsx`, `components/broadcast/BulkBroadcastMessenger.jsx` | **[PARTIAL]** | `activeTab === 'broadcast'` → `pages/4_Connect/BroadcastPage.jsx` | Has Circulars, Header Notice sync, & 7-day Special Wishes; lacks `weekly_dispatch` & bulk multi-recipient composer. |
| **Route** | `community` | `App.jsx` (`case 'community'`), `CommunityHub.jsx` | **[MISSING]** | — *(Mobile has `PollingPage.jsx` under Connect)* | `CommunityHub` absent in Mobile. |
| **Route** | `reports` | `App.jsx`, `components/reports/ReportDashboard.jsx` | **[PARTIAL]** | `pages/ReportsAuditPage.jsx` + `pages/3_ChurchLife/CertificatesPage.jsx` | Lacks CSV export, A4 PDF print preview, `ServiceDigestDesk`, and `ComprehensiveAuditReportsDesk`. |
| **Route** | `settings` | `App.jsx`, `components/settings/SettingsHub.jsx` | **[PARTIAL]** | `SettingsDrawer.jsx` (via `UnifiedSettingsModal.jsx`) + `ChurchSpaceModal.jsx` | Consolidated 6 tabs vs Desktop's 27 sub-tabs. |
| **Sub-Tab** | `settings` → `main_church`, `branches`, `bank_acc`, `language_region`, `support_help` | `SettingsHub.jsx` | **[DONE]** | `MobileHeader.jsx`, `ChurchSpaceModal.jsx`, `SettingsDrawer.jsx`, `HelpSupportPage.jsx` | Campus switching, UPI/bank config, language, and help book present. |
| **Sub-Tab** | `settings` → `users_staff`, `access_control`, `ministry_talents`, `payment_gw`, `theme_display`, `mobile_sync`, `bible_hub`, `advanced_backup_cloud` | `SettingsHub.jsx` | **[PARTIAL]** | `ChurchSpaceModal`, `SettingsDrawer`, `BiblePage`, `TerminalPairingModal`, `WeatherGlassController` | Simplified mobile equivalents; lacks full RBAC matrix, encrypted backup, and full Bible browser. |
| **Sub-Tab** | `settings` → `registration_cfg`, `attendance_cfg`, `giving_cat`, `tax_80g`, `whatsapp_hub` | `SettingsHub.jsx` | **[MISSING]** | — | Admin configuration tabs absent from Mobile `SettingsDrawer`. |
| **Sub-Tab** | `settings` → `license_subscription`, `properties`, `campus_hq`, `safety_policy`, `fin_reports`, `audit`, `service_req`, `vault_drive`, `advanced_cfg` | `SettingsHub.jsx` | **[DESKTOP-ONLY]** | — | Desktop/hardware/trust-vault-only settings. |
| **Header** | `RoleNavSwitcher.jsx` | `components/layout/Header.jsx` | **[DESKTOP-ONLY]** | `MobileHeader.jsx` | No live Super Admin role-impersonation switcher on Mobile. |

### Mobile-Only Routes
- `bible` (`src/pages/4_Connect/BiblePage.jsx`) — Desktop has `bible_hub` inside Settings.
- `polling` (`src/pages/4_Connect/PollingPage.jsx`) — Local-only congregation poll UI.
- `profile` (`src/pages/2_People/UserProfilePage.jsx` + `UserProfileEditModal.jsx`) — Self-service profile & password editor.
- `service_plans` (`src/pages/3_ChurchLife/ServicePlansPage.jsx`) & `certificates` (`src/pages/3_ChurchLife/CertificatesPage.jsx`) — Top-level Connect/Church routes on Mobile, nested on Desktop.

---

## 2. Database Tables, Sub-Tables & Exact Column Parameters

### Critical Schema & Sync Mismatches

| Table | Desktop SQL / Sync (`grace-church-os`) | Mobile Usage (`grace-mobile-app`) | Discrepancy / Risk |
| :--- | :--- | :--- | :--- |
| **`attendance`** | `20261116`: `id` (UUID PK), `member_id`, `member_name`, `campus_id`, `verified_method`, `distance_meters`, `override_logged`, `override_reason`, `timestamp`.<br>`20261119`: `id` (TEXT PK), `date`, `service_type`, `headcount`, `campus`, `raw_payload`, `created_at`.<br>`cloudSyncEngine.js`: `id`, `member_id`, `member_name`, `service_name`, `service_time`, `status`, `record_date`, `raw_payload`, `updated_at`. | `MobileAttendanceCheckIn.jsx` (lines 263–274, 342–352) upserts: `id` (`att-...` string), `member_id`, **`service`**, **`attendance_date`**, **`checked_in_at`**, **`metadata`**. | **CRITICAL:** All 4 Mobile payload columns (`service`, `attendance_date`, `checked_in_at`, `metadata`) do not exist in any Desktop SQL or `cloudSyncEngine.js`. String `att-...` IDs also fail if `id` is `UUID`. |
| **`campuses` vs `branches`** | Desktop SQL (`MASTER_CHURCH_SCHEMA_SQL`) & `cloudSyncEngine.js` use **`branches`**: `id`, `name`, `location`, `pastor_in_charge`, `contact_phone`, `established_date`, `raw_payload`, `created_at`, `updated_at` (+ `code`). | `ChurchSpaceModal.jsx` (lines 136–146) upserts to **`campuses`**: `id`, `name`, `city`, `is_hq`, `pastor_name`, `phone`, `email`, `address`, `service_timings`. | **CRITICAL:** Table `campuses` does not exist in Desktop; column names (`city`, `is_hq`, `pastor_name`, etc.) do not match `branches`. |
| **`staff_access` vs `staff`** | Desktop SQL (`20261119`) uses **`staff`**: `id` (UUID), `auth_user_id`, `name`, `email`, `username`, `phone`, `role`, `department`, `campus`, `status`, `password_hash`, `password_salt`, `raw_payload`, `created_at`, `updated_at`. | `ChurchSpaceModal.jsx` (lines 181–188) upserts to **`staff_access`**: `id`, `name`, `contact`, `campus`, `role`, `categories`. | **CRITICAL:** Table `staff_access` and columns `contact`, `categories` do not exist in Desktop. |
| **`profiles` & `families`** | Neither table exists in Desktop `migrations/`, `MASTER_CHURCH_SCHEMA_SQL`, or `cloudSyncEngine.js`. | `UserProfileEditModal.jsx` (line 85) & `UserProfilePage.jsx` (line 133) upsert **`profiles`**; `UserProfilePage.jsx` (line 208) upserts **`families`**. | **CRITICAL:** Both tables are absent from Desktop schema and Desktop sync. |
| **`members`** | SQL + `MASTER_CHURCH_SCHEMA_SQL`: `id`, `name`, `phone`, `email`, `campus`, `status`, `raw_payload`, `created_at`, `updated_at`, `latitude`, `longitude`, `gps_coordinates` (`TEXT`), `maps_url`, `family_id`, `family_name`, `household_role`, `gender`, `date_of_birth`, `age`, `blood_group`, `area`, `address`, `is_baptized`, `baptism_date`, `is_anointed`, `holy_spirit_baptism_date`, `wedding_anniversary`, `ministry_talents` (`TEXT[]`).<br>`cloudSyncEngine.js` also sends `head_name`, `house_id`. | `schemaSanitizer.js`, `memberService.js`, `syncEngine.js` match `cloudSyncEngine.js` **including `head_name` & `house_id`**. | **HIGH:**<br>1. `head_name` & `house_id` are sent by both apps' JS but missing from Desktop SQL (`PGRST204` risk).<br>2. `useVaultStorage.js` (lines 129–147) bypasses `sanitizeMemberPayload` and stringifies `raw_payload` into `JSONB`.<br>3. `UserProfilePage.jsx` (lines 91, 204) reads non-existent `ministry_role` and passes `gps_coordinates` as an object `{ latitude, longitude }` into a `TEXT` column. |
| **`visitors`** | SQL + `cloudSyncEngine.js`: `id`, `name`, `phone`, `area`, `latitude`, `longitude`, `gps_coordinates`, `maps_url`, `pipeline_stage`, `call_notes`, `home_visit_date`, `assigned_leader`, `is_converted`, `converted_member_id` (FK → `members.id`), `converted_at`, `raw_payload`, `updated_at`. | `syncEngine.js` (`visitorToRow`, lines 271–297) matches Desktop `cloudSyncEngine.js`. | **MEDIUM:** `converted_member_id` FK requires `members` upsert to finish before `visitors` upsert. Also `20261119` default `'1st Visit'` conflicts with `20261101` `CHECK` constraint `'1ST_VISIT'`. |
| **`finance`** | `cloudSyncEngine.js`: `id`, `donor_name`, `donor_phone`, `member_id`, `category`, `amount`, `payment_mode`, `transaction_reference`, `status`, `receipt_no`, `campus`, `record_date`, `raw_payload`, `updated_at`. | `App.jsx` (lines 643–659) & `FinancePage.jsx` match `cloudSyncEngine.js` 1:1. | **MEDIUM (Desktop SQL drift):** If DB was provisioned only from `migrations/` (without `MASTER_CHURCH_SCHEMA_SQL`), `payment_mode`, `receipt_no`, `campus`, `record_date`, `updated_at` are missing and `type NOT NULL` fails. |
| **`expenses`** | `cloudSyncEngine.js`: `id`, `category`, `amount`, `record_date`, `raw_payload`, `updated_at`. | `App.jsx` (lines 629–642) & `FinancePage.jsx` match `cloudSyncEngine.js` 1:1. | **LOW:** Missing migration file in `supabase/migrations/` (only in `MASTER_CHURCH_SCHEMA_SQL`). |
| **`finance_donations`** | `20261116_realtime_church_config.sql`: `id` (UUID), `member_id`, `member_name`, `member_phone`, `amount`, `category_id`, `payment_mode`, `transaction_ref`, `verification_status`, `receipt_number`, `verified_by`, `verified_at`, `created_at`. *(Not synced by Desktop `cloudSyncEngine.js`.)* | `MobileGivingPortal.jsx` (lines 245–258) matches `20261116`.<br>`ReportsAuditPage.jsx` (lines 51, 76) reads `d.donor_name`. | **HIGH:**<br>1. `ReportsAuditPage.jsx` filters on `d.donor_name` instead of `d.member_name`.<br>2. Desktop `cloudSyncEngine.js` does not pull `finance_donations`. |
| **`prayers` & `prayer_chain_slots`** | `20261105_prayers_and_chain_slots.sql` + `sync_prayer` / `sync_prayer_slot` RPCs. | `PrayerWallPage.jsx` uses `sync_prayer` and `sync_prayer_slot` RPCs with matching columns. | **ALIGNED** (Legacy `prayer_requests` table in `20261104` is unused by both apps). |
| **`cottage_area_circuits`** | `20261103_cottage_area_circuits.sql`: `id`, `scheduled_date`, `time_slot`, `area_name`, `host_family_id`, `host_family_name`, `assigned_leader`, `target_family_ids`, `summary_notes`, `coverage_percentage`, `status`, `created_at`, `updated_at`. | `MinistriesPage.jsx` (lines 102, 141–154, 544) queries & upserts matching columns. | **ALIGNED** (`pastoral_visits` table remains Desktop-only). |
| **`events`** | `cloudSyncEngine.js`: `id`, `title`, `category`, `record_date`, `venue`, `raw_payload`, `updated_at`. *(No SQL DDL in `migrations/` or `MASTER_CHURCH_SCHEMA_SQL`.)* | `EventsPage.jsx` (lines 125, 142–158) matches `cloudSyncEngine.js` 1:1. | **MEDIUM:** JS payloads match, but Desktop lacks SQL migration DDL for `events`. |
| **`church_settings`** | `20261116_realtime_church_config.sql` + `settingsSyncEngine.js` use **`church_settings`** (9 columns). `MASTER_CHURCH_SCHEMA_SQL` calls it **`church_config`**. | `settingsSyncEngine.js` uses **`church_settings`** with exact 9 columns. | **LOW:** Both apps' `settingsSyncEngine.js` match `20261116`; `MASTER_CHURCH_SCHEMA_SQL` has stale `church_config` name. |

*Note: Desktop-only tables (`lease_vault`, `main_church`, `audit_logs`, `ephemeral_pair_codes`, `pastoral_visits`, `prayer_requests`) have no Mobile usage. Neither app currently syncs `service_plans`, `ministries`, or `staff_roles` tables.*

---

## 3. Feature & Sub-Module Deep Comparison

1. **Overview / Dashboard (`MainDashboard.jsx` vs `OverviewTab.jsx`)**
   - **Mobile Strengths:** Role-adaptive dashboard modules (`showExecutiveMetrics`, `showTreasuryCard`, `showAdminDesk`, `showMinistryDesk`, `showWorshipDesk`, `showMemberPortal`), dynamic header marquee (`MobileHeader.jsx` + `graceos_custom_notice`).
   - **Gaps:** All counters in `OverviewTab.jsx` except `liveCheckins` are static hardcoded numbers (`428` Active Souls, `9` Pastoral Care Visits, `18` New Souls, `₹2,48,500` Net Liquid Balance, `24` assigned families / `92%` rate). `TickerNotice.jsx` and `GraceCompanionHome.jsx` contain hardcoded/prototype content, and `ExecutiveSummaryRow` (live 4-stage visitor counts, priority care alerts, multi-branch treasury breakdown) is missing.

2. **People & Families (`MembersDesk.jsx` vs `MembersPage.jsx`)**
   - **Mobile Parity:** Household accordion, head + sub-member CRUD (`MemberProfileModal.jsx`), QR `MemberIdCardModal.jsx`, Supabase Realtime + `bidirectionalSyncMembers`.
   - **Gaps:** Missing `LocationCaptureFields` / `LocationNavigationButton` (GPS capture/navigation UI), `ExcelDataEngineModal` (Excel import/export), `ProfileApprovalQueueModal`, and 3-axis filtering (`Youth 13–30`, `Children ≤12`, `Not Anointed`, `Volunteer`, `Sunday School Teacher`).

3. **Visitors & Pastoral Care (`VisitorsFunnelDesk.jsx` / `VisitorsHub.jsx` vs `VisitorsPage.jsx`)**
   - **Mobile Parity:** Full 4-stage funnel (`1ST_VISIT` → `LEADER_CALLED` → `HOME_VISITED` → `CONVERTED`), search, stage pills, WhatsApp welcome, leader assignment, member conversion.
   - **Gaps:** Missing GPS capture/navigation UI, post-registration Care Update Modal (`call_notes`, `home_visit_date`, `serviceAttended`, `prayerRequest`), duplicate name/phone check + atomic local rollback on failed conversion, and dynamic leader list (hardcoded 4 `CARE_LEADERS`).

4. **Ministries, Cottage Circuits & Prayer Chain (`MinistriesHubDesk` / `PrayerWallDesk` vs `MinistriesPage` / `PrayerWallPage`)**
   - **Mobile Parity:** Live `cottage_area_circuits` sync + schedule + Google Maps + call/WhatsApp; live 24-hour `prayer_chain_slots` + `sync_prayer` Prayer Wall; Kids security pass checkout.
   - **Gaps:** Cottage Circuits lacks per-family visit checklist (`target_family_ids` toggle) and `SCHEDULE`/`HISTORY` views; Youth, Women, Men, Sunday Roster, and Baptism Ordinances in `MinistriesPage.jsx` are static arrays with no CRUD; no Fellowship Attendance tab; Prayer Wall lacks `IndiaPrayerMap` and `NationalPrayerReportModal`.

5. **Finance & Treasury (`FinanceDesk.jsx` vs `FinancePage.jsx` + `ReportsAuditPage.jsx`)**
   - **Mobile Parity:** Live `finance` & `expenses` sync, Net Liquid Reserves / Inflow / Outflow cards, `FinanceEntryModal.jsx`, `MobileGivingPortal.jsx`.
   - **Gaps:** Missing `Annual80GCertificateModal` & `PrintableReceiptModal`, campus-wise treasury breakdown, Finance Analytics charts, Sponsorships/Pledges, and `AuditTrailViewerDesk` (mutation audit logs).

6. **Events & Service Plans (`EventsHub.jsx` vs `EventsPage.jsx` + `ServicePlansPage.jsx`)**
   - **Mobile Parity:** `EventsPage.jsx` syncs `public.events`, supports role-gated creation, and adds member RSVP (`rsvp_ids`).
   - **Gaps:** Missing `SanctuaryEventBookingDesk` (`space_booking`). `ServicePlansPage.jsx` is 100% static/hardcoded and `components/modals/ServicePlanModal.jsx` is an empty 0-byte file.

7. **Connect & Broadcast Hub (`CommunicationHub` / `LiveStreamMediaDesk` / `BibleHubTab` vs `BroadcastPage` / `LiveStreamPage` / `BiblePage` / `PollingPage`)**
   - **Mobile Parity:** `BroadcastPage.jsx` computes 7-day Birthdays & Anniversaries from live members, supports English/Tamil wish templates, 1-tap WhatsApp/SMS, per-year `Sent` tracking, and syncs the Header `NOTICE` ticker.
   - **Gaps:** `LiveStreamPage.jsx` is mocked (`alert("Connecting...")`), `BiblePage.jsx` is static (Genesis 1:1–3 only), `PollingPage.jsx` is localStorage-only, and `BroadcastPage.jsx` lacks bulk multi-recipient campaign dispatch (`BulkBroadcastMessenger`) and `WeeklyBroadcastDispatchDesk`.

8. **Settings, Vault & RBAC (`SettingsHub.jsx` vs `SettingsDrawer.jsx` + `ChurchSpaceModal.jsx`)**
   - **Mobile Parity:** 16 roles & permission guards (`accessControl.js`), 7-table Schema Health Scanner (`SettingsDrawer.jsx`), real-time `church_settings` sync, QR terminal pairing.
   - **Gaps:** `i18n/translations.js` only translates `en` and `ta` (`hi` & `es` fall back to English in module content); `handleExportBackup` in `SettingsDrawer.jsx` exports only `churchSettings` and record counts (not actual member/visitor/finance records); missing `AccessControlTab` matrix editor, `GeofenceConfigTab`, `AttendanceConfigTab`, and encrypted vault backup.

---

## 4. Prioritized Mobile Completion Roadmap

### Phase 1: Critical Sync & Schema Fixes *(Remaining Gaps)*
- [ ] **Fix `attendance` Schema Parity (`MobileAttendanceCheckIn.jsx`):** Replace `service`, `attendance_date`, `checked_in_at`, `metadata` and `att-...` IDs with Desktop/SQL-aligned columns (`id` UUID or `record_date`, `service_name`, `status`, `campus_id`, `verified_method`, `distance_meters`, `override_logged`, `override_reason`, `raw_payload`, `updated_at`) and add a matching SQL migration/unique constraint if needed.
- [ ] **Align `branches` & `staff` Tables (`ChurchSpaceModal.jsx`):** Switch `.from('campuses')` → `.from('branches')` and `.from('staff_access')` → `.from('staff')` with Desktop-compatible column mapping.
- [ ] **Resolve `profiles` / `families` & `members` Sanitizer Drift:**
  - Route `useVaultStorage.js` member writes through `sanitizeMemberPayload` (avoiding `JSON.stringify(item)` on `JSONB`).
  - Fix `UserProfilePage.jsx` (`gps_coordinates` serialized as string, remove `ministry_role`, map profile edits to `members` or add `profiles`/`families` SQL migrations on Desktop).
  - Add `head_name` and `house_id` to Desktop `MASTER_CHURCH_SCHEMA_SQL` / migration (or strip them in both sanitizers) and create a SQL migration for `events` & `expenses`.
- [ ] **Fix `finance_donations` Field Name (`ReportsAuditPage.jsx`):** Change `d.donor_name` filter to `d.member_name` (and sync `finance_donations` in Desktop `cloudSyncEngine.js`).

### Phase 2: Missing High-Value Mobile Features *(Remaining Gaps)*
- [ ] **Hydrate `OverviewTab.jsx` with Live Vault/Supabase Metrics:** Replace hardcoded `428` / `9` / `18` / `₹2,48,500` / `24` counters with live counts from `members`, `visitors`, `finance`, `expenses`, and `cottage_area_circuits`.
- [ ] **Complete `ServicePlansPage.jsx` & `ServicePlanModal.jsx`:** Implement real worship order, song/key roster, and volunteer duty CRUD backed by `localStorage` + Supabase (`service_plans` or `events` `raw_payload`).
- [ ] **Add `80G` Printable/WhatsApp Receipt Dispatch & Campus Reserves (`FinancePage.jsx`):** Port `PrintableReceiptModal` / `Annual80GCertificateModal` summary and campus-wise net reserve breakdown.
- [ ] **Upgrade `MinistriesPage.jsx` Sub-Tabs & Cottage Family Checklist:** Add persistent CRUD to Youth/Women/Roster/Ordinances, add Fellowship Attendance tab, and add per-family checklist toggles inside `cottage_area_circuits`.
- [ ] **Visitor Care Update Modal & Atomic Conversion Guard (`VisitorsPage.jsx`):** Add post-registration Care Notes/Home Visit Date editor, GPS capture/navigation, and duplicate check + rollback on member conversion.
- [ ] **Wire `LiveStreamPage.jsx`, `BiblePage.jsx` & `PollingPage.jsx`:** Connect YouTube/RTMP URL config from `church_settings`, expand Bible chapter/book selector, and sync polls via Supabase.

### Phase 3: UI/UX Polish & APK Readiness *(Verification & Release)*
- [x] **Edge-to-Edge Safe Areas & Dark StatusBar:** Configured `env(safe-area-inset-top/bottom)`, `#0a0d14` background, invisible scrollbars, and `@capacitor/status-bar` dark styling.
- [x] **Android Hardware Back-Button Navigation:** Wired layered `@capacitor/app` `backButton` listener (Overlays → `home` → `exitApp()`).
- [x] **Touch Ergonomics & Modal Centering:** Added `touch-manipulation`, centered `MemberProfileModal`, and verified zero quoted numeric JSX props.
- [ ] **Complete `hi` & `es` Locale Keys in `src/i18n/translations.js` + Full JSON Vault Export:** Ensure Hindi/Spanish work across all pages and `Export Backup` includes actual vault records.
- [ ] **Restore JDK 21 & Build Android Debug APK:** Reinstall Eclipse Adoptium JDK 21 (`bin\java.exe`) and run `.\gradlew.bat assembleDebug --no-daemon` to generate `app-debug.apk`.
