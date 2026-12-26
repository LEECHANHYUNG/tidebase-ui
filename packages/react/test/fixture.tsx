import { Button } from "@tidebase-ui/react";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@tidebase-ui/react/experimental";

export function TwoMenus({ onAction = () => {} }: { onAction?: (action: string) => void }) {
  return (
    <main>
      <a href="#before">Before</a>
      {["Edit", "Sort"].map((name) => (
        <Menu key={name}>
          <MenuTrigger>{name}</MenuTrigger>
          <MenuContent>
            {["one", "two", "three"].map((item) => (
              <MenuItem key={item} onSelect={() => onAction(`${name} ${item}`)}>
                {`${name} ${item}`}
              </MenuItem>
            ))}
          </MenuContent>
        </Menu>
      ))}
      <a href="#after">After</a>
      <p>Outside</p>
    </main>
  );
}

export const looks = (["bold", "subtle"] as const).flatMap((variant) =>
  (["neutral", "brand", "danger"] as const).map((tone) => ({ variant, tone })),
);

/** Every look, size and state of the button. */
export function Buttons() {
  return looks.flatMap((look) =>
    (["small", "medium"] as const).flatMap((size) =>
      [{}, { disabled: true }, { pending: true }, { render: <a href="#history" /> }].map(
        (state) => {
          const name = [look.variant, look.tone, size, ...Object.keys(state)].join(" ");
          return (
            <Button key={name} {...look} size={size} {...state}>
              {name}
            </Button>
          );
        },
      ),
    ),
  );
}

/** What the server can be asked to render. */
export const fixtures = { menus: <TwoMenus />, buttons: <Buttons /> };
