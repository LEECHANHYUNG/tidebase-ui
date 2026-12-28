import { Card, Skeleton, SkeletonGroup } from "@tidebase-ui/react";

export default function Basic() {
  return (
    <SkeletonGroup style={{ width: 358 }}>
      <Card>
        <Skeleton style={{ width: "40%" }} />
        <Skeleton variant="box" style={{ marginBlock: 12 }} />
        <Skeleton />
        <Skeleton style={{ width: "70%" }} />
      </Card>
    </SkeletonGroup>
  );
}
