export const CompassMark = ({ size = 56 }: { size?: number }) => (
  <svg className="cc-compass" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
    <circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="2.5" />
    <circle
      cx="32"
      cy="32"
      r="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
      strokeDasharray="2 4.2"
      opacity="0.6"
    />
    <g className="cc-needle">
      <polygon points="32,9 37.5,32 26.5,32" fill="var(--rust)" />
      <polygon points="32,55 37.5,32 26.5,32" fill="currentColor" />
    </g>
    <circle cx="32" cy="32" r="2.6" fill="var(--paper)" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);