export const COLORS = [
  { id: 'red',    label: 'Red',    bg: 'bg-red-500',    border: 'border-red-400',    hex: '#ef4444', emoji: '❤️' },
  { id: 'blue',   label: 'Blue',   bg: 'bg-blue-500',   border: 'border-blue-400',   hex: '#3b82f6', emoji: '💙' },
  { id: 'yellow', label: 'Yellow', bg: 'bg-yellow-400', border: 'border-yellow-300', hex: '#facc15', emoji: '💛' },
  { id: 'green',  label: 'Green',  bg: 'bg-green-500',  border: 'border-green-400',  hex: '#22c55e', emoji: '💚' },
  { id: 'white',  label: 'White',  bg: 'bg-gray-100',   border: 'border-gray-300',   hex: '#cbd5e1', emoji: '🤍' },
  { id: 'pink',   label: 'Pink',   bg: 'bg-pink-500',   border: 'border-pink-400',   hex: '#ec4899', emoji: '🩷' },
];

export const COLOR_MAP = Object.fromEntries(COLORS.map(c => [c.id, c]));

export const PAYOUT_TABLE = [
  { matches: 0, label: 'No match',  mult: 0, desc: 'Lose bet' },
  { matches: 1, label: '1 match',   mult: 1, desc: 'Win 2× your bet' },
  { matches: 2, label: '2 matches', mult: 2, desc: 'Win 3× your bet' },
  { matches: 3, label: 'JACKPOT!',  mult: 5, desc: 'Win 6× your bet 🎉' },
];
