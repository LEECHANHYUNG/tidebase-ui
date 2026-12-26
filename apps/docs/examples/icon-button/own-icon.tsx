import { IconButton } from "@tidebase-ui/react";

export default function OwnIcon() {
  return (
    <IconButton label="동전">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v8" strokeLinecap="round" />
      </svg>
    </IconButton>
  );
}
