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
