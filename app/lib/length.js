export const LO = 4500;
export const HI = 6000;

export function countBodyChars(body) {
  return String(body ?? '').replace(/^﻿/, '').replace(/\r\n?|\n/g, '').length;
}

export function checkLength(body, lo = LO, hi = HI) {
  const n = countBodyChars(body);
  const diff = n < lo ? n - lo : n > hi ? n - hi : 0;
  return { ok: diff === 0, n, diff };
}
