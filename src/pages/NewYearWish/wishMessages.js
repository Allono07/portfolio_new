export const WISH_YEAR = '2027';

const CUSTOM_MESSAGES = {
  nikita: [
    'May 2027 make room for the things that make you feel most alive,',
    'bring kind people a little closer, and turn your quiet hopes into bright beginnings.',
    'Here is to a year that feels gentle, meaningful, and wonderfully yours.',
  ],
};

const DEFAULT_MESSAGES = [
  'May the year ahead bring you new reasons to smile,',
  'the courage to follow what matters, and a little more magic in the everyday.',
  'Wishing you bright beginnings and unforgettable moments, wherever 2027 leads.',
];

export function formatRecipientName(rawName) {
  if (!rawName) return 'Friend';
  let decoded = rawName;
  try {
    decoded = decodeURIComponent(rawName);
  } catch {
    decoded = rawName;
  }
  const formatted = decoded
    .replace(/-+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
  return formatted || 'Friend';
}

export function getWishLines(displayName) {
  const key = (displayName || '').trim().toLowerCase();
  return CUSTOM_MESSAGES[key] || DEFAULT_MESSAGES;
}
