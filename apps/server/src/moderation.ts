const DEFAULT_BLOCKED_WORDS = [
  'ควย',
  'เย็ด',
  'หี',
  'สัส',
  'เหี้ย',
  'fuck',
  'shit',
  'bitch',
  'บาส'
];

export function sanitizeText(input: string): string {
  return input.replace(/\s+/g, ' ').trim();
}

export function containsProfanity(text: string): boolean {
  const lower = text.toLowerCase();
  return DEFAULT_BLOCKED_WORDS.some((word) => lower.includes(word));
}

export function maskProfanity(text: string): string {
  let result = text;
  for (const word of DEFAULT_BLOCKED_WORDS) {
    const regex = new RegExp(word, 'gi');
    result = result.replace(regex, '***');
  }
  return result;
}
