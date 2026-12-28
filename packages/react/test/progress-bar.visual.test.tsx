import { Card, koMessages, MessagesProvider, ProgressBar } from "@tidebase-ui/react";
import { picture } from "./picture.tsx";

picture(
  "values",
  <MessagesProvider messages={koMessages}>
    <Card style={{ display: "grid", gap: 16, width: 358 }}>
      <ProgressBar kind="meter" label="쓰지 않음" value={0} />
      <ProgressBar kind="meter" label="조금 씀" value={1} />
      <ProgressBar kind="meter" label="이번 달 쓴 돈" value={1184300} max={1500000} />
      <ProgressBar kind="meter" label="거의 다 씀" value={99.7} />
      <ProgressBar kind="meter" label="예산을 넘김" value={1800000} max={1500000} />
      <ProgressBar kind="meter" label="예산이 0원인데 씀" value={5000} max={0} />
    </Card>
  </MessagesProvider>,
);

picture(
  "long text on a narrow screen",
  <Card style={{ width: 288 }}>
    <ProgressBar
      kind="meter"
      label="모퉁이 식당 세 번째 골목 안쪽 지점에서 쓴 돈"
      value={79}
      valueText="1,234,567,890,000원 중 1,184,300원"
    />
  </Card>,
);
