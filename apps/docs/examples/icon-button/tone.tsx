import { IconButton } from "@tidebase-ui/react";
import { Plus, Search, Trash2 } from "lucide-react";

export default function Tone() {
  return (
    <>
      <span>
        <IconButton label="더하기" variant="subtle" tone="brand">
          <Plus />
        </IconButton>{" "}
        brand
      </span>
      <span>
        <IconButton label="찾기" variant="subtle" tone="neutral">
          <Search />
        </IconButton>{" "}
        neutral
      </span>
      <span>
        <IconButton label="지우기" variant="subtle" tone="danger">
          <Trash2 />
        </IconButton>{" "}
        danger
      </span>
    </>
  );
}
