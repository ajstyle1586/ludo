interface DiceBadgeProps {
  value: number | null;
  rolling: boolean;
  size?: 'sm' | 'md';
}

const PIP_MAP: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

export function DiceBadge({ value, rolling, size = 'md' }: DiceBadgeProps) {
  const active = value !== null ? PIP_MAP[value] ?? [] : [4];
  const dim = size === 'sm' ? 'w-9 h-9 p-1.5 rounded-lg' : 'w-11 h-11 p-1.5 rounded-xl';
  const dotSize = size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2';

  return (
    <div
      className={`${dim} relative grid grid-cols-3 grid-rows-3 place-items-center bg-gradient-to-br from-[#fffdf7] via-[#f6eedb] to-[#e4d7bc] border border-amber-200/80 shadow-[inset_0_2px_4px_rgba(255,255,255,0.9),0_4px_10px_rgba(0,0,0,0.45)] ${
        rolling ? 'animate-spin' : ''
      }`}
    >
      {Array.from({ length: 9 }).map((_, idx) => {
        const show = active.includes(idx);
        const isCenterOne = value === 1 && idx === 4;
        return (
          <span
            key={idx}
            className={`${dotSize} rounded-full transition-opacity ${
              show
                ? `${isCenterOne ? 'bg-red-600' : 'bg-slate-900'} shadow-[inset_0_1px_2px_rgba(0,0,0,0.65)] opacity-100`
                : 'opacity-0'
            }`}
          />
        );
      })}
    </div>
  );
}
