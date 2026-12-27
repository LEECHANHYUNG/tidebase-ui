import { IconButton } from "@tidebase-ui/react";
import { Plus } from "lucide-react";

export default function States() {
  return (
    <>
      <IconButton label="더하는 중" pending>
        <Plus />
      </IconButton>
      <IconButton label="더할 수 없음" disabled>
        <Plus />
      </IconButton>
    </>
  );
}
