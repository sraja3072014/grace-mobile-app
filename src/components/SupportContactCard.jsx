import { useEffect, useState } from 'react';
import { Building2, Check, Copy, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { getSupabase } from '../utils/supabaseClient';

const DEFAULT_SUPPORT_CONFIG = {
  companyName: 'King Of King Software and Solutions',
  phone: '+91 84280 44555',
  whatsappPhone: '918428044555',
  email: 'kingofking.software@gmail.com',
  address: '4/421/4, Velliyampalayam, Koduvai, Tirupur - Dt, Tamil Nadu, India – 638660'
};

let supportConfigPromise;

function firstValue(source, keys) {
  for (const key of keys) {
    const value = source?.[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

function normalizeSupportConfig(row) {
  const override = row?.override_config || row?.overrideConfig || row?.config || row || {};
  const phone = firstValue(override, ['phone', 'support_phone', 'phone_number', 'contact_phone']);
  const whatsappPhone = firstValue(override, [
    'whatsapp_phone', 'whatsapp_number', 'whatsappPhone', 'support_whatsapp'
  ]);

  return {
    companyName: firstValue(override, ['company_name', 'companyName', 'name']) || DEFAULT_SUPPORT_CONFIG.companyName,
    phone: phone || DEFAULT_SUPPORT_CONFIG.phone,
    whatsappPhone: whatsappPhone || phone?.replace(/\D/g, '') || DEFAULT_SUPPORT_CONFIG.whatsappPhone,
    email: firstValue(override, ['email', 'support_email', 'contact_email']) || DEFAULT_SUPPORT_CONFIG.email,
    address: firstValue(override, ['address', 'support_address', 'company_address']) || DEFAULT_SUPPORT_CONFIG.address
  };
}

function loadSupportConfig() {
  const client = getSupabase();
  if (!client) return Promise.resolve(DEFAULT_SUPPORT_CONFIG);
  if (supportConfigPromise) return supportConfigPromise;

  supportConfigPromise = (async () => {
    try {
      const { data, error } = await client
        .from('support_settings')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (error) {
        console.warn('[Support] Unable to load support_settings; using offline defaults:', error.message);
        return DEFAULT_SUPPORT_CONFIG;
      }
      return normalizeSupportConfig(data);
    } catch (error) {
      console.warn('[Support] Unable to load support_settings; using offline defaults:', error);
      return DEFAULT_SUPPORT_CONFIG;
    }
  })();

  return supportConfigPromise;
}

export default function SupportContactCard({
  softwareName = 'Grace Mobile App',
  version = '4.6.0',
  renewalMessage = false
}) {
  const [support, setSupport] = useState(DEFAULT_SUPPORT_CONFIG);
  const [copyStatus, setCopyStatus] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    loadSupportConfig().then(config => {
      if (active) setSupport(config);
    });
    return () => {
      active = false;
    };
  }, []);

  const whatsappNumber = support.whatsappPhone.replace(/\D/g, '');
  const phoneNumber = support.phone.replace(/[^\d+]/g, '');
  const message = renewalMessage
    ? `Hello ${support.companyName}, my ${softwareName} trial/license has expired. I would like help renewing it.`
    : `Hello ${support.companyName}, I need support with ${softwareName}.`;
  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
  const copyText = [
    softwareName,
    support.companyName,
    `Phone / WhatsApp: ${support.phone}`,
    `Email: ${support.email}`,
    `Address: ${support.address}`
  ].join('\n');

  const handleCopy = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable.');
      await navigator.clipboard.writeText(copyText);
      setCopied(true);
      setCopyStatus('Contact details copied.');
    } catch (error) {
      setCopied(false);
      setCopyStatus('Unable to copy contact details. Check clipboard permissions and try again.');
      console.warn('[Support] Copying contact details failed:', error);
    }
  };

  return (
    <section className="rounded-2xl border border-cyan-400/20 bg-slate-950/65 p-4 shadow-xl shadow-black/20 backdrop-blur-xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-xs font-black text-white">{softwareName}</span>
          <span className="shrink-0 rounded-full border border-cyan-300/25 bg-cyan-400/10 px-2 py-0.5 text-[10px] font-bold text-cyan-200">
            v{version}
          </span>
        </div>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Contact Us</span>
      </div>

      <h2 className="mt-3 flex items-start gap-2 text-sm font-extrabold leading-snug text-white">
        <Building2 size={16} className="mt-0.5 shrink-0 text-cyan-300" aria-hidden="true" />
        {support.companyName}
      </h2>

      <div className="mt-3 space-y-2 text-xs">
        <div className="flex items-start gap-2">
          <Phone size={14} className="mt-0.5 shrink-0 text-cyan-300" aria-hidden="true" />
          <a className="text-slate-200 underline decoration-white/25 underline-offset-2 hover:text-white" href={`tel:${phoneNumber}`}>
            {support.phone}
          </a>
        </div>
        <div className="flex items-start gap-2">
          <Mail size={14} className="mt-0.5 shrink-0 text-cyan-300" aria-hidden="true" />
          <a className="break-all text-slate-200 underline decoration-white/25 underline-offset-2 hover:text-white" href={`mailto:${support.email}`}>
            {support.email}
          </a>
        </div>
        <div className="flex items-start gap-2 text-slate-300">
          <MapPin size={14} className="mt-0.5 shrink-0 text-cyan-300" aria-hidden="true" />
          <span>{support.address}</span>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-slate-100 transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
        >
          {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
          Copy
        </button>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-300/30 bg-emerald-400/15 px-4 py-2 text-center text-xs font-extrabold text-emerald-100 transition hover:bg-emerald-400/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
        >
          <MessageCircle size={15} aria-hidden="true" />
          Chat on WhatsApp Support
        </a>
      </div>
      <p className="mt-2 min-h-4 text-[10px] text-slate-400" role="status" aria-live="polite">
        {copyStatus}
      </p>
    </section>
  );
}
