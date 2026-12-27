import {
  Badge,
  Button,
  CardTitle,
  Field,
  FilterChips,
  FilterChipsItem,
  Icon,
  IconButton,
  koMessages,
  ListItem,
  ListItemGroup,
  MessagesProvider,
  SegmentedControl,
  SegmentedControlItem,
  Textarea,
  TextField,
  Card as TideCard,
} from "@tidebase-ui/react";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@tidebase-ui/react/experimental";
import { Bus, Download, LayoutGrid, Plus, ShoppingBasket, Soup, Ticket } from "lucide-react";
import { type ReactNode, useState } from "react";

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

/** The states of a field, by name. An error of the server is there from the start. */
export const fieldStates = {
  empty: { control: { placeholder: "Corner shop" } },
  filled: { control: { defaultValue: "Corner shop" } },
  described: { field: { description: "As it is on the receipt." }, control: {} },
  required: { control: { required: true } },
  invalid: { field: { error: "No such shop." }, control: { defaultValue: "Corner shop" } },
  "described and invalid": {
    field: { description: "As it is on the receipt.", error: "No such shop." },
    control: { required: true },
  },
  "read-only": { control: { readOnly: true, defaultValue: "Corner shop" } },
  disabled: { control: { disabled: true, defaultValue: "Corner shop" } },
  "disabled and empty": { control: { disabled: true, placeholder: "Corner shop" } },
} satisfies Record<
  string,
  {
    field?: { description?: string; error?: string };
    control: {
      defaultValue?: string;
      placeholder?: string;
      required?: boolean;
      readOnly?: boolean;
      disabled?: boolean;
    };
  }
>;

/** What the design puts fields on, on a screen of a phone. */
export const Card = ({ width = 326, children }: { width?: number; children: ReactNode }) => (
  <div
    style={{
      display: "grid",
      gap: 20,
      boxSizing: "border-box",
      width,
      padding: 20,
      background: "var(--tide-color-bg-card)",
    }}
  >
    {children}
  </div>
);

/** Every state of the fields for text, on a card like in the design. */
export function Fields() {
  return (
    <div style={{ display: "grid", gap: 20, padding: 20, background: "var(--tide-color-bg-card)" }}>
      {Object.entries(fieldStates).map(([name, state]) => {
        const field = "field" in state ? state.field : {};
        return (
          <div key={name} style={{ display: "grid", gap: 20 }}>
            <Field label={`${name} text`} {...field}>
              <TextField name={`${name} text`} {...state.control} />
            </Field>
            <Field label={`${name} icon`} {...field}>
              <TextField startIcon={<Plus />} {...state.control} />
            </Field>
            <Field label={`${name} lines`} {...field}>
              <Textarea {...state.control} />
            </Field>
          </div>
        );
      })}
      <TextField aria-label="alone" />
    </div>
  );
}

/** What a server component would write. The product brings one `id` of its own. */
export const FieldsFromServer = () => (
  <MessagesProvider messages={koMessages}>
    <Field label="가게" description="영수증에 적힌 이름" error="없는 가게예요.">
      <TextField name="shop" required aria-describedby="more" />
    </Field>
    <p id="more">나중에 고칠 수 있어요.</p>
    <Field label="메모">
      <Textarea id="memo" name="memo" />
    </Field>
  </MessagesProvider>
);

/** Fields that already have a value, held by the product or by the tag. */
export function FilledFields({ onValue = () => {} }: { onValue?: (value: string) => void }) {
  const [shop, setShop] = useState("Corner");
  return (
    <>
      <TextField
        aria-label="held"
        value={shop}
        onValueChange={(value) => {
          setShop(value);
          onValue(value);
        }}
      />
      <TextField aria-label="own" defaultValue="Corner" />
    </>
  );
}

/** The states of the segmented control, by name. */
export const choiceStates = {
  normal: {},
  described: { field: { description: "Money in or out." } },
  invalid: { field: { error: "Pick another one." } },
  required: { control: { required: true } },
  "read-only": { control: { readOnly: true } },
  disabled: { control: { disabled: true } },
} satisfies Record<
  string,
  {
    field?: { description?: string; error?: string };
    control?: { required?: boolean; readOnly?: boolean; disabled?: boolean };
  }
>;

/** Every state of the segmented control in both shapes, and of the filter chips. */
export function Choices() {
  return (
    <div style={{ display: "grid", gap: 20, padding: 20, background: "var(--tide-color-bg-card)" }}>
      {Object.entries(choiceStates).map(([name, state]) =>
        (["segments", "chips"] as const).map((variant) => (
          <Field
            key={`${name} ${variant}`}
            label={`${name} ${variant}`}
            {...("field" in state && state.field)}
          >
            <SegmentedControl
              variant={variant}
              defaultValue="out"
              {...("control" in state && state.control)}
            >
              <SegmentedControlItem value="out">Out</SegmentedControlItem>
              <SegmentedControlItem value="in" startIcon={<Plus />}>
                In
              </SegmentedControlItem>
              <SegmentedControlItem value="moved" disabled>
                Moved
              </SegmentedControlItem>
            </SegmentedControl>
          </Field>
        )),
      )}
      {[false, true].map((disabled) => (
        <FilterChips
          key={String(disabled)}
          aria-label={disabled ? "disabled chips" : "chips"}
          defaultValue={["food", "gone"]}
          disabled={disabled}
        >
          <FilterChipsItem value="food">Food</FilterChipsItem>
          <FilterChipsItem value="bus" startIcon={<Plus />}>
            Bus
          </FilterChipsItem>
          <FilterChipsItem value="gone" disabled>
            Gone
          </FilterChipsItem>
          <FilterChipsItem value="off" disabled>
            Off
          </FilterChipsItem>
        </FilterChips>
      ))}
    </div>
  );
}

/** Every tone of the badge, with an icon and without. */
export const Badges = () =>
  tones.flatMap((tone) => [
    <Badge key={tone} tone={tone}>
      {tone}
    </Badge>,
    <Badge key={`${tone} icon`} tone={tone} startIcon={<Plus />}>
      {`${tone} icon`}
    </Badge>,
  ]);

/** The days of docs/design/list-light.png. */
const days = [
  {
    day: "12월 26일 토요일",
    sum: "지출 40,500원",
    entries: [
      { shop: "새벽김밥", kind: "식비", amount: 8500, icon: <Soup /> },
      { shop: "모퉁이책방", kind: "여가", amount: 32000, icon: <Ticket /> },
    ],
  },
  {
    day: "12월 25일 금요일",
    sum: "지출 38,800원",
    entries: [
      { shop: "달밤국수", kind: "식비", amount: 24000, icon: <Soup /> },
      { shop: "심야 택시", kind: "교통", amount: 14800, icon: <Bus /> },
    ],
  },
  {
    day: "12월 24일 목요일",
    sum: "지출 79,700원",
    entries: [
      { shop: "12월 월급", kind: "수입", amount: 2850000, icon: <Download /> },
      { shop: "온동네마트", kind: "생활", amount: 67300, icon: <ShoppingBasket /> },
      { shop: "한걸음약국", kind: "기타", amount: 12400, icon: <LayoutGrid /> },
    ],
  },
];

/** The list of the design: a card for each day, and every row is a link. */
export const History = () => (
  <MessagesProvider messages={koMessages}>
    <div style={{ display: "grid", gap: 14 }}>
      {days.map(({ day, sum, entries }) => (
        <TideCard key={day}>
          <CardTitle size="small" end={sum}>
            {day}
          </CardTitle>
          <ListItemGroup aria-label={day}>
            {entries.map(({ shop, kind, amount, icon }) => (
              <ListItem
                key={shop}
                startIcon={icon}
                description={kind}
                amount={amount}
                amountSign={kind === "수입" ? "plus" : "minus"}
                render={<a href={`#${shop}`} />}
              >
                {shop}
              </ListItem>
            ))}
          </ListItemGroup>
        </TideCard>
      ))}
    </div>
  </MessagesProvider>
);

/** Every kind of row, on a card. */
export const Rows = () => (
  <TideCard>
    <CardTitle render={<h3>Rows</h3>} end="1,184,300" />
    <ListItemGroup>
      <ListItem>only a title</ListItem>
      {([1, 2, 3, 4, 5] as const).map((category) => (
        <ListItem
          key={category}
          startIcon={<Plus />}
          category={category}
          amount={1000 * category}
          amountSign="none"
        >
          {`category ${category}`}
        </ListItem>
      ))}
      <ListItem
        startIcon={<Plus />}
        category={1}
        description="paid"
        amount={8500}
        amountSign="minus"
        onClick={() => {}}
      >
        button
      </ListItem>
      <ListItem
        startIcon={<Plus />}
        description="earned"
        amount={12.5}
        amountSign="plus"
        currency="USD"
        render={<a href="#link" />}
      >
        link
      </ListItem>
    </ListItemGroup>
  </TideCard>
);

/** Dates that the product holds. The browser writes the first one in a shorter way. */
export function Dates({ onValue = () => {} }: { onValue?: (name: string, value: string) => void }) {
  const [values, setValues] = useState<Record<string, string>>({
    untouched: "2026-12-27T10:00:00",
    typed: "2026-12-27",
    emptied: "2026-12-27",
  });
  return Object.entries(values).map(([name, value]) => (
    <TextField
      key={name}
      aria-label={name}
      type={name === "untouched" ? "datetime-local" : "date"}
      value={value}
      onValueChange={(it) => {
        setValues((all) => ({ ...all, [name]: it }));
        onValue(name, it);
      }}
    />
  ));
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
  fields: <FieldsFromServer />,
  filledFields: <FilledFields />,
  choices: <Choices />,
  dates: <Dates />,
  badges: <Badges />,
  history: <History />,
  rows: <Rows />,
};
