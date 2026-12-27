import { Icon } from "@tidebase-ui/react";
import { Plus } from "lucide-react";
import { Icons } from "./fixture.tsx";
import { picture } from "./picture.tsx";

picture(
  "sizes and colors",
  <>
    <Icons />
    <span style={{ fontSize: 17 }}>
      내역 History{" "}
      <Icon>
        <Plus />
      </Icon>
    </span>
  </>,
);
