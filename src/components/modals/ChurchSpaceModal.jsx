// src/components/modals/ChurchSpaceModal.jsx
import { useState, useEffect } from 'react';
import {
  Building2, HeartHandshake, BookOpen, Flame,
  Sparkles, Shield, Check, Plus, X, ChevronDown, MapPin,
  Info, ShieldCheck, Phone, Mail, Clock, Edit3, UserPlus,
  QrCode, Copy, Share2
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { ROLES } from '../../utils/accessControl';
import { getSupabase } from '../../utils/supabaseClient';
import { getCachedChurchSettings, saveChurchSettings } from '../../utils/settingsSyncEngine';
import {
  getActiveChurchConnection,
  buildChurchJoinToken,
  saveStaffInviteCode,
  getStaffInviteCodes
} from '../../lib/supabase';
import { getMobileLicenseState, getLicenseStatusLabel } from '../../utils/mobileLicenseManager';

const INITIAL_STAFF = [
  { id: 'st-1', name: 'Pastor Raja S', email: 'pastor.lead@graceos.org', campus: 'Grace Central Cathedral', role: ROLES.SUPER_ADMIN, categories: ['Executive', 'Finance', 'Pastoral Care'] },
  { id: 'st-2', name: 'Rev. Mohan K', email: 'mohan@graceos.org', campus: 'North Campus Sanctuary', role: ROLES.PASTOR, categories: ['Pastoral Care', 'Sunday School'] },
  { id: 'st-3', name: 'Bro. Samuel', email: 'finance@graceos.org', campus: 'Grace Central Cathedral', role: ROLES.FINANCE_OFFICER, categories: ['Finance'] },
  { id: 'st-4', name: 'Sis. Lydia', email: 'lydia@graceos.org', campus: 'Grace Central Cathedral', role: ROLES.ADMIN_STAFF, categories: ['Members', 'Visitors'] }
];

const CATEGORY_OPTIONS = ['Executive', 'Pastoral Care', 'Finance', 'Members', 'Visitors', 'Worship & Media', 'Sunday School', 'Youth'];

export default function ChurchSpaceModal({
  isOpen,
  onClose,
  theme,
  branches = [],
  selectedBranch,
  onSelectBranch,
  onCreateBranch,
  onCampusesChange,
  onOpenCareQueue,
  initialSection = 'info',
  role = ROLES.MEMBER
}) {
  const [expandedItem, setExpandedItem] = useState(initialSection);
  const [wasOpen, setWasOpen] = useState(isOpen);

  if (isOpen && !wasOpen) {
    setWasOpen(true);
    setExpandedItem(initialSection || 'info');
  } else if (!isOpen && wasOpen) {
    setWasOpen(false);
  }

  const defaultCampuses = branches && branches.length > 0 ? branches : [
    { id: 'hq', name: 'Grace Central Cathedral', code: 'GCC-MAIN', city: 'Koduvai', isHQ: true, pastorName: 'Pastor Raja S', phone: '+91 84280 44555', email: 'info@graceos.org', address: 'Main Road, Koduvai, Tiruppur', timings: 'Sun 08:30 AM & 10:30 AM' },
    { id: 'b1', name: 'North Campus Sanctuary', code: 'GCC-NC', city: 'North Campus', isHQ: false, pastorName: 'Rev. Mohan K', phone: '+91 98401 22334', email: 'north@graceos.org', address: 'Avinashi Road, North Campus', timings: 'Sun 09:30 AM' },
    { id: 'b2', name: 'Grace Fellowship Center', code: 'GCC-GF', city: 'Koduvai', isHQ: false, pastorName: 'Bro. Caleb', phone: '+91 98401 55667', email: 'fellowship@graceos.org', address: 'West Extension, Koduvai', timings: 'Sun 06:00 PM' }
  ];

  const activeCampus = defaultCampuses.find(c => c.id === selectedBranch?.id) || defaultCampuses.find(c => c.isHQ) || defaultCampuses[0];
  const canEditChurch = [ROLES.SUPER_ADMIN, ROLES.SENIOR_PASTOR, ROLES.PASTOR, ROLES.ADMIN_STAFF].includes(role);

  // Church Information Edit Mode
  const [isEditingChurch, setIsEditingChurch] = useState(false);
  const cachedSettings = getCachedChurchSettings();
  const [churchForm, setChurchForm] = useState(() => ({
    name: activeCampus?.name || '',
    isHQ: Boolean(activeCampus?.isHQ),
    pastorName: activeCampus?.pastorName || 'Pastor Raja S',
    phone: activeCampus?.phone || '+91 84280 44555',
    email: activeCampus?.email || 'info@graceos.org',
    address: activeCampus?.address || 'Main Road, Koduvai, Tiruppur',
    timings: activeCampus?.timings || 'Sun 08:30 AM & 10:30 AM',
    upiVpa: cachedSettings?.upi_vpa || '',
    payeeName: cachedSettings?.bank_details?.payeeName || activeCampus?.name || 'Grace Central Cathedral',
    accountName: cachedSettings?.bank_details?.accountName || '',
    bankName: cachedSettings?.bank_details?.bankName || '',
    accountNumber: cachedSettings?.bank_details?.accountNumber || '',
    ifsc: cachedSettings?.bank_details?.ifsc || '',
    branchName: cachedSettings?.bank_details?.branchName || '',
    youtubeUrl: cachedSettings?.bank_details?.social_links?.youtubeUrl || '',
    instagramUrl: cachedSettings?.bank_details?.social_links?.instagramUrl || '',
    facebookUrl: cachedSettings?.bank_details?.social_links?.facebookUrl || '',
    whatsappContact: cachedSettings?.bank_details?.social_links?.whatsappContact || '',
    websiteUrl: cachedSettings?.bank_details?.social_links?.websiteUrl || ''
  }));
  const [churchSaveMsg, setChurchSaveMsg] = useState('');

  // User Access / Staff Onboarding state
  const [staffList, setStaffList] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('graceos_staff_roster') || 'null');
      return Array.isArray(saved) && saved.length ? saved : INITIAL_STAFF;
    } catch {
      return INITIAL_STAFF;
    }
  });
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [staffForm, setStaffForm] = useState({
    name: '',
    contact: '',
    campus: activeCampus?.name || 'Grace Central Cathedral',
    role: ROLES.AREA_LEADER,
    categories: ['Pastoral Care']
  });
  const [staffInviteRole, setStaffInviteRole] = useState(ROLES.AREA_LEADER);
  const [staffInviteBranch, setStaffInviteBranch] = useState(selectedBranch?.id || 'HQ');
  const [staffInvites, setStaffInvites] = useState(getStaffInviteCodes);
  const [copiedJoin, setCopiedJoin] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const churchConn = getActiveChurchConnection();
  const licenseState = getMobileLicenseState();
  const displayChurchCode = churchConn.churchCode || activeCampus?.code || 'GRACE-7429';
  const churchJoinToken = buildChurchJoinToken({
    url: churchConn.url,
    anonKey: churchConn.anonKey,
    churchCode: displayChurchCode,
    churchName: activeCampus?.name || churchConn.churchName || 'Grace Central Cathedral',
    branchId: activeCampus?.id || 'HQ',
    licenseTier: licenseState?.planTier || churchConn.licenseTier || 'MOBILE_ONLY'
  });

  const handleGenerateInviteCode = () => {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const branchObj = defaultCampuses.find((c) => c.id === staffInviteBranch) || activeCampus;
    const saved = saveStaffInviteCode({
      code,
      role: staffInviteRole,
      branchId: branchObj?.id || 'HQ',
      branchName: branchObj?.name || 'Grace Central Cathedral'
    });
    if (saved) {
      setStaffInvites(getStaffInviteCodes());
      const client = getSupabase();
      if (client) {
        client
          .from('staff')
          .upsert({
            id: `INV-${code}`,
            name: `Invited ${staffInviteRole}`,
            username: code,
            role: staffInviteRole,
            campus: branchObj?.name || 'Grace Central Cathedral',
            status: 'Invited',
            raw_payload: saved,
            updated_at: new Date().toISOString()
          })
          .catch(() => {});
      }
    }
  };

  const canManageStaff = [ROLES.SUPER_ADMIN, ROLES.SENIOR_PASTOR].includes(role);

  const toggleItem = (id) => {
    setExpandedItem((prev) => (prev === id ? null : id));
  };

  const handleOpenEditChurch = () => {
    const latest = getCachedChurchSettings();
    setChurchForm({
      name: activeCampus?.name || '',
      isHQ: Boolean(activeCampus?.isHQ),
      pastorName: activeCampus?.pastorName || 'Pastor Raja S',
      phone: activeCampus?.phone || '+91 84280 44555',
      email: activeCampus?.email || 'info@graceos.org',
      address: activeCampus?.address || 'Main Road, Koduvai, Tiruppur',
      timings: activeCampus?.timings || 'Sun 08:30 AM & 10:30 AM',
      upiVpa: latest?.upi_vpa || '',
      payeeName: latest?.bank_details?.payeeName || activeCampus?.name || 'Grace Central Cathedral',
      accountName: latest?.bank_details?.accountName || '',
      bankName: latest?.bank_details?.bankName || '',
      accountNumber: latest?.bank_details?.accountNumber || '',
      ifsc: latest?.bank_details?.ifsc || '',
      branchName: latest?.bank_details?.branchName || '',
      youtubeUrl: latest?.bank_details?.social_links?.youtubeUrl || '',
      instagramUrl: latest?.bank_details?.social_links?.instagramUrl || '',
      facebookUrl: latest?.bank_details?.social_links?.facebookUrl || '',
      whatsappContact: latest?.bank_details?.social_links?.whatsappContact || '',
      websiteUrl: latest?.bank_details?.social_links?.websiteUrl || ''
    });
    setIsEditingChurch(true);
    setChurchSaveMsg('');
  };

  const handleSaveChurchDetails = async (e) => {
    e.preventDefault();
    const updatedCampus = {
      ...activeCampus,
      name: churchForm.name.trim() || activeCampus.name,
      isHQ: Boolean(churchForm.isHQ),
      pastorName: churchForm.pastorName.trim(),
      phone: churchForm.phone.trim(),
      email: churchForm.email.trim(),
      address: churchForm.address.trim(),
      timings: churchForm.timings.trim()
    };
    const nextList = defaultCampuses.map(c => c.id === activeCampus.id ? updatedCampus : c);
    onCampusesChange?.(nextList);
    onSelectBranch?.(updatedCampus);

    const cleanUpi = churchForm.upiVpa.trim();
    if (cleanUpi) {
      try {
        localStorage.setItem('grace_church_upi_vpa', cleanUpi);
      } catch {
        // ignore
      }
    }

    const socialLinks = {
      youtubeUrl: churchForm.youtubeUrl.trim(),
      instagramUrl: churchForm.instagramUrl.trim(),
      facebookUrl: churchForm.facebookUrl.trim(),
      whatsappContact: churchForm.whatsappContact.trim(),
      websiteUrl: churchForm.websiteUrl.trim()
    };

    await saveChurchSettings({
      church_name: updatedCampus.name,
      upi_vpa: cleanUpi,
      bank_details: {
        payeeName: churchForm.payeeName.trim() || updatedCampus.name,
        accountName: churchForm.accountName.trim(),
        bankName: churchForm.bankName.trim(),
        accountNumber: churchForm.accountNumber.trim(),
        ifsc: churchForm.ifsc.trim().toUpperCase(),
        branchName: churchForm.branchName.trim(),
        social_links: socialLinks
      },
      geofence_config: { campus_name: updatedCampus.name }
    });

    const client = getSupabase();
    if (client) {
      client.from('branches').upsert({
        id: updatedCampus.id,
        code: updatedCampus.code || updatedCampus.id,
        name: updatedCampus.name,
        location: updatedCampus.city || updatedCampus.address || '',
        raw_payload: updatedCampus,
        updated_at: new Date().toISOString()
      }).catch(() => {});
    }

    setIsEditingChurch(false);
    setChurchSaveMsg('Campus details updated!');
    setTimeout(() => setChurchSaveMsg(''), 2500);
  };

  const handleToggleStaffCategory = (cat) => {
    setStaffForm(prev => ({
      ...prev,
      categories: prev.categories.includes(cat)
        ? prev.categories.filter(c => c !== cat)
        : [...prev.categories, cat]
    }));
  };

  const handleAddStaffMember = async (e) => {
    e.preventDefault();
    if (!staffForm.name.trim() || !staffForm.contact.trim()) return;
    const newStaff = {
      id: `st-${Date.now()}`,
      name: staffForm.name.trim(),
      email: staffForm.contact.trim(),
      campus: staffForm.campus,
      role: staffForm.role,
      categories: staffForm.categories,
      active: true
    };
    const nextStaff = [newStaff, ...staffList];
    setStaffList(nextStaff);
    localStorage.setItem('graceos_staff_roster', JSON.stringify(nextStaff));

    const client = getSupabase();
    if (client) {
      client.from('staff').upsert({
        id: newStaff.id,
        name: newStaff.name,
        email: newStaff.email,
        phone: '',
        role: newStaff.role,
        campus: newStaff.campus,
        status: 'Active',
        raw_payload: newStaff,
        updated_at: new Date().toISOString()
      }).catch(() => {});
    }

    setStaffForm({
      name: '',
      contact: '',
      campus: activeCampus?.name || 'Grace Central Cathedral',
      role: ROLES.AREA_LEADER,
      categories: ['Pastoral Care']
    });
    setShowAddStaff(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md select-none">
      <button
        type="button"
        aria-label="Close church hub"
        className="fixed inset-0 cursor-default"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Church Space Hub"
        className="relative z-10 w-full max-w-md max-h-[85vh] flex flex-col rounded-3xl bg-[#10141e]/95 border border-white/15 shadow-[0_25px_60px_rgba(0,0,0,0.9)] overflow-hidden text-white animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Fixed Header */}
        <div className="shrink-0 flex items-center justify-between px-5 pt-4 pb-3 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center font-black text-slate-950 text-xs shadow-lg shrink-0"
              style={{ background: theme?.accent || '#06b6d4' }}
            >
              {activeCampus?.code?.slice(0, 2) || 'GC'}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-black tracking-tight leading-tight truncate">{activeCampus?.name}</h2>
              <span className={`inline-block mt-0.5 text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${
                activeCampus?.isHQ
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                  : 'bg-cyan-500/20 text-cyan-300 border-cyan-400/30'
              }`}>
                {activeCampus?.isHQ ? 'Main Church (HQ)' : 'Branch Church'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-5 space-y-4">

          {/* 1. CHURCH & MINISTRIES */}
          <div className="space-y-2">
            <span className="text-[10px] font-mono tracking-wider text-slate-400 uppercase px-1 block">
              Church &amp; Administration
            </span>

            {/* A. Church Information (Dedicated Campus Profile — NOT User Profile) */}
            <div className="rounded-2xl border border-white/15 bg-white/[0.04] overflow-hidden">
              <div
                onClick={() => toggleItem('info')}
                className="flex items-center justify-between p-3 cursor-pointer hover:bg-white/[0.08] transition"
              >
                <div className="flex items-center gap-2.5 font-bold text-xs">
                  <Info size={15} className="text-cyan-400" />
                  <span>Church Information</span>
                </div>
                <ChevronDown size={14} className={`opacity-70 transition-transform ${expandedItem === 'info' ? 'rotate-180' : ''}`} />
              </div>

              {expandedItem === 'info' && (
                <div className="px-3.5 pb-3.5 pt-2 border-t border-white/10 text-xs space-y-2.5 bg-black/20">
                  {!isEditingChurch ? (
                    <>
                      <div className="flex items-center justify-between">
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase border ${
                          activeCampus?.isHQ
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                            : 'bg-cyan-500/20 text-cyan-300 border-cyan-400/30'
                        }`}>
                          {activeCampus?.isHQ ? 'Main Church (HQ)' : 'Branch Church'}
                        </span>
                        {canEditChurch && (
                          <button
                            type="button"
                            onClick={handleOpenEditChurch}
                            className="flex items-center gap-1 text-[10px] font-bold text-cyan-400 hover:text-cyan-300 cursor-pointer"
                          >
                            <Edit3 size={11} /> Edit Church Details
                          </button>
                        )}
                      </div>

                      <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 space-y-1.5 text-[11px]">
                        <div className="font-bold text-white">
                          Campus In-Charge: {activeCampus?.pastorName || 'Pastor Raja S'}
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-300">
                          <Phone size={11} className="text-emerald-400 shrink-0" />
                          <span>{activeCampus?.phone || '+91 84280 44555'}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-300">
                          <Mail size={11} className="text-cyan-400 shrink-0" />
                          <span>{activeCampus?.email || 'info@graceos.org'}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-300">
                          <MapPin size={11} className="text-rose-400 shrink-0" />
                          <span>{activeCampus?.address || 'Main Road, Koduvai, Tiruppur'}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-amber-300 font-semibold">
                          <Clock size={11} className="shrink-0" />
                          <span>{activeCampus?.timings || 'Sun 08:30 AM & 10:30 AM'}</span>
                        </div>
                      </div>
                      {churchSaveMsg && <p className="text-[10px] font-bold text-emerald-400">{churchSaveMsg}</p>}

                      {/* Share Church Join QR & Code Card */}
                      <div className="p-3 rounded-xl bg-white/[0.04] border border-cyan-500/25 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-black uppercase tracking-wider text-cyan-300 flex items-center gap-1">
                            <QrCode size={12} /> Church Join QR &amp; Code
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[9px] font-black text-emerald-300">
                            {getLicenseStatusLabel(licenseState)}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="p-1.5 rounded-xl bg-white shrink-0">
                            <QRCodeSVG value={churchJoinToken} size={76} />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div>
                              <span className="text-[9px] uppercase text-slate-400 block">Church Code</span>
                              <strong className="text-sm font-black font-mono text-white tracking-wider">
                                {displayChurchCode}
                              </strong>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const shareText = `Join ${activeCampus?.name || 'our church'} on GraceOS Mobile!\nChurch Code: ${displayChurchCode}\nToken: ${churchJoinToken}`;
                                if (navigator.share) {
                                  navigator.share({ title: 'Join Church on GraceOS', text: shareText }).catch(() => {});
                                } else {
                                  navigator.clipboard?.writeText(churchJoinToken).catch(() => {});
                                }
                                setCopiedJoin(true);
                                setTimeout(() => setCopiedJoin(false), 2000);
                              }}
                              className="w-full py-1.5 px-2.5 rounded-xl bg-cyan-500/20 border border-cyan-400/30 text-cyan-200 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                            >
                              {copiedJoin ? <Check size={11} /> : <Share2 size={11} />}
                              <span>{copiedJoin ? 'Copied Invite!' : 'Share Invite Link / Copy Code'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <form onSubmit={handleSaveChurchDetails} className="space-y-2">
                      <input
                        type="text"
                        required
                        value={churchForm.name}
                        onChange={(e) => setChurchForm({ ...churchForm, name: e.target.value })}
                        placeholder="Campus Name"
                        className="w-full px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                      />
                      <select
                        value={churchForm.isHQ ? 'HQ' : 'BRANCH'}
                        onChange={(e) => setChurchForm({ ...churchForm, isHQ: e.target.value === 'HQ' })}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-slate-900 border border-white/15 text-xs text-white"
                      >
                        <option value="HQ">Main Church (HQ)</option>
                        <option value="BRANCH">Branch Church</option>
                      </select>
                      <input
                        type="text"
                        value={churchForm.pastorName}
                        onChange={(e) => setChurchForm({ ...churchForm, pastorName: e.target.value })}
                        placeholder="Senior Pastor / Campus In-Charge"
                        className="w-full px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={churchForm.phone}
                          onChange={(e) => setChurchForm({ ...churchForm, phone: e.target.value })}
                          placeholder="Contact Phone"
                          className="w-full px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                        />
                        <input
                          type="email"
                          value={churchForm.email}
                          onChange={(e) => setChurchForm({ ...churchForm, email: e.target.value })}
                          placeholder="Contact Email"
                          className="w-full px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                        />
                      </div>
                      <input
                        type="text"
                        value={churchForm.address}
                        onChange={(e) => setChurchForm({ ...churchForm, address: e.target.value })}
                        placeholder="Street Address"
                        className="w-full px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={churchForm.timings}
                        onChange={(e) => setChurchForm({ ...churchForm, timings: e.target.value })}
                        placeholder="Sunday Service Timings"
                        className="w-full px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                      />

                      <div className="pt-2 border-t border-white/10 space-y-1.5">
                        <span className="text-[9px] font-black uppercase text-emerald-300 block">
                          Official Church UPI &amp; Bank Account
                        </span>
                        <div className="grid grid-cols-2 gap-1.5">
                          <input
                            type="text"
                            value={churchForm.upiVpa}
                            onChange={(e) => setChurchForm({ ...churchForm, upiVpa: e.target.value })}
                            placeholder="UPI ID (church@okicici)"
                            className="w-full px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/15 text-xs font-mono text-cyan-300"
                          />
                          <input
                            type="text"
                            value={churchForm.payeeName}
                            onChange={(e) => setChurchForm({ ...churchForm, payeeName: e.target.value })}
                            placeholder="Payee Display Name"
                            className="w-full px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <input
                            type="text"
                            value={churchForm.accountName}
                            onChange={(e) => setChurchForm({ ...churchForm, accountName: e.target.value })}
                            placeholder="Account Holder Name"
                            className="w-full px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                          />
                          <input
                            type="text"
                            value={churchForm.bankName}
                            onChange={(e) => setChurchForm({ ...churchForm, bankName: e.target.value })}
                            placeholder="Bank Name"
                            className="w-full px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                          />
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <input
                            type="text"
                            value={churchForm.accountNumber}
                            onChange={(e) => setChurchForm({ ...churchForm, accountNumber: e.target.value })}
                            placeholder="Account No."
                            className="w-full px-2 py-1.5 rounded-xl bg-black/40 border border-white/15 text-[11px] font-mono text-white"
                          />
                          <input
                            type="text"
                            value={churchForm.ifsc}
                            onChange={(e) => setChurchForm({ ...churchForm, ifsc: e.target.value })}
                            placeholder="IFSC Code"
                            className="w-full px-2 py-1.5 rounded-xl bg-black/40 border border-white/15 text-[11px] font-mono uppercase text-white"
                          />
                          <input
                            type="text"
                            value={churchForm.branchName}
                            onChange={(e) => setChurchForm({ ...churchForm, branchName: e.target.value })}
                            placeholder="Bank Branch"
                            className="w-full px-2 py-1.5 rounded-xl bg-black/40 border border-white/15 text-[11px] text-white"
                          />
                        </div>
                      </div>

                      <div className="pt-2 border-t border-white/10 space-y-1.5">
                        <span className="text-[9px] font-black uppercase text-cyan-300 block">
                          Social Media &amp; Live Stream Handles
                        </span>
                        <input
                          type="url"
                          value={churchForm.youtubeUrl}
                          onChange={(e) => setChurchForm({ ...churchForm, youtubeUrl: e.target.value })}
                          placeholder="YouTube Live Channel URL"
                          className="w-full px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                        />
                        <div className="grid grid-cols-2 gap-1.5">
                          <input
                            type="text"
                            value={churchForm.instagramUrl}
                            onChange={(e) => setChurchForm({ ...churchForm, instagramUrl: e.target.value })}
                            placeholder="Instagram Handle / URL"
                            className="w-full px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                          />
                          <input
                            type="text"
                            value={churchForm.facebookUrl}
                            onChange={(e) => setChurchForm({ ...churchForm, facebookUrl: e.target.value })}
                            placeholder="Facebook Page URL"
                            className="w-full px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <input
                            type="text"
                            value={churchForm.whatsappContact}
                            onChange={(e) => setChurchForm({ ...churchForm, whatsappContact: e.target.value })}
                            placeholder="Official WhatsApp"
                            className="w-full px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/15 text-xs font-mono text-white"
                          />
                          <input
                            type="url"
                            value={churchForm.websiteUrl}
                            onChange={(e) => setChurchForm({ ...churchForm, websiteUrl: e.target.value })}
                            placeholder="Website URL"
                            className="w-full px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                          />
                        </div>
                      </div>
                      <div className="flex gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setIsEditingChurch(false)}
                          className="flex-1 py-1.5 rounded-xl bg-white/10 text-xs font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="flex-1 py-1.5 rounded-xl bg-cyan-400 text-slate-950 text-xs font-black cursor-pointer"
                        >
                          Save Campus
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>

            {/* C. User Access (Staff Onboarding & Permissions Console — NOT Personal Profile) */}
            <div className="rounded-2xl border border-white/15 bg-white/[0.04] overflow-hidden">
              <div
                onClick={() => toggleItem('users')}
                className="flex items-center justify-between p-3 cursor-pointer hover:bg-white/[0.08] transition"
              >
                <div className="flex items-center gap-2.5 font-bold text-xs">
                  <ShieldCheck size={15} className="text-amber-400" />
                  <span>User Access &amp; Staff Onboarding</span>
                </div>
                <ChevronDown size={14} className={`opacity-70 transition-transform ${expandedItem === 'users' ? 'rotate-180' : ''}`} />
              </div>

              {expandedItem === 'users' && (
                <div className="px-3.5 pb-3.5 pt-2 border-t border-white/10 text-xs space-y-2.5 bg-black/20">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Staff &amp; Role Rights ({staffList.length})
                    </span>
                    {canEditChurch && (
                      <button
                        type="button"
                        onClick={() => setShowAddStaff(!showAddStaff)}
                        className="px-2.5 py-1 rounded-xl bg-cyan-400 text-slate-950 font-black text-[10px] flex items-center gap-1 cursor-pointer"
                      >
                        <UserPlus size={11} />
                        <span>+ Add New Staff / Pastor</span>
                      </button>
                    )}
                  </div>

                  {showAddStaff && (
                    <form onSubmit={handleAddStaffMember} className="p-2.5 rounded-xl bg-white/[0.05] border border-cyan-400/30 space-y-2">
                      <input
                        type="text"
                        required
                        value={staffForm.name}
                        onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                        placeholder="Staff / Pastor Full Name"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                      />
                      <input
                        type="text"
                        required
                        value={staffForm.contact}
                        onChange={(e) => setStaffForm({ ...staffForm, contact: e.target.value })}
                        placeholder="Email or Mobile Phone"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={staffForm.campus}
                          onChange={(e) => setStaffForm({ ...staffForm, campus: e.target.value })}
                          className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-[11px] text-white"
                        >
                          {defaultCampuses.map(c => (
                            <option key={c.id} value={c.name}>{c.name}</option>
                          ))}
                        </select>
                        <select
                          value={staffForm.role}
                          onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
                          className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-[11px] text-cyan-300 font-bold"
                        >
                          <option value={ROLES.SUPER_ADMIN}>SUPER_ADMIN</option>
                          <option value={ROLES.SENIOR_PASTOR}>SENIOR_PASTOR</option>
                          <option value={ROLES.PASTOR}>PASTOR</option>
                          <option value={ROLES.ADMIN_STAFF}>ADMIN_STAFF</option>
                          <option value={ROLES.AREA_LEADER}>AREA_LEADER</option>
                          <option value={ROLES.WORSHIP_TEAM}>WORSHIP_TEAM</option>
                        </select>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {CATEGORY_OPTIONS.map(cat => (
                          <label key={cat} className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/30 border border-white/10 text-[10px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={staffForm.categories.includes(cat)}
                              onChange={() => handleToggleStaffCategory(cat)}
                            />
                            <span>{cat}</span>
                          </label>
                        ))}
                      </div>
                      <button
                        type="submit"
                        className="w-full py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs cursor-pointer"
                      >
                        Onboard Staff Member
                      </button>
                    </form>
                  )}

                  {/* Staff Invite Code Generator */}
                  {canManageStaff && (
                    <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-400/25 space-y-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-cyan-300 block">
                        6-Digit Staff Invite Code Generator
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={staffInviteRole}
                          onChange={(e) => setStaffInviteRole(e.target.value)}
                          className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-[11px] text-cyan-300 font-bold"
                        >
                          <option value={ROLES.PASTOR}>PASTOR</option>
                          <option value={ROLES.ASST_PASTOR}>ASST_PASTOR</option>
                          <option value={ROLES.ADMIN_STAFF}>ADMIN_STAFF</option>
                          <option value={ROLES.AREA_LEADER}>AREA_LEADER</option>
                          <option value={ROLES.WORSHIP_TEAM}>WORSHIP_TEAM</option>
                        </select>
                        <select
                          value={staffInviteBranch}
                          onChange={(e) => setStaffInviteBranch(e.target.value)}
                          className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-[11px] text-white"
                        >
                          {defaultCampuses.map((c) => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={handleGenerateInviteCode}
                        className="w-full py-1.5 rounded-xl bg-cyan-400 text-slate-950 font-black text-[11px] cursor-pointer"
                      >
                        Generate 6-Digit Staff Invite Code
                      </button>

                      {staffInvites.length > 0 && (
                        <div className="space-y-1 pt-1">
                          {staffInvites.slice(0, 3).map((inv) => (
                            <div key={inv.code} className="flex items-center justify-between px-2 py-1 rounded-lg bg-black/30 text-[10px] font-mono">
                              <span className="text-emerald-300 font-black">{inv.code}</span>
                              <span className="text-slate-300 truncate mx-1.5">{inv.role}</span>
                              <button
                                type="button"
                                onClick={() => navigator.clipboard?.writeText(inv.code).catch(() => {})}
                                className="text-cyan-300 hover:text-white cursor-pointer"
                                title="Copy invite code"
                              >
                                <Copy size={11} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-1.5 max-h-44 overflow-y-auto no-scrollbar">
                    {staffList.map(st => (
                      <div key={st.id} className="p-2 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-white block truncate">{st.name}</span>
                          <span className="text-[10px] text-slate-400 block truncate">{st.campus}</span>
                        </div>
                        <span className="shrink-0 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-[9px] font-black text-amber-300">
                          {st.role}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* D. Care Taking */}
            <div className="rounded-2xl border border-white/15 bg-white/[0.04] overflow-hidden">
              <div
                onClick={() => toggleItem('care')}
                className="flex items-center justify-between p-3 cursor-pointer hover:bg-white/[0.08] transition"
              >
                <div className="flex items-center gap-2.5 font-bold text-xs">
                  <HeartHandshake size={15} className="text-rose-400" />
                  <span>Care Taking &amp; Pastoral Allocation</span>
                </div>
                <ChevronDown size={14} className={`opacity-70 transition-transform ${expandedItem === 'care' ? 'rotate-180' : ''}`} />
              </div>

              {expandedItem === 'care' && (
                <div className="px-3.5 pb-3 pt-2 border-t border-white/10 text-[11px] space-y-2 bg-black/20">
                  <p className="text-slate-300 text-[10px] leading-relaxed">
                    Coordinate home visits, phone follow-ups, and allocate seeker care cases to Pastors, Assistant Pastors, Area Leaders, or Cell Leaders.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose?.();
                      onOpenCareQueue?.();
                    }}
                    className="w-full py-2 rounded-xl bg-rose-500/20 border border-rose-400/30 text-rose-200 font-bold text-xs cursor-pointer hover:bg-rose-500/30"
                  >
                    Open Care Queue &amp; Allocate Cases →
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 2. GROUPS & FELLOWSHIPS (Sunday School & Youth intact) */}
          <div className="space-y-2">
            <span className="text-[10px] font-mono tracking-wider text-slate-400 uppercase px-1 block">
              Groups &amp; Fellowships
            </span>

            <div className="rounded-2xl border border-white/15 bg-white/[0.04] overflow-hidden">
              <div onClick={() => toggleItem('sunday_school')} className="flex items-center justify-between p-3 cursor-pointer hover:bg-white/[0.08] transition">
                <div className="flex items-center gap-2.5 font-bold text-xs">
                  <BookOpen size={15} className="text-emerald-400" />
                  <span>Sunday School</span>
                </div>
                <ChevronDown size={14} className={`opacity-70 transition-transform ${expandedItem === 'sunday_school' ? 'rotate-180' : ''}`} />
              </div>
              {expandedItem === 'sunday_school' && (
                <div className="px-3.5 pb-3 pt-1 border-t border-white/10 text-[10px] space-y-1 bg-black/15">
                  <p className="text-slate-300">Classes: Nursery, Preschool, Elementary, Middle School</p>
                  <div className="text-emerald-300 font-mono">Sunday 09:00 AM &bull; 4 Classes Active</div>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-white/15 bg-white/[0.04] overflow-hidden">
              <div onClick={() => toggleItem('youth')} className="flex items-center justify-between p-3 cursor-pointer hover:bg-white/[0.08] transition">
                <div className="flex items-center gap-2.5 font-bold text-xs">
                  <Flame size={15} className="text-orange-400" />
                  <span>Youth Fellowship</span>
                </div>
                <ChevronDown size={14} className={`opacity-70 transition-transform ${expandedItem === 'youth' ? 'rotate-180' : ''}`} />
              </div>
              {expandedItem === 'youth' && (
                <div className="px-3.5 pb-3 pt-1 border-t border-white/10 text-[10px] text-slate-300 bg-black/15">
                  Weekly youth worship, discipleship, and campus outreach.
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-white/15 bg-white/[0.04] overflow-hidden">
              <div onClick={() => toggleItem('women')} className="flex items-center justify-between p-3 cursor-pointer hover:bg-white/[0.08] transition">
                <div className="flex items-center gap-2.5 font-bold text-xs">
                  <Sparkles size={15} className="text-pink-400" />
                  <span>Women&apos;s Fellowship</span>
                </div>
                <ChevronDown size={14} className={`opacity-70 transition-transform ${expandedItem === 'women' ? 'rotate-180' : ''}`} />
              </div>
              {expandedItem === 'women' && (
                <div className="px-3.5 pb-3 pt-1 border-t border-white/10 text-[10px] text-slate-300 bg-black/15">
                  Monthly fasting prayers and family visitation circle.
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-white/15 bg-white/[0.04] overflow-hidden">
              <div onClick={() => toggleItem('men')} className="flex items-center justify-between p-3 cursor-pointer hover:bg-white/[0.08] transition">
                <div className="flex items-center gap-2.5 font-bold text-xs">
                  <Shield size={15} className="text-indigo-400" />
                  <span>Men&apos;s Fellowship</span>
                </div>
                <ChevronDown size={14} className={`opacity-70 transition-transform ${expandedItem === 'men' ? 'rotate-180' : ''}`} />
              </div>
              {expandedItem === 'men' && (
                <div className="px-3.5 pb-3 pt-1 border-t border-white/10 text-[10px] text-slate-300 bg-black/15">
                  Early morning prayer and sanctuary stewardship.
                </div>
              )}
            </div>
          </div>

          {/* 3. MY CHURCH & BRANCHES */}
          <div className="space-y-2">
            <span className="text-[10px] font-mono tracking-wider text-slate-400 uppercase px-1 block">
              My Church &amp; Branches
            </span>
            <div className="space-y-1.5">
              {defaultCampuses.map((camp) => {
                const isSelected = camp.id === activeCampus?.id;
                return (
                  <div
                    key={camp.id}
                    onClick={() => {
                      onSelectBranch?.(camp);
                      onClose();
                    }}
                    className={`flex items-center justify-between p-2.5 rounded-2xl border cursor-pointer active:scale-98 transition ${
                      isSelected
                        ? 'bg-emerald-400/20 border-emerald-400/50 text-emerald-200 font-bold'
                        : 'bg-white/[0.04] border-white/15 text-slate-200 hover:bg-white/[0.08]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Building2 size={15} className={isSelected ? 'text-emerald-300' : 'text-cyan-400'} />
                      <div>
                        <div className="text-xs font-bold leading-tight">
                          {camp.isHQ ? `${camp.name} (HQ)` : camp.name}
                        </div>
                        <div className="text-[9px] opacity-75 font-mono flex items-center gap-1 mt-0.5">
                          <MapPin size={9} /> {camp.city || 'Koduvai'} &bull; {camp.isHQ ? 'Main Sanctuary' : 'Branch Campus'}
                        </div>
                      </div>
                    </div>
                    {isSelected && <Check size={14} className="text-emerald-300 shrink-0" strokeWidth={3} />}
                  </div>
                );
              })}

              {onCreateBranch && (
                <button
                  type="button"
                  onClick={onCreateBranch}
                  className="w-full flex items-center justify-center gap-2 p-2.5 rounded-2xl border border-dashed border-white/25 text-xs font-bold text-slate-200 hover:bg-white/5 cursor-pointer mt-1"
                >
                  <Plus size={13} />
                  <span>Create or join another campus / branch</span>
                </button>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
