/** Monochrome ask-assistant mark (FA4 has no robot glyph). */
export function AskBotIcon({
  size = 22,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={`ask-bot-icon ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M3.75 4.5h16.5v11.25H9.1L5 19.1v-3.35H3.75V4.5Z"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="miter"
      />
      <path d="M12 7.35v4.85" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
      <path d="M8.55 9.2h6.9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
      <path
        d="M8.55 9.2c0 1.25-.72 2.25-1.6 2.25S5.35 10.45 5.35 9.2"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <path
        d="M15.45 9.2c0 1.25.72 2.25 1.6 2.25s1.6-1 1.6-2.25"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <circle cx="12" cy="7.35" r="0.95" fill="currentColor" />
    </svg>
  );
}
