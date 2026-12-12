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
      <rect width="32" height="32" rx="2" className="brand-mark-plate" />
      {/* Classical pediment + columns — Digital Law style mark */}
      <path d="M6.5 13.5 L16 7.5 L25.5 13.5 Z" className="brand-mark-columns" />
      <path d="M7.5 13.5h17" className="brand-mark-base" strokeLinecap="square" />
      <rect x="9.2" y="14.2" width="2.6" height="7.2" className="brand-mark-columns" />
      <rect x="14.7" y="14.2" width="2.6" height="7.2" className="brand-mark-columns" />
      <rect x="20.2" y="14.2" width="2.6" height="7.2" className="brand-mark-columns" />
      <path d="M7 22.5h18" className="brand-mark-base" strokeWidth="2" strokeLinecap="square" />
      <path d="M8.5 24.2h15" className="brand-mark-base" strokeLinecap="square" />
    </svg>
  );
}
