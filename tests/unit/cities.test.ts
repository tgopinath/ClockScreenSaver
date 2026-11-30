import { describe, expect, it } from 'vitest';
import { isValidTimeZone } from '../../src/shared/settings';
import { CITY_DB, searchCities } from '../../src/renderer/lib/cities';

describe('city search', () => {
  it('every curated city has a valid system time zone and unique id', () => {
    for (const c of CITY_DB) expect(isValidTimeZone(c.timeZone), c.name).toBe(true);
    expect(new Set(CITY_DB.map((c) => c.id)).size).toBe(CITY_DB.length);
  });
  it('prefix match ranks first', () => {
    expect(searchCities('chen')[0].name).toBe('Chennai');
    expect(searchCities('Tok')[0].name).toBe('Tokyo');
  });
  it('is accent and case insensitive', () => {
    expect(searchCities('sao paulo')[0].name).toBe('São Paulo');
    expect(searchCities('ZURICH')[0].name).toBe('Zürich');
  });
  it('searches by country and falls back to raw IANA zones', () => {
    expect(searchCities('japan').map((c) => c.name)).toContain('Tokyo');
    expect(searchCities('Salta').some((c) => c.timeZone === 'America/Argentina/Salta')).toBe(true);
  });
});
