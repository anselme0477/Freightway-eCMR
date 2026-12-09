export type DriverCsvRow = {
  display_name: string;
  email: string;
};

export function parseDriverCsv(text: string): DriverCsvRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const rows: DriverCsvRow[] = [];

  for (const line of lines) {
    const parts = line.includes(';') ? line.split(';') : line.split(',');
    if (parts.length < 2) {
      continue;
    }
    const first = parts[0]?.trim() ?? '';
    const second = parts[1]?.trim() ?? '';
    if (!first || !second) {
      continue;
    }
    const headerLike = first.toLowerCase() === 'name' || first.toLowerCase() === 'email';
    if (rows.length === 0 && headerLike) {
      continue;
    }
    const email = second.includes('@') ? second : first;
    const name = second.includes('@') ? first : second;
    if (!email.includes('@')) {
      continue;
    }
    rows.push({ display_name: name, email: email.toLowerCase() });
  }

  return rows;
}