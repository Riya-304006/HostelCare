/**
 * CSV generation and security sanitization
 * Protects against CSV / Spreadsheet formula injection (OWASP guidelines).
 * Injections start with '=', '+', '-', '@', '\t', '\r'.
 */

export function sanitizeCsvCell(value: any): string {
  if (value === null || value === undefined) {
    return '""';
  }

  let str = String(value).trim();

  // If the cell begins with dangerous formula triggers, prepend a single quote (')
  if (/^[=\+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  // Escape inner double quotes by doubling them
  str = str.replace(/"/g, '""');

  return `"${str}"`;
}

export function generateCsv(headers: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  const headerLine = headers.map(sanitizeCsvCell).join(",");
  const dataLines = rows.map((row) => row.map(sanitizeCsvCell).join(","));
  return [headerLine, ...dataLines].join("\r\n");
}
