import { todayInIndia } from './india-date.util.js';

describe('todayInIndia', () => {
  it('uses the Asia/Kolkata business date, not the UTC date', () => {
    // 2026-04-30T20:00:00Z is 2026-05-01 01:30 IST — the GST business date is already May.
    expect(todayInIndia(new Date('2026-04-30T20:00:00Z'))).toBe('2026-05-01');
  });

  it('keeps a late-evening IST instant on the same date', () => {
    expect(todayInIndia(new Date('2026-04-30T18:29:59Z'))).toBe('2026-04-30');
  });
});
