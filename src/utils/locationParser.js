// src/utils/locationParser.js
import { Geolocation } from '@capacitor/geolocation';

export function buildMapsUrl(lat, lng) {
  if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) return '';
  return `https://maps.google.com/?q=${Number(lat).toFixed(6)},${Number(lng).toFixed(6)}`;
}

export function parseGoogleMapsInput(raw = '') {
  const text = String(raw || '').trim();
  if (!text) return null;

  // Match @lat,lng | ?q=lat,lng | ll=lat,lng | destination=lat,lng | plain "lat, lng"
  const patterns = [
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query|ll|destination)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/
  ];

  for (const re of patterns) {
    const match = text.match(re);
    if (match) {
      const lat = Number(parseFloat(match[1]).toFixed(6));
      const lng = Number(parseFloat(match[2]).toFixed(6));
      if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        return {
          latitude: lat,
          longitude: lng,
          gps_coordinates: `${lat},${lng}`,
          maps_url: buildMapsUrl(lat, lng)
        };
      }
    }
  }
  return null;
}

export async function captureCurrentGpsPosition() {
  let lat;
  let lng;

  try {
    const pos = await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: 10000
    });
    lat = pos.coords.latitude;
    lng = pos.coords.longitude;
  } catch {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      const webPos = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000
        });
      });
      lat = webPos.coords.latitude;
      lng = webPos.coords.longitude;
    } else {
      throw new Error('GPS unavailable on this device.');
    }
  }

  const fixedLat = Number(lat.toFixed(6));
  const fixedLng = Number(lng.toFixed(6));
  return {
    latitude: fixedLat,
    longitude: fixedLng,
    gps_coordinates: `${fixedLat},${fixedLng}`,
    maps_url: buildMapsUrl(fixedLat, fixedLng)
  };
}
