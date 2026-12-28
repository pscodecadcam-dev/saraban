export default function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="shrink-0">
      <rect width="40" height="40" rx="10" className="fill-teal-700" />
      <path d="M12 9h11l6 6v16H12z" className="fill-white" />
      <path d="M16 19h9M16 23h9M16 27h6" className="stroke-teal-700" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
