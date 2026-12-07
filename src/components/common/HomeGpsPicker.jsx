// src/components/common/HomeGpsPicker.jsx
import { useState } from 'react';
import { MapPin, Navigation, Link2, ExternalLink, CheckCircle2 } from 'lucide-react';
import { captureCurrentGpsPosition, parseGoogleMapsInput } from '../../utils/locationParser';

export default function HomeGpsPicker({
  value = '',
  mapsUrl = '',
  required = false,
  label = 'Home GPS / Google Map Pin',
  onChange
}) {
  const [capturing, setCapturing] = useState(false);
  const [linkInput, setLinkInput] = useState(mapsUrl || value || '');
  const [errorMsg, setErrorMsg] = useState('');

  const handleCapture = async () => {
    setCapturing(true);
    setErrorMsg('');
    try {
      const loc = await captureCurrentGpsPosition();
      setLinkInput(loc.maps_url);
      onChange?.(loc);
    } catch (err) {
      setErrorMsg(err.message || 'Could not capture GPS location.');
    } finally {
      setCapturing(false);
    }
  };

  const handleLinkChange = (raw) => {
    setLinkInput(raw);
    setErrorMsg('');
    const parsed = parseGoogleMapsInput(raw);
    if (parsed) {
      onChange?.(parsed);
    } else if (!raw.trim()) {
      onChange?.({ latitude: null, longitude: null, gps_coordinates: '', maps_url: '' });
    }
  };

  const hasValidCoords = Boolean(value && String(value).includes(','));

  return (
    <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold text-slate-300 flex items-center gap-1">
          <MapPin size={11} className="text-rose-400" />
          <span>{label}{required ? ' *' : ' (Optional)'}</span>
        </span>
        {hasValidCoords && (
          <span className="text-[9px] font-mono font-bold text-emerald-300 flex items-center gap-1">
            <CheckCircle2 size={10} /> {value}
          </span>
        )}
      </div>

      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={handleCapture}
          disabled={capturing}
          className="shrink-0 px-3 py-2 rounded-xl bg-cyan-500/20 border border-cyan-400/35 text-cyan-200 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer active:scale-95 transition"
        >
          <Navigation size={12} className={capturing ? 'animate-spin' : ''} />
          <span>{capturing ? 'Pinning...' : 'Capture Current GPS'}</span>
        </button>

        {hasValidCoords && (
          <a
            href={mapsUrl || `https://maps.google.com/?q=${value}`}
            target="_blank"
            rel="noreferrer"
            className="px-2.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold flex items-center gap-1"
          >
            <ExternalLink size={11} />
            <span>Map Pin</span>
          </a>
        )}
      </div>

      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-500">
          <Link2 size={12} />
        </div>
        <input
          type="text"
          value={linkInput}
          onChange={(e) => handleLinkChange(e.target.value)}
          placeholder="Paste Google Maps share link or lat,lng"
          className="w-full pl-8 pr-2.5 py-1.5 rounded-xl border border-white/15 bg-black/30 text-[11px] font-mono text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
        />
      </div>

      {errorMsg && <p className="text-[10px] text-rose-400 font-semibold">{errorMsg}</p>}
    </div>
  );
}
