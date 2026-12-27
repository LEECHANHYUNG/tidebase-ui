import { Badge } from "@tidebase-ui/react";

export default function Tones() {
  return (
    <>
      <Badge>정기 결제</Badge>
      <Badge tone="brand">새 분류</Badge>
      <Badge tone="success">수입</Badge>
      <Badge tone="warning">예산 90%</Badge>
      <Badge tone="danger">예산 넘음</Badge>
      <Badge tone="info">확인 중</Badge>
    </>
  );
}
