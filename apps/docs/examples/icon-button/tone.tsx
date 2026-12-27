import { IconButton } from "@tidebase-ui/react";
import { Plus, Search, Trash2 } from "lucide-react";

export default function Looks() {
  return (
    <>
      <IconButton label="더하기">
        <Plus />
      </IconButton>
      <IconButton label="찾기" variant="subtle" tone="neutral">
        <Search />
      </IconButton>
      <IconButton label="지우기" variant="subtle" tone="danger">
        <Trash2 />
      </IconButton>
      <IconButton label="더하는 중" pending>
        <Plus />
      </IconButton>
      <IconButton label="더할 수 없음" disabled>
        <Plus />
      </IconButton>
    </>
  );
}
