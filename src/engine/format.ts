export function formatLakhs(lakhs: number, options?: { compact?: boolean }): string {
  const safe = Math.max(0, Math.round(lakhs));
  if (safe >= 100) {
    const cr = safe / 100;
    const formatted = options?.compact
      ? Number.isInteger(cr)
        ? `${cr}`
        : cr.toFixed(2).replace(/0$/, '')
      : cr.toFixed(2);
    return `₹${formatted} Cr`;
  }
  return `₹${safe} L`;
}

export function formatLakhsSpoken(lakhs: number): string {
  const safe = Math.max(0, Math.round(lakhs));
  if (safe >= 100) {
    const cr = Math.floor(safe / 100);
    const remL = safe % 100;
    if (remL === 0) return `${cr} Crore`;
    return `${cr} Crore ${remL} Lakh`;
  }
  return `${safe} Lakh`;
}
