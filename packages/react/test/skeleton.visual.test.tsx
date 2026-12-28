import { Card, Skeleton, SkeletonGroup } from "@tidebase-ui/react";
import { picture } from "./picture.tsx";

picture(
  "shapes",
  <SkeletonGroup style={{ width: 358 }}>
    <Card>
      <Skeleton style={{ width: "40%" }} />
      <Skeleton />
      <Skeleton style={{ width: "70%" }} />
      <Skeleton variant="box" style={{ marginTop: 12 }} />
    </Card>
    <Skeleton style={{ width: "40%", marginTop: 12 }} />
    <Skeleton variant="box" style={{ marginTop: 12 }} />
  </SkeletonGroup>,
);
