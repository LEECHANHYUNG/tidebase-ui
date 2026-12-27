import { TextField } from "@tidebase-ui/react";
import { Search } from "lucide-react";

export default function Icon() {
  return (
    <TextField
      type="search"
      aria-label="내역 찾기"
      placeholder="내역 찾기"
      startIcon={<Search />}
    />
  );
}
