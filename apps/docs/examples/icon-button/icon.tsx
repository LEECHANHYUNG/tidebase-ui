import { Icon } from "@tidebase-ui/react";
import { TriangleAlert, Utensils } from "lucide-react";

export default function Icons() {
  return (
    <>
      <Icon label="식비" tone="brand">
        <Utensils />
      </Icon>
      <span>
        <Icon size="small" tone="danger">
          <TriangleAlert />
        </Icon>{" "}
        예산을 넘었습니다
      </span>
    </>
  );
}
