import { Badge } from "@tidebase-ui/react";
import { Check } from "lucide-react";
import { tones } from "./fixture.tsx";
import { picture } from "./picture.tsx";

picture(
  "tones",
  tones.flatMap((tone) => [
    <Badge key={tone} tone={tone}>
      확인 Badge
    </Badge>,
    <Badge key={`${tone} icon`} tone={tone} startIcon={<Check />}>
      확인 Badge
    </Badge>,
  ]),
);
