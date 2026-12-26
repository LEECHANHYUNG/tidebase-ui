import { Icon, IconButton } from "@tidebase-ui/react";
import { List, Trash2, Utensils } from "lucide-react";
import Link from "next/link";
import { Counter } from "./theme-trial";

/** Stays a server component: `Icon` and `IconButton` do not need the browser to be drawn. */
export function IconTrial() {
  return (
    <div className="row">
      <Counter />
      <IconButton label="내역" variant="subtle" render={<Link href="/theme/static" />}>
        <List />
      </IconButton>
      <IconButton label="지우기" tone="danger" variant="subtle" pending pendingLabel="지우는 중">
        <Trash2 />
      </IconButton>
      <IconButton label="못 지움" disabled>
        <Trash2 />
      </IconButton>
      <Icon label="식비" tone="success">
        <Utensils />
      </Icon>
    </div>
  );
}
