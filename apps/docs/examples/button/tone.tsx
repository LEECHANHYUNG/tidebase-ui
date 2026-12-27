import { Button } from "@tidebase-ui/react";

export default function Tone() {
  return (
    <>
      <Button tone="brand">brand</Button>
      <Button tone="neutral">neutral</Button>
      <Button tone="danger">danger</Button>
      <Button variant="subtle" tone="brand">
        brand
      </Button>
      <Button variant="subtle" tone="neutral">
        neutral
      </Button>
      <Button variant="subtle" tone="danger">
        danger
      </Button>
    </>
  );
}
