import { IconButton } from "@tidebase-ui/react";
import { Plus } from "lucide-react";
import { looks } from "./fixture.tsx";
import { picture } from "./picture.tsx";

picture(
  "looks",
  looks.map((look) => (
    <IconButton key={`${look.variant} ${look.tone}`} label="Add" {...look}>
      <Plus />
    </IconButton>
  )),
);

picture(
  "states",
  (["bold", "subtle"] as const).flatMap((variant) =>
    [{ disabled: true }, { pending: true }, { render: <a href="#add" /> }].map((state) => (
      <IconButton key={`${variant} ${Object.keys(state)}`} label="Add" variant={variant} {...state}>
        <Plus />
      </IconButton>
    )),
  ),
);
