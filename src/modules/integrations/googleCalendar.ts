function formatGoogleDateUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function buildGoogleCalendarTemplateUrl(params: {
  title: string;
  details?: string;
  location?: string;
  start: Date;
  end: Date;
}): string {
  const dates = `${formatGoogleDateUtc(params.start)}/${formatGoogleDateUtc(params.end)}`;
  const search = new URLSearchParams({
    action: 'TEMPLATE',
    text: params.title,
    dates,
  });
  if (params.details) search.set('details', params.details);
  if (params.location) search.set('location', params.location);
  return `https://calendar.google.com/calendar/render?${search.toString()}`;
}

const DATE_PATTERNS = [
  /(\d{4}-\d{2}-\d{2})(?:[T\s](\d{2}:\d{2}))?/,
  /(\d{2})[./](\d{2})[./](\d{4})(?:\s+(\d{2}:\d{2}))?/,
];

export function parseDateFromPlaceText(text: string, fallback: Date): Date {
  const trimmed = text.trim();
  if (!trimmed) return fallback;

  const iso = trimmed.match(DATE_PATTERNS[0]);
  if (iso) {
    const base = iso[2] ? `${iso[1]}T${iso[2]}:00` : `${iso[1]}T08:00:00`;
    const d = new Date(base);
    if (!Number.isNaN(d.getTime())) return d;
  }

  const eu = trimmed.match(DATE_PATTERNS[1]);
  if (eu) {
    const base = eu[4] ? `${eu[3]}-${eu[2]}-${eu[1]}T${eu[4]}:00` : `${eu[3]}-${eu[2]}-${eu[1]}T08:00:00`;
    const d = new Date(base);
    if (!Number.isNaN(d.getTime())) return d;
  }

  return fallback;
}