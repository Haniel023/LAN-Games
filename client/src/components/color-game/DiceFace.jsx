import { COLOR_MAP } from '../../lib/constants';

const COLOR_STYLES = {
  red:    { bg: '#ef4444', shadow: '#ef444488', label: 'RED' },
  blue:   { bg: '#3b82f6', shadow: '#3b82f688', label: 'BLUE' },
  yellow: { bg: '#facc15', shadow: '#facc1588', label: 'YLW' },
  green:  { bg: '#22c55e', shadow: '#22c55e88', label: 'GRN' },
  white:  { bg: '#cbd5e1', shadow: '#cbd5e188', label: 'WHT' },
  pink:   { bg: '#ec4899', shadow: '#ec489988', label: 'PNK' },
};

export default function DiceFace({ color, size = 'lg' }) {
  const style = COLOR_STYLES[color] || COLOR_STYLES['white'];
  const colorInfo = COLOR_MAP[color] || COLOR_MAP['white'];

  if (size === 'lg') {
    return (
      <div
        className="w-20 h-20 rounded-2xl flex flex-col items-center justify-center gap-1 select-none"
        style={{
          background: `radial-gradient(circle at 35% 35%, ${style.bg}ff, ${style.bg}bb)`,
          boxShadow: `0 0 18px ${style.shadow}, 0 4px 12px rgba(0,0,0,0.4)`,
          border: '2px solid rgba(255,255,255,0.25)',
        }}
      >
        <span className="text-3xl leading-none">{colorInfo.emoji}</span>
        <span className="text-[9px] font-black text-white/80 tracking-widest">{style.label}</span>
      </div>
    );
  }

  return (
    <div
      className="w-8 h-8 rounded-lg flex items-center justify-center text-base select-none"
      style={{
        background: style.bg,
        boxShadow: `0 0 8px ${style.shadow}`,
        border: '1px solid rgba(255,255,255,0.2)',
      }}
    >
      {colorInfo.emoji}
    </div>
  );
}
