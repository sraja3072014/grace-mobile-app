// src/pages/2_People/UserProfilePage.jsx
import { useEffect, useState } from 'react';
import {
  Camera, ChevronLeft, Heart, LockKeyhole, Plus, Save,
  ShieldCheck, UserRound, MapPin, Navigation, Users
} from 'lucide-react';
import { Geolocation } from '@capacitor/geolocation';
import { useTranslation } from '../../context/LanguageContext';
import { getSupabase } from '../../utils/supabaseClient';
import { saveSession } from '../../utils/authSession';
import { getCachedMembers } from '../../services/memberService';

const MINISTRIES = ['Music', 'Youth', 'Sunday School', 'Intercession', 'Outreach', 'Other'];

export default function UserProfilePage({
  userProfile = {},
  onBack,
  onProfileChange,
  onEditProfile,
  onChangePassword,
  onDeactivateSession
}) {
  const { t } = useTranslation();
  const [profile, setProfile] = useState(() => ({
    ...userProfile,
    gender: userProfile.gender || '',
    address: userProfile.address || '',
    weddingAnniversary: userProfile.weddingAnniversary || userProfile.wedding_anniversary || '',
    familyId: userProfile.familyId || userProfile.family_id || 'FAM-0001',
    gpsCoordinates: userProfile.gpsCoordinates || userProfile.gps_coordinates || null,
    ministries: Array.isArray(userProfile.ministries) ? userProfile.ministries : [],
    familyMembers: Array.isArray(userProfile.familyMembers) ? userProfile.familyMembers : []
  }));
  const [linkedFamily, setLinkedFamily] = useState(() => {
    const cached = getCachedMembers();
    const matchLocal = cached.find(m =>
      (userProfile.email && m.email?.toLowerCase() === userProfile.email.toLowerCase()) ||
      String(m.id) === String(userProfile.id)
    );
    if (!matchLocal) return [];
    const famId = matchLocal.family_id || userProfile.familyId || userProfile.family_id || 'FAM-0001';
    return cached.filter(m => m.family_id && m.family_id === famId && String(m.id) !== String(matchLocal.id));
  });
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [capturingGps, setCapturingGps] = useState(false);
  const [status, setStatus] = useState('');
  const [otherMinistry, setOtherMinistry] = useState('');

  const isLocalAccount = profile.isDemoMode ||
    String(profile.id || '').startsWith('MASTER-') ||
    String(profile.id || '').startsWith('DEMO-');

  // 1. Dynamically resolve user record from Supabase `members` + linked `family_id` members
  useEffect(() => {
    let active = true;
    const client = getSupabase();
    if (!client) return undefined;

    (async () => {
      try {
        let memberRow = null;
        if (userProfile.email) {
          const { data } = await client
            .from('members')
            .select('*')
            .eq('email', userProfile.email)
            .limit(1)
            .maybeSingle();
          memberRow = data;
        }
        if (!memberRow && userProfile.id && !isLocalAccount) {
          const { data } = await client
            .from('members')
            .select('*')
            .eq('id', userProfile.id)
            .limit(1)
            .maybeSingle();
          memberRow = data;
        }

        if (memberRow && active) {
          const famId = memberRow.family_id || profile.familyId;
          setProfile(prev => ({
            ...prev,
            name: memberRow.name || prev.name,
            mobileNumber: memberRow.phone || prev.mobileNumber,
            birthDate: memberRow.date_of_birth || prev.birthDate,
            weddingAnniversary: memberRow.wedding_anniversary || prev.weddingAnniversary,
            address: memberRow.address || prev.address,
            title: memberRow.household_role || prev.title,
            familyId: famId,
            gpsCoordinates: memberRow.gps_coordinates || prev.gpsCoordinates,
            baptized: Boolean(memberRow.is_baptized ?? prev.baptized),
            baptismDate: memberRow.baptism_date || prev.baptismDate
          }));

          if (famId) {
            const { data: famRows } = await client
              .from('members')
              .select('id, name, household_role, date_of_birth, is_baptized')
              .eq('family_id', famId);
            if (active && Array.isArray(famRows)) {
              setLinkedFamily(famRows.filter(r => String(r.id) !== String(memberRow.id)));
            }
          }
        }
      } catch {
        // Fallback to local session seamlessly
      }
    })();

    return () => { active = false; };
  }, [userProfile.email, userProfile.id, isLocalAccount, profile.familyId]);

  const updateField = event => {
    const { name, value } = event.target;
    setProfile(current => ({ ...current, [name]: value }));
  };

  const saveProfile = async changes => {
    setIsSaving(true);
    setStatus('');
    try {
      const updatedProfile = { ...profile, ...changes };
      const session = saveSession(updatedProfile);
      setProfile(updatedProfile);
      onProfileChange?.(session);

      const client = getSupabase();
      if (client) {
        const rawGps = updatedProfile.gpsCoordinates;
        const latVal = typeof rawGps === 'object' && rawGps ? rawGps.latitude ?? null : null;
        const lngVal = typeof rawGps === 'object' && rawGps ? rawGps.longitude ?? null : null;
        const gpsText =
          typeof rawGps === 'string'
            ? rawGps
            : latVal != null && lngVal != null
              ? `${latVal},${lngVal}`
              : null;

        await client.from('members').upsert({
          id: String(profile.id || `MEM-${Date.now()}`),
          family_id: updatedProfile.familyId || 'FAM-0001',
          name: updatedProfile.name || '',
          email: updatedProfile.email || '',
          phone: updatedProfile.mobileNumber || '',
          gender: updatedProfile.gender || null,
          household_role: updatedProfile.title || 'Member',
          date_of_birth: updatedProfile.birthDate || null,
          wedding_anniversary: updatedProfile.weddingAnniversary || null,
          address: updatedProfile.address || '',
          latitude: latVal,
          longitude: lngVal,
          gps_coordinates: gpsText,
          maps_url: latVal != null && lngVal != null ? `https://maps.google.com/?q=${latVal},${lngVal}` : null,
          ministry_talents: Array.isArray(updatedProfile.ministries) ? updatedProfile.ministries : [],
          is_baptized: Boolean(updatedProfile.baptized),
          baptism_date: updatedProfile.baptismDate || null,
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' });

        setStatus(t('profile_synced'));
        return true;
      }

      setStatus(t('profile_saved'));
      return true;
    } catch (error) {
      setStatus(`Saved locally. Cloud sync note: ${error.message}`);
      return true;
    } finally {
      setIsSaving(false);
    }
  };

  const handleCaptureGps = async () => {
    setCapturingGps(true);
    setStatus('');
    try {
      let lat = null;
      let lon = null;
      try {
        const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000 });
        lat = pos.coords.latitude;
        lon = pos.coords.longitude;
      } catch {
        if (navigator.geolocation) {
          const webPos = await new Promise((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000 });
          });
          lat = webPos.coords.latitude;
          lon = webPos.coords.longitude;
        } else {
          throw new Error('Geolocation unavailable on this device.');
        }
      }

      if (lat != null && lon != null) {
        const coords = { latitude: Number(lat.toFixed(6)), longitude: Number(lon.toFixed(6)) };
        await saveProfile({ gpsCoordinates: coords });
        setStatus(`Home GPS pinned: ${coords.latitude}, ${coords.longitude}`);
      }
    } catch (err) {
      setStatus(`GPS capture failed: ${err.message}`);
    } finally {
      setCapturingGps(false);
    }
  };

  const handleSave = async event => {
    event.preventDefault();
    const ministries = profile.ministries.filter(item => item !== 'Other' && !item.startsWith('Other:'));
    if (profile.ministries.includes('Other')) {
      ministries.push('Other');
      if (otherMinistry.trim()) ministries.push(`Other: ${otherMinistry.trim()}`);
    }
    const saved = await saveProfile({
      ...profile,
      name: String(profile.name || '').trim(),
      email: String(profile.email || '').trim(),
      mobileNumber: String(profile.mobileNumber || '').trim(),
      ministries
    });
    if (saved) setIsEditing(false);
  };

  const handleAvatarChange = event => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 1024 * 1024) {
      setStatus('Please choose an image under 1MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => saveProfile({ avatar: String(reader.result || '') });
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const toggleMinistry = ministry => {
    setProfile(current => ({
      ...current,
      ministries: current.ministries.includes(ministry)
        ? current.ministries.filter(item => item !== ministry)
        : [...current.ministries, ministry]
    }));
  };

  const handleAddFamilyMember = () => {
    const memberName = window.prompt('Enter family member name:');
    if (!memberName?.trim()) return;
    const relation = window.prompt('Relationship (Spouse, Son, Daughter, Parent):', 'Spouse') || 'Family';
    saveProfile({
      familyMembers: [
        ...profile.familyMembers,
        { id: `family-${Date.now()}`, name: memberName.trim(), relationship: relation.trim(), baptized: false }
      ]
    });
  };

  const roleTitle = profile.title || profile.role || t('member');
  const inputClass = 'mt-1 w-full rounded-xl border border-white/15 bg-black/25 px-3 py-2 text-xs text-white outline-none focus:border-emerald-400';

  return (
    <section className="mx-auto max-w-lg space-y-3 pb-28 animate-in fade-in duration-200">
      <header className="flex items-center gap-3">
        <button type="button" onClick={onBack} aria-label={t('home')} className="rounded-full border border-white/10 bg-white/5 p-2 text-white/75 hover:bg-white/10 cursor-pointer">
          <ChevronLeft size={18} />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-black text-white">{t('profile')}</h1>
          <p className="truncate text-[11px] text-white/50">{profile.email || 'Local Profile'}</p>
        </div>
        <span className="rounded-full border border-emerald-300/25 bg-emerald-400/10 px-2.5 py-1 text-[9px] font-bold text-emerald-200">
          {profile.role || 'MEMBER'}
        </span>
      </header>

      {/* Avatar Hero */}
      <article className="rounded-3xl border border-white/10 bg-slate-900/70 p-5 text-center shadow-xl backdrop-blur-xl">
        <div className="relative mx-auto mb-3 h-20 w-20">
          <div className="h-20 w-20 overflow-hidden rounded-full border-2 border-emerald-300/50 bg-emerald-400/10">
            {profile.avatar
              ? <img src={profile.avatar} alt={profile.name} className="h-full w-full object-cover" />
              : <div className="flex h-full w-full items-center justify-center text-2xl font-black text-emerald-200">{(profile.name || 'G').slice(0, 2).toUpperCase()}</div>}
          </div>
          <label title={t('upload_photo')} className="absolute bottom-0 right-0 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 border-slate-900 bg-emerald-500 text-white shadow-lg">
            <Camera size={12} />
            <input type="file" accept="image/*" capture="user" onChange={handleAvatarChange} className="hidden" />
          </label>
        </div>
        <h2 className="text-base font-black text-white">{profile.name || t('profile')}</h2>
        <p className="mt-0.5 text-xs text-white/55">{roleTitle}</p>
        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-400/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200">
          <ShieldCheck size={12} /> {profile.familyId}
        </span>
      </article>

      {/* Personal Details & Edit Form */}
      <article className="rounded-3xl border border-white/10 bg-slate-900/60 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-xs text-white">{t('personal_details')}</h2>
          {!isEditing && (
            <button type="button" onClick={() => setIsEditing(true)} className="text-[11px] font-bold text-emerald-300 cursor-pointer">
              {t('edit_profile')}
            </button>
          )}
        </div>

        {isEditing ? (
          <form onSubmit={handleSave} className="space-y-2.5">
            <label className="block text-[11px] text-slate-300">{t('full_name')}<input name="name" value={profile.name || ''} onChange={updateField} required className={inputClass} /></label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-[11px] text-slate-300">{t('mobile_number')}<input name="mobileNumber" type="tel" value={profile.mobileNumber || ''} onChange={updateField} className={inputClass} /></label>
              <label className="block text-[11px] text-slate-300">Ministry Role<input name="title" value={profile.title || ''} onChange={updateField} className={inputClass} /></label>
              <label className="block text-[11px] text-slate-300">{t('birth_date')}<input type="date" name="birthDate" value={profile.birthDate || ''} onChange={updateField} className={inputClass} /></label>
              <label className="block text-[11px] text-slate-300">Wedding Anniversary<input type="date" name="weddingAnniversary" value={profile.weddingAnniversary || ''} onChange={updateField} className={inputClass} /></label>
            </div>
            <label className="block text-[11px] text-slate-300">Residential Address<input name="address" value={profile.address || ''} onChange={updateField} placeholder="Street, Area, City" className={inputClass} /></label>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {MINISTRIES.map(ministry => (
                <label key={ministry} className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] text-white cursor-pointer">
                  <input type="checkbox" checked={profile.ministries.includes(ministry)} onChange={() => toggleMinistry(ministry)} className="accent-emerald-400" />
                  {ministry}
                </label>
              ))}
            </div>
            {profile.ministries.includes('Other') && (
              <input value={otherMinistry} onChange={e => setOtherMinistry(e.target.value)} placeholder="Specify ministry" className={inputClass} />
            )}
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => setIsEditing(false)} className="flex-1 rounded-xl border border-white/10 p-2 text-xs font-bold text-white/70 cursor-pointer">{t('cancel')}</button>
              <button type="submit" disabled={isSaving} className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 p-2 text-xs font-black text-slate-950 cursor-pointer">
                <Save size={13} /> {isSaving ? 'Saving...' : t('save')}
              </button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-white/[0.03] border border-white/10 p-2.5">
              <span className="text-[10px] text-slate-400 block">Phone</span>
              <strong className="text-white">{profile.mobileNumber || '—'}</strong>
            </div>
            <div className="rounded-xl bg-white/[0.03] border border-white/10 p-2.5">
              <span className="text-[10px] text-slate-400 block">Date of Birth</span>
              <strong className="text-white">{profile.birthDate || '—'}</strong>
            </div>
            <div className="rounded-xl bg-white/[0.03] border border-white/10 p-2.5">
              <span className="text-[10px] text-slate-400 block">Marriage Anniversary</span>
              <strong className="text-white">{profile.weddingAnniversary || '—'}</strong>
            </div>
            <div className="rounded-xl bg-white/[0.03] border border-white/10 p-2.5">
              <span className="text-[10px] text-slate-400 block">Address</span>
              <strong className="text-white truncate block">{profile.address || '—'}</strong>
            </div>
          </div>
        )}
      </article>

      {/* Home GPS Location Pinning */}
      <article className="rounded-3xl border border-white/10 bg-slate-900/60 p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-xs font-bold text-white">
            <MapPin size={14} className="text-rose-400" /> Home GPS Location Pinning
          </h2>
          <span className="text-[10px] font-mono text-cyan-300">
            {typeof profile.gpsCoordinates === 'string'
              ? profile.gpsCoordinates
              : profile.gpsCoordinates?.latitude
                ? `${profile.gpsCoordinates.latitude}, ${profile.gpsCoordinates.longitude}`
                : 'Not pinned'}
          </span>
        </div>
        <p className="text-[10px] text-slate-400">
          Pin exact household coordinates for pastoral home-visit routing.
        </p>
        <button
          type="button"
          disabled={capturingGps}
          onClick={handleCaptureGps}
          className="w-full py-2.5 rounded-xl bg-cyan-500/20 border border-cyan-400/35 text-cyan-200 font-bold text-xs flex items-center justify-center gap-2 hover:bg-cyan-500/30 cursor-pointer"
        >
          <Navigation size={14} className={capturingGps ? 'animate-spin' : ''} />
          <span>{capturingGps ? 'Capturing GPS...' : 'Capture / Update Home GPS Location'}</span>
        </button>
      </article>

      {/* Linked Family Details */}
      <article className="rounded-3xl border border-white/10 bg-slate-900/60 p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-xs font-bold text-white">
            <Heart size={14} className="text-rose-300" /> Linked Family ({profile.familyId})
          </h2>
          <button type="button" onClick={handleAddFamilyMember} className="rounded-full border border-emerald-300/30 bg-emerald-400/10 p-1.5 text-emerald-200 cursor-pointer">
            <Plus size={14} />
          </button>
        </div>

        <div className="space-y-1.5">
          {[...linkedFamily, ...profile.familyMembers].map((member, index) => (
            <div key={member.id || `${member.name}-${index}`} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <Users size={13} className="text-cyan-400" />
                <div>
                  <span className="font-bold text-white block">{member.name || member.full_name}</span>
                  <span className="text-[10px] text-slate-400">
                    {member.household_role || member.relationship || 'Family'} {member.date_of_birth ? `• DOB ${member.date_of_birth}` : ''}
                  </span>
                </div>
              </div>
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-slate-300">
                {member.baptized ? 'Baptized' : 'Member'}
              </span>
            </div>
          ))}
          {linkedFamily.length === 0 && profile.familyMembers.length === 0 && (
            <p className="text-[11px] text-slate-400">No linked family members yet. Tap + to add one.</p>
          )}
        </div>
      </article>

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onEditProfile} className="flex items-center justify-center gap-2 rounded-xl bg-cyan-500/20 p-3 text-xs font-bold text-cyan-100 cursor-pointer">
          <UserRound size={14} /> Quick Edit
        </button>
        <button type="button" onClick={onChangePassword} className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] p-3 text-xs font-bold text-white cursor-pointer">
          <LockKeyhole size={14} /> {t('change_password')}
        </button>
        <button type="button" onClick={onDeactivateSession} className="col-span-2 rounded-xl border border-rose-400/20 bg-rose-500/10 p-3 text-xs font-bold text-rose-200 cursor-pointer">
          {t('sign_out')}
        </button>
      </div>

      {status && <p role="status" className="rounded-xl border border-white/10 bg-slate-900/80 p-3 text-xs text-cyan-200">{status}</p>}
    </section>
  );
}
