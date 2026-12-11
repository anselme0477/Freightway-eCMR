/** Crockford-style alphabet (excludes I, L, O, U). */
const CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function normalizeVerificationCode(input: string): string {
  const upper = input.toUpperCase();
  let out = '';
  for (const char of upper) {
    if (CODE_ALPHABET.includes(char)) out += char;
  }
  return out.slice(0, 26);
}

export function isVerificationCode26(input: string): boolean {
  return normalizeVerificationCode(input).length === 26;
}

/** Groups as 5-5-5-5-6 (26 chars). */
export function formatVerificationCodeDisplay(input: string): string {
  const n = normalizeVerificationCode(input);
  if (n.length !== 26) return input.trim();
  return `${n.slice(0, 5)}-${n.slice(5, 10)}-${n.slice(10, 15)}-${n.slice(15, 20)}-${n.slice(20, 26)}`;
}