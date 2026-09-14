export function safeParseFloat(val: any, fallback = 0): number {
  if (val === null || val === undefined || val === '') return fallback;
  const num = parseFloat(String(val).replace(/[^0-9.-]/g, ''));
  return isNaN(num) ? fallback : num;
}

export function preciseAdd(a: number, b: number): number {
  return Number(((safeParseFloat(a) * 10000 + safeParseFloat(b) * 10000) / 10000).toFixed(4));
}

export function preciseMultiply(a: number, b: number): number {
  return Number(((safeParseFloat(a) * 10000 * safeParseFloat(b) * 10000) / 100000000).toFixed(4));
}

export function formatPrecise(a: number): string {
  const num = safeParseFloat(a);
  return isNaN(num) ? '0.0000' : num.toFixed(4);
}
