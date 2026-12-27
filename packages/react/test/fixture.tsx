import { Button, Icon, IconButton, koMessages, MessagesProvider } from "@tidebase-ui/react";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@tidebase-ui/react/experimental";
import { Plus } from "lucide-react";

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

/** Every look and state of the icon button. */
export function IconButtons() {
  return looks.flatMap((look) =>
    [{}, { disabled: true }, { pending: true }, { render: <a href="#history" /> }].map((state) => {
      const name = [look.variant, look.tone, ...Object.keys(state)].join(" ");
      return (
        <IconButton key={name} label={name} {...look} {...state}>
          <Plus />
        </IconButton>
      );
    }),
  );
}

/** An icon that no library has. */
export const OwnIcon = () => (
  <svg viewBox="0 0 10 10" width="300" height="300" fill="currentColor" aria-hidden="true">
    <circle cx="5" cy="5" r="5" />
  </svg>
);

export const tones = ["neutral", "brand", "success", "warning", "danger", "info"] as const;

/** Every size and color of the icon, with a name and without. */
export function Icons() {
  return (
    <>
      <Icon size="small">
        <Plus />
      </Icon>
      {tones.map((tone) => (
        <Icon key={tone} tone={tone} label={tone}>
          <Plus />
        </Icon>
      ))}
      <Icon label="own">
        <OwnIcon />
      </Icon>
    </>
  );
}

/** Built-in words that the product replaced. */
export const Messages = () => (
  <MessagesProvider messages={koMessages}>
    <Button pending>저장</Button>
  </MessagesProvider>
);

/** What the server can be asked to render. */
export const fixtures = {
  menus: <TwoMenus />,
  buttons: <Buttons />,
  iconButtons: <IconButtons />,
  icons: <Icons />,
  messages: <Messages />,
};
