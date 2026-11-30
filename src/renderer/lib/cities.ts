import type { City } from '../../shared/settings';
import { isValidTimeZone } from '../../shared/settings';

// [name, country, IANA zone]. Offsets are never stored: they come from the OS zone database.
const RAW: [string, string, string][] = [
  ['Abu Dhabi', 'United Arab Emirates', 'Asia/Dubai'],
  ['Accra', 'Ghana', 'Africa/Accra'],
  ['Adelaide', 'Australia', 'Australia/Adelaide'],
  ['Ahmedabad', 'India', 'Asia/Kolkata'],
  ['Amsterdam', 'Netherlands', 'Europe/Amsterdam'],
  ['Anchorage', 'United States', 'America/Anchorage'],
  ['Athens', 'Greece', 'Europe/Athens'],
  ['Atlanta', 'United States', 'America/New_York'],
  ['Auckland', 'New Zealand', 'Pacific/Auckland'],
  ['Austin', 'United States', 'America/Chicago'],
  ['Baghdad', 'Iraq', 'Asia/Baghdad'],
  ['Bangkok', 'Thailand', 'Asia/Bangkok'],
  ['Barcelona', 'Spain', 'Europe/Madrid'],
  ['Beijing', 'China', 'Asia/Shanghai'],
  ['Bengaluru', 'India', 'Asia/Kolkata'],
  ['Berlin', 'Germany', 'Europe/Berlin'],
  ['Bogotá', 'Colombia', 'America/Bogota'],
  ['Boston', 'United States', 'America/New_York'],
  ['Brisbane', 'Australia', 'Australia/Brisbane'],
  ['Brussels', 'Belgium', 'Europe/Brussels'],
  ['Bucharest', 'Romania', 'Europe/Bucharest'],
  ['Budapest', 'Hungary', 'Europe/Budapest'],
  ['Buenos Aires', 'Argentina', 'America/Argentina/Buenos_Aires'],
  ['Cairo', 'Egypt', 'Africa/Cairo'],
  ['Calgary', 'Canada', 'America/Edmonton'],
  ['Cape Town', 'South Africa', 'Africa/Johannesburg'],
  ['Caracas', 'Venezuela', 'America/Caracas'],
  ['Casablanca', 'Morocco', 'Africa/Casablanca'],
  ['Chennai', 'India', 'Asia/Kolkata'],
  ['Chicago', 'United States', 'America/Chicago'],
  ['Colombo', 'Sri Lanka', 'Asia/Colombo'],
  ['Copenhagen', 'Denmark', 'Europe/Copenhagen'],
  ['Dallas', 'United States', 'America/Chicago'],
  ['Delhi', 'India', 'Asia/Kolkata'],
  ['Denver', 'United States', 'America/Denver'],
  ['Dhaka', 'Bangladesh', 'Asia/Dhaka'],
  ['Doha', 'Qatar', 'Asia/Qatar'],
  ['Dubai', 'United Arab Emirates', 'Asia/Dubai'],
  ['Dublin', 'Ireland', 'Europe/Dublin'],
  ['Edinburgh', 'United Kingdom', 'Europe/London'],
  ['Frankfurt', 'Germany', 'Europe/Berlin'],
  ['Geneva', 'Switzerland', 'Europe/Zurich'],
  ['Hanoi', 'Vietnam', 'Asia/Ho_Chi_Minh'],
  ['Helsinki', 'Finland', 'Europe/Helsinki'],
  ['Ho Chi Minh City', 'Vietnam', 'Asia/Ho_Chi_Minh'],
  ['Hong Kong', 'China', 'Asia/Hong_Kong'],
  ['Honolulu', 'United States', 'Pacific/Honolulu'],
  ['Houston', 'United States', 'America/Chicago'],
  ['Hyderabad', 'India', 'Asia/Kolkata'],
  ['Istanbul', 'Türkiye', 'Europe/Istanbul'],
  ['Jakarta', 'Indonesia', 'Asia/Jakarta'],
  ['Jerusalem', 'Israel', 'Asia/Jerusalem'],
  ['Johannesburg', 'South Africa', 'Africa/Johannesburg'],
  ['Kabul', 'Afghanistan', 'Asia/Kabul'],
  ['Karachi', 'Pakistan', 'Asia/Karachi'],
  ['Kathmandu', 'Nepal', 'Asia/Kathmandu'],
  ['Kolkata', 'India', 'Asia/Kolkata'],
  ['Kuala Lumpur', 'Malaysia', 'Asia/Kuala_Lumpur'],
  ['Kyiv', 'Ukraine', 'Europe/Kyiv'],
  ['Lagos', 'Nigeria', 'Africa/Lagos'],
  ['Lima', 'Peru', 'America/Lima'],
  ['Lisbon', 'Portugal', 'Europe/Lisbon'],
  ['London', 'United Kingdom', 'Europe/London'],
  ['Los Angeles', 'United States', 'America/Los_Angeles'],
  ['Madrid', 'Spain', 'Europe/Madrid'],
  ['Manila', 'Philippines', 'Asia/Manila'],
  ['Melbourne', 'Australia', 'Australia/Melbourne'],
  ['Mexico City', 'Mexico', 'America/Mexico_City'],
  ['Miami', 'United States', 'America/New_York'],
  ['Milan', 'Italy', 'Europe/Rome'],
  ['Montréal', 'Canada', 'America/Toronto'],
  ['Moscow', 'Russia', 'Europe/Moscow'],
  ['Mumbai', 'India', 'Asia/Kolkata'],
  ['Munich', 'Germany', 'Europe/Berlin'],
  ['Nairobi', 'Kenya', 'Africa/Nairobi'],
  ['New York', 'United States', 'America/New_York'],
  ['Oslo', 'Norway', 'Europe/Oslo'],
  ['Paris', 'France', 'Europe/Paris'],
  ['Perth', 'Australia', 'Australia/Perth'],
  ['Phoenix', 'United States', 'America/Phoenix'],
  ['Prague', 'Czechia', 'Europe/Prague'],
  ['Pune', 'India', 'Asia/Kolkata'],
  ['Reykjavík', 'Iceland', 'Atlantic/Reykjavik'],
  ['Riyadh', 'Saudi Arabia', 'Asia/Riyadh'],
  ['Rome', 'Italy', 'Europe/Rome'],
  ['San Francisco', 'United States', 'America/Los_Angeles'],
  ['Santiago', 'Chile', 'America/Santiago'],
  ['São Paulo', 'Brazil', 'America/Sao_Paulo'],
  ['Seattle', 'United States', 'America/Los_Angeles'],
  ['Seoul', 'South Korea', 'Asia/Seoul'],
  ['Shanghai', 'China', 'Asia/Shanghai'],
  ['Shenzhen', 'China', 'Asia/Shanghai'],
  ['Singapore', 'Singapore', 'Asia/Singapore'],
  ['Stockholm', 'Sweden', 'Europe/Stockholm'],
  ['Sydney', 'Australia', 'Australia/Sydney'],
  ['Taipei', 'Taiwan', 'Asia/Taipei'],
  ['Tehran', 'Iran', 'Asia/Tehran'],
  ['Tel Aviv', 'Israel', 'Asia/Jerusalem'],
  ['Tokyo', 'Japan', 'Asia/Tokyo'],
  ['Toronto', 'Canada', 'America/Toronto'],
  ['Vancouver', 'Canada', 'America/Vancouver'],
  ['Vienna', 'Austria', 'Europe/Vienna'],
  ['Warsaw', 'Poland', 'Europe/Warsaw'],
  ['Washington, D.C.', 'United States', 'America/New_York'],
  ['Wellington', 'New Zealand', 'Pacific/Auckland'],
  ['Yangon', 'Myanmar', 'Asia/Yangon'],
  ['Zürich', 'Switzerland', 'Europe/Zurich'],
];

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export const CITY_DB: City[] = RAW.filter(([, , tz]) => isValidTimeZone(tz)).map(([name, country, timeZone]) => ({
  id: slug(name),
  name,
  country,
  timeZone,
}));

/** Every IANA zone the OS knows, as a pseudo-city (e.g. "America/Argentina/Salta" → "Salta"). */
function allZones(): City[] {
  const list: string[] =
    typeof Intl.supportedValuesOf === 'function' ? (Intl.supportedValuesOf('timeZone') as string[]) : [];
  return list.map((tz) => {
    const parts = tz.split('/');
    return {
      id: `tz-${slug(tz)}`,
      name: parts[parts.length - 1].replace(/_/g, ' '),
      country: parts.slice(0, -1).join(' / ').replace(/_/g, ' ') || 'Time zone',
      timeZone: tz,
    };
  });
}

let zoneCache: City[] | null = null;

/** Search curated cities first, then raw IANA zones. Accent- and case-insensitive. */
export function searchCities(query: string, limit = 12): City[] {
  const q = fold(query.trim());
  if (!q) return CITY_DB.slice(0, limit);
  const score = (c: City) => {
    const n = fold(c.name);
    if (n === q) return 0;
    if (n.startsWith(q)) return 1;
    if (n.includes(q)) return 2;
    if (fold(c.country).includes(q) || fold(c.timeZone).includes(q)) return 3;
    return 9;
  };
  const curated = CITY_DB.map((c) => [score(c), c] as const).filter(([s]) => s < 9);
  zoneCache ??= allZones();
  const curatedZones = new Set(curated.map(([, c]) => c.timeZone));
  const zones = zoneCache
    .map((c) => [score(c) + 4, c] as const)
    .filter(([s, c]) => s < 13 && !curatedZones.has(c.timeZone));
  return [...curated, ...zones]
    .sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name))
    .slice(0, limit)
    .map(([, c]) => c);
}
