/** The mark of something that is on. */
export const Tick = ({ className }: { className: string }) => (
  <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <path
      d="m4.5 10.5 3.75 3.75 7.25-8"
      stroke="currentColor"
      strokeWidth="2.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
