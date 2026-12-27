import { IconButton } from "@tidebase-ui/react";
import { Search } from "lucide-react";

export default function Variant() {
  return (
    <>
      <span>
        <IconButton label="찾기" variant="bold">
          <Search />
        </IconButton>{" "}
        bold
      </span>
      <span>
        <IconButton label="찾기" variant="subtle">
          <Search />
        </IconButton>{" "}
        subtle
      </span>
    </>
  );
}
