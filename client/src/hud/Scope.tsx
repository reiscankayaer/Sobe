/** Keskin nişancı dürbünü: mercek dışı karanlık, ince artı ve mesafe çizgileri. */
export function Scope({ locked }: { locked: boolean }) {
  const line = locked ? '#ff2020' : '#0a0a0a';
  return (
    <svg
      viewBox="-100 -100 200 200"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <defs>
        <radialGradient id="scope-lens" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="96">
          <stop offset=".82" stopOpacity="0" />
          <stop offset="1" stopOpacity=".85" />
        </radialGradient>
      </defs>
      <circle r="96" fill="url(#scope-lens)" />
      <path d="M-600-600H600V600H-600ZM96 0A96 96 0 1 0-96 0A96 96 0 1 0 96 0Z" fillRule="evenodd" />
      <circle r="96" fill="none" stroke="#3a3f44" strokeWidth="1.6" />
      <g stroke={line} strokeWidth=".7">
        <path d="M-96 0H-4M4 0H96M0-96V-4M0 4V96" />
        <path d="M-96 0H-52M52 0H96M0 52V96" strokeWidth="2.6" />
        {[12, 24, 36].map((d) => (
          <path key={d} d={`M${-d}-2V2M${d}-2V2M-2 ${d}H2`} />
        ))}
      </g>
      <circle r="1.3" fill={locked ? line : '#ff3b1f'} />
    </svg>
  );
}
