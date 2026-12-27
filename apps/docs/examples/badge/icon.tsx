import { Badge } from "@tidebase-ui/react";
import { Repeat, TriangleAlert } from "lucide-react";

export default function BadgeIcon() {
  return (
    <>
      <Badge startIcon={<Repeat />}>정기 결제</Badge>
      <Badge tone="warning" startIcon={<TriangleAlert />}>
        예산 90%
      </Badge>
    </>
  );
}
