export function BrandMark({
  size = 32,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={`brand-mark ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="currentColor" className="brand-mark-plate" />
      <path
        d="M9.5 7.5h9.2L22.5 11v13.5a1 1 0 0 1-1 1h-12a1 1 0 0 1-1-1v-16a1 1 0 0 1 1-1Z"
        className="brand-mark-doc"
      />
      <path d="M18.7 7.5V11h3.8" className="brand-mark-fold" />
      <path d="M11.5 15h9M11.5 18h9M11.5 21h6.5" className="brand-mark-lines" strokeLinecap="round" />
      <circle cx="22.2" cy="21.8" r="4.2" className="brand-mark-seal" />
      <path
        d="M20.3 21.8l1.2 1.2 2.4-2.5"
        className="brand-mark-check"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
