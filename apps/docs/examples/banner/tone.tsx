import { Banner } from "@tidebase-ui/react";

export default function Tone() {
  return (
    <div style={{ display: "grid", gap: 12, width: 358 }}>
      <Banner tone="info">info</Banner>
      <Banner tone="success">success</Banner>
      <Banner tone="warning">warning</Banner>
      <Banner tone="danger">danger</Banner>
    </div>
  );
}
