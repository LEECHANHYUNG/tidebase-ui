import { IconButton } from "@tidebase-ui/react";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";

export default function IconButtonLink() {
  return (
    <IconButton label="버튼 글로" variant="subtle" render={<Link href="/button" />}>
      <ChevronLeft />
    </IconButton>
  );
}
