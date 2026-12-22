/**
 * Astronomical Prayer Times calculator for Shaha, Mansoura, Dakahlia, Egypt.
 * Coordinates: 31.0409° N, 31.4258° E
 * Method: Egyptian General Authority of Survey (Fajr 19.5°, Isha 17.5°, Shafi'i Asr).
 * Works 100% offline with zero external API dependencies.
 */

export interface PrayerTimeItem {
  key: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
  nameAr: string;
  time24: string;
  time12: string;
  minutesFromMidnight: number;
}

export interface ShahaPrayerSchedule {
  prayers: PrayerTimeItem[];
  nextPrayer: PrayerTimeItem;
  minutesUntilNext: number;
  countdownLabel: string;
  hijriDate: string;
  gregorianDate: string;
}

const SHAHA_LAT = 31.0409;
const SHAHA_LNG = 31.4258;
const FAJR_ANGLE = 19.5;
const ISHA_ANGLE = 17.5;

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

function sinD(d: number) { return Math.sin(d * D2R); }
function cosD(d: number) { return Math.cos(d * D2R); }
function tanD(d: number) { return Math.tan(d * D2R); }
function asinD(x: number) { return Math.asin(Math.max(-1, Math.min(1, x))) * R2D; }
function acosD(x: number) { return Math.acos(Math.max(-1, Math.min(1, x))) * R2D; }
function atan2D(y: number, x: number) { return Math.atan2(y, x) * R2D; }
function fixAngle(a: number) { return a - 360 * Math.floor(a / 360); }
function fixHour(h: number) { return h - 24 * Math.floor(h / 24); }

function julianDate(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

function sunPosition(jd: number): { declination: number; eqTime: number } {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * sinD(g) + 0.020 * sinD(2 * g));
  const e = 23.439 - 0.00000036 * D;
  const RA = atan2D(cosD(e) * sinD(L), cosD(L)) / 15;
  const eqTime = q / 15 - fixHour(RA);
  const declination = asinD(sinD(e) * sinD(L));
  return { declination, eqTime };
}

function hourAngle(angle: number, lat: number, decl: number): number {
  const cosH = (-sinD(angle) - sinD(lat) * sinD(decl)) / (cosD(lat) * cosD(decl));
  return acosD(cosH) / 15;
}

function getCairoParts(date: Date): { year: number; month: number; day: number; hour: number; minute: number; tzOffsetHours: number } {
  try {
    const cairoStr = date.toLocaleString('en-US', { timeZone: 'Africa/Cairo' });
    const cairoDate = new Date(cairoStr);
    const utcDate = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }));
    const tzOffsetHours = Math.round((cairoDate.getTime() - utcDate.getTime()) / 3600000);
    return {
      year: cairoDate.getFullYear(),
      month: cairoDate.getMonth() + 1,
      day: cairoDate.getDate(),
      hour: cairoDate.getHours(),
      minute: cairoDate.getMinutes(),
      tzOffsetHours: Number.isFinite(tzOffsetHours) ? tzOffsetHours : 2
    };
  } catch {
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
      hour: date.getHours(),
      minute: date.getMinutes(),
      tzOffsetHours: 2
    };
  }
}

function formatHour(h: number): { time24: string; time12: string; minutes: number } {
  const totalMinutes = Math.round(fixHour(h) * 60) % (24 * 60);
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const time24 = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  const period = hrs >= 12 ? 'م' : 'ص';
  const hrs12 = hrs % 12 === 0 ? 12 : hrs % 12;
  const time12 = `${hrs12}:${String(mins).padStart(2, '0')} ${period}`;
  return { time24, time12, minutes: totalMinutes };
}

export function getShahaPrayerTimes(now: Date = new Date()): ShahaPrayerSchedule {
  const { year, month, day, hour, minute, tzOffsetHours } = getCairoParts(now);
  const jd = julianDate(year, month, day) - SHAHA_LNG / (15 * 24);
  const { declination, eqTime } = sunPosition(jd + 0.5);

  const dhuhr = fixHour(12 + tzOffsetHours - SHAHA_LNG / 15 - eqTime);
  const fajr = dhuhr - hourAngle(FAJR_ANGLE, SHAHA_LAT, declination);
  const sunrise = dhuhr - hourAngle(0.833, SHAHA_LAT, declination);
  const maghrib = dhuhr + hourAngle(0.833, SHAHA_LAT, declination);
  const isha = dhuhr + hourAngle(ISHA_ANGLE, SHAHA_LAT, declination);

  // Shafi'i Asr (shadow factor = 1)
  const asrAngle = -Math.atan(1 / (1 + tanD(Math.abs(SHAHA_LAT - declination)))) * R2D;
  const asr = dhuhr + hourAngle(asrAngle, SHAHA_LAT, declination);

  const raw: { key: PrayerTimeItem['key']; nameAr: string; val: number }[] = [
    { key: 'fajr', nameAr: 'الفجر', val: fajr },
    { key: 'sunrise', nameAr: 'الشروق', val: sunrise },
    { key: 'dhuhr', nameAr: 'الظهر', val: dhuhr },
    { key: 'asr', nameAr: 'العصر', val: asr },
    { key: 'maghrib', nameAr: 'المغرب', val: maghrib },
    { key: 'isha', nameAr: 'العشاء', val: isha }
  ];

  const prayers: PrayerTimeItem[] = raw.map(item => {
    const f = formatHour(item.val);
    return {
      key: item.key,
      nameAr: item.nameAr,
      time24: f.time24,
      time12: f.time12,
      minutesFromMidnight: f.minutes
    };
  });

  const nowMinutes = hour * 60 + minute;
  let nextPrayer = prayers.find(p => p.minutesFromMidnight > nowMinutes);
  let minutesUntilNext = 0;

  if (nextPrayer) {
    minutesUntilNext = nextPrayer.minutesFromMidnight - nowMinutes;
  } else {
    nextPrayer = prayers[0]; // Tomorrow's Fajr
    minutesUntilNext = (24 * 60 - nowMinutes) + nextPrayer.minutesFromMidnight;
  }

  const remHours = Math.floor(minutesUntilNext / 60);
  const remMins = minutesUntilNext % 60;
  const countdownLabel =
    remHours > 0
      ? `متبقي ${remHours} س و ${remMins} د`
      : `متبقي ${remMins} دقيقة`;

  let gregorianDate = '';
  let hijriDate = '';
  try {
    gregorianDate = new Intl.DateTimeFormat('ar-EG', {
      timeZone: 'Africa/Cairo',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(now);
  } catch {
    gregorianDate = now.toLocaleDateString('ar-EG');
  }

  try {
    hijriDate = new Intl.DateTimeFormat('ar-EG-u-ca-islamic-umalqura', {
      timeZone: 'Africa/Cairo',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(now);
  } catch {
    hijriDate = '';
  }

  return {
    prayers,
    nextPrayer,
    minutesUntilNext,
    countdownLabel,
    hijriDate,
    gregorianDate
  };
}

export function getArabicTimeGreeting(now: Date = new Date()): string {
  const { hour } = getCairoParts(now);
  if (hour >= 5 && hour < 12) return 'صباح الخير';
  if (hour >= 12 && hour < 17) return 'طاب يومك';
  if (hour >= 17 && hour < 21) return 'مساء الخير';
  return 'مساء النور';
}
