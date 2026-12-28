import {
  AmountField,
  Badge,
  Banner,
  BottomTabs,
  BottomTabsItem,
  Button,
  CardTitle,
  Checkbox,
  CheckboxGroup,
  EmptyState,
  Field,
  FilterChips,
  FilterChipsItem,
  Icon,
  IconButton,
  koMessages,
  ListItem,
  ListItemGroup,
  MessagesProvider,
  ProgressBar,
  SegmentedControl,
  SegmentedControlItem,
  Skeleton,
  SkeletonGroup,
  Switch,
  Tabs,
  TabsList,
  TabsPanel,
  type TabsProps,
  TabsTab,
  Textarea,
  TextField,
  Card as TideCard,
} from "@tidebase-ui/react";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuEmpty,
  MenuGroup,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubTrigger,
  MenuTrigger,
  Toast,
} from "@tidebase-ui/react/experimental";
import {
  Bus,
  ChartNoAxesColumn,
  Download,
  Ellipsis,
  LayoutGrid,
  Menu as Lines,
  Plus,
  ShoppingBasket,
  Soup,
  Ticket,
} from "lucide-react";
import { type ComponentProps, type ReactNode, useState } from "react";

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

/** A menu with every kind of item. */
export function WholeMenu({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const nothing = () => {};
  return (
    <Menu defaultOpen={defaultOpen}>
      <MenuTrigger
        render={
          <IconButton label="Entry" variant="subtle" tone="neutral">
            <Ellipsis />
          </IconButton>
        }
      />
      <MenuContent>
        <MenuItem onSelect={nothing}>Copy</MenuItem>
        <MenuItem render={<a href="#history">History</a>} />
        <MenuSub>
          <MenuSubTrigger>Move to</MenuSubTrigger>
          <MenuContent>
            <MenuItem onSelect={nothing}>January</MenuItem>
            <MenuSub>
              <MenuSubTrigger>Earlier</MenuSubTrigger>
              <MenuContent>
                <MenuEmpty>No other months</MenuEmpty>
              </MenuContent>
            </MenuSub>
          </MenuContent>
        </MenuSub>
        <MenuItem disabled onSelect={nothing}>
          Delete
        </MenuItem>
        <MenuSeparator />
        <MenuGroup label="Show">
          <MenuCheckboxItem defaultChecked>Show weekends</MenuCheckboxItem>
          <MenuCheckboxItem>Show holidays</MenuCheckboxItem>
        </MenuGroup>
        <MenuRadioGroup label="Order" defaultValue="new">
          <MenuRadioItem value="new">Newest first</MenuRadioItem>
          <MenuRadioItem value="old">Oldest first</MenuRadioItem>
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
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

/** The states of the field for amounts, by name. */
export const amountStates = {
  empty: { placeholder: "0" },
  filled: { defaultValue: 18500 },
  dollars: { currency: "USD", defaultValue: 1234.5 },
  "long unit": { currency: "TWD", defaultValue: 1234 },
  required: { required: true },
  "read-only": { readOnly: true, defaultValue: 18500 },
  disabled: { disabled: true, defaultValue: 18500 },
  invalid: { defaultValue: 18500 },
} satisfies Record<string, ComponentProps<typeof AmountField>>;

/** Every state of the field for amounts, on a card like in the design. */
export const AmountFields = () => (
  <Card>
    {Object.entries(amountStates).map(([name, state]) => (
      <Field key={name} label={name} error={name === "invalid" ? "No such amount." : undefined}>
        <AmountField {...state} />
      </Field>
    ))}
  </Card>
);

/** Amounts as a server component would write them, and one that the product holds. */
export function AmountsFromServer({ onValue = () => {} }: { onValue?: (value: unknown) => void }) {
  const [held, setHeld] = useState<number | null>(1000);
  return (
    <MessagesProvider messages={koMessages}>
      <form>
        <Field label="금액">
          <AmountField name="amount" defaultValue={12000} />
        </Field>
        <Field label="여행">
          <AmountField name="trip" currency="USD" defaultValue={12.5} />
        </Field>
        <Field label="빈칸">
          <AmountField name="empty" />
        </Field>
        <Field label="직접">
          <AmountField
            value={held}
            onValueChange={(value) => {
              setHeld(value);
              onValue(value);
            }}
          />
        </Field>
      </form>
    </MessagesProvider>
  );
}

/** The states of a checkbox and a switch, by name. */
export const checkStates = {
  off: {},
  on: { control: { defaultChecked: true } },
  described: { field: { description: "You can change it later." } },
  required: { control: { required: true } },
  "invalid off": { field: { error: "Turn it on first." } },
  "invalid on": { field: { error: "Turn it off first." }, control: { defaultChecked: true } },
  "read-only off": { control: { readOnly: true } },
  "read-only on": { control: { readOnly: true, defaultChecked: true } },
  "disabled off": { control: { disabled: true } },
  "disabled on": { control: { disabled: true, defaultChecked: true } },
} satisfies Record<
  string,
  {
    field?: { description?: string; error?: string };
    control?: ComponentProps<typeof Switch>;
  }
>;

/** Every state of the checkbox and the switch, and a group, on a card like in the design. */
export const Checks = () => (
  <Card>
    {Object.entries(checkStates).map(([name, state]) => {
      const field = "field" in state ? state.field : {};
      const control = "control" in state ? state.control : {};
      return (
        <div key={name}>
          <Field label={`${name} checkbox`} {...field}>
            <Checkbox {...control} />
          </Field>
          <Field label={`${name} switch`} {...field}>
            <Switch {...control} />
          </Field>
        </div>
      );
    })}
    {[{}, { readOnly: true }, { disabled: true }].map((state) => {
      const name = ["mixed", ...Object.keys(state)].join(" ");
      return (
        <Field key={name} label={name}>
          <Checkbox indeterminate {...state} />
        </Field>
      );
    })}
    {["days", "invalid days"].map((name) => (
      <Field key={name} label={name} error={name === "days" ? undefined : "Pick another one."}>
        <CheckboxGroup required defaultValue={["mon"]}>
          <Field label={`${name} Monday`}>
            <Checkbox value="mon" />
          </Field>
          <Field label={`${name} Tuesday`}>
            <Checkbox value="tue" />
          </Field>
        </CheckboxGroup>
      </Field>
    ))}
  </Card>
);

/** What a server component would write, and some that the product holds. */
export function ChecksFromServer({
  onValue = () => {},
}: {
  onValue?: (name: string, value: unknown) => void;
}) {
  const [agreed, setAgreed] = useState(false);
  const [alerts, setAlerts] = useState(true);
  const [days, setDays] = useState<readonly string[]>(["mon"]);
  const week = Object.entries({ mon: "월", tue: "화", wed: "수" });
  return (
    <MessagesProvider messages={koMessages}>
      <form>
        <Field label="동의" description="나중에 바꿀 수 있어요." error="동의해 주세요.">
          <Checkbox name="agree" required />
        </Field>
        <Field label="알림">
          <Switch name="alerts" defaultChecked />
        </Field>
        <Field label="잠긴 동의">
          <Checkbox name="locked" readOnly defaultChecked />
        </Field>
        <Field label="직접 동의">
          <Checkbox
            checked={agreed}
            onCheckedChange={(it) => {
              setAgreed(it);
              onValue("agreed", it);
            }}
          />
        </Field>
        <Field label="직접 알림">
          <Switch
            checked={alerts}
            onCheckedChange={(it) => {
              setAlerts(it);
              onValue("alerts", it);
            }}
          />
        </Field>
        <Field label="쉬는 날">
          <CheckboxGroup name="days" defaultValue={["mon"]} required>
            {week.map(([value, label]) => (
              <Field key={value} label={label}>
                <Checkbox value={value} />
              </Field>
            ))}
          </CheckboxGroup>
        </Field>
        <Field label="직접 고른 날">
          <CheckboxGroup
            name="held"
            value={days}
            onValueChange={(it) => {
              setDays(it);
              onValue("days", it);
            }}
          >
            {week.map(([value, label]) => (
              <Field key={value} label={`직접 ${label}`}>
                <Checkbox value={value} />
              </Field>
            ))}
          </CheckboxGroup>
        </Field>
      </form>
    </MessagesProvider>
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

const screenIcons = [<ChartNoAxesColumn />, <Lines />, <Plus />];

/** The links to the main screens at the bottom of the design. The second one shows now. */
export const MainTabs = ({
  names = ["요약", "내역", "추가"],
  ...props
}: { names?: string[] } & Omit<ComponentProps<typeof BottomTabs>, "children">) => (
  <BottomTabs {...props}>
    {names.map((name, index) => (
      <BottomTabsItem
        key={name}
        icon={screenIcons[index % 3]}
        current={index === 1}
        render={<a href={`#${name}`} />}
      >
        {name}
      </BottomTabsItem>
    ))}
  </BottomTabs>
);

/** Tabs in both directions, with one that is chosen, disabled, or a link. */
export const TabStates = () =>
  (["horizontal", "vertical"] as const).map((orientation) => (
    <Tabs key={orientation} defaultValue="month" orientation={orientation}>
      <TabsList aria-label={`Period ${orientation}`}>
        <TabsTab value="month">월별</TabsTab>
        <TabsTab value="year">연도별 Year</TabsTab>
        <TabsTab value="link" render={<a href="#link" />}>
          링크
        </TabsTab>
        <TabsTab value="week" disabled>
          주별
        </TabsTab>
      </TabsList>
      {["month", "year", "link", "week"].map((value) => (
        <TabsPanel key={value} value={value} keepMounted={value === "year"}>
          {value === "year" ? <a href="#year">{value}</a> : value}
        </TabsPanel>
      ))}
    </Tabs>
  ));

/** The months of a year: more than fit on a phone. */
export const ManyTabs = (
  props: Pick<TabsProps, "activation" | "orientation" | "onValueChange"> &
    ({ value: string } | { defaultValue: string }),
) => {
  const months = Array.from({ length: 12 }, (_, index) => `${index + 1}`);
  return (
    <Tabs {...props}>
      <TabsList aria-label="Months">
        {months.map((month) => (
          <TabsTab key={month} value={month}>{`${month}월`}</TabsTab>
        ))}
      </TabsList>
      {months.map((month) => (
        <TabsPanel key={month} value={month}>{`${month}월에 쓴 돈`}</TabsPanel>
      ))}
    </Tabs>
  );
};

/** The states of the bar, by name. */
export const barStates = {
  empty: { kind: "progress", value: 0 },
  "a little": { kind: "meter", value: 1 },
  most: { kind: "meter", value: 1184300, max: 1500000 },
  full: { kind: "progress", value: 100 },
  over: { kind: "meter", value: 1800000, max: 1500000 },
  "over nothing": { kind: "meter", value: 5000, max: 0 },
  replaced: { kind: "meter", value: 3, max: 5, valueText: "3 of 5 days" },
  endless: { kind: "progress", indeterminate: true },
} satisfies Record<string, ComponentProps<typeof ProgressBar>>;

/** Every state of the bar, on a card like in the design. */
export const Bars = () => (
  <Card>
    {Object.entries(barStates).map(([name, state]) => (
      <ProgressBar key={name} label={name} {...state} />
    ))}
    <ProgressBar kind="meter" aria-label="alone" value={79} />
  </Card>
);

/** What is there before a list has loaded. */
export const Loading = () => (
  <MessagesProvider messages={koMessages}>
    <SkeletonGroup>
      <TideCard>
        <Skeleton />
        <Skeleton variant="box" />
        <Skeleton />
      </TideCard>
    </SkeletonGroup>
  </MessagesProvider>
);

/** A list without anything in it. */
export const Nothing = () => (
  <TideCard>
    <EmptyState
      icon={<Soup />}
      description="Add the first one."
      action={
        <>
          <Button size="small">Add</Button>
          <Button size="small" variant="subtle">
            Import
          </Button>
        </>
      }
      render={<h3>No expenses yet</h3>}
    />
  </TideCard>
);

export const bannerTones = ["info", "success", "warning", "danger"] as const;

/** A banner of every kind, there from the start. */
export const Banners = () =>
  bannerTones.map((tone) => (
    <Banner key={tone} tone={tone}>
      {`${tone} message`}
    </Banner>
  ));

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

/** A dialog with every part, as a question. */
export const Question = ({ defaultOpen = false }: { defaultOpen?: boolean }) => (
  <MessagesProvider messages={koMessages}>
    <Dialog role="alertdialog" defaultOpen={defaultOpen}>
      <DialogTrigger render={<Button tone="danger">Delete</Button>} />
      <DialogContent>
        <DialogTitle>Delete the entry?</DialogTitle>
        <DialogClose />
        <DialogDescription>It is gone for good.</DialogDescription>
        <DialogActions>
          <DialogClose render={<Button variant="subtle">Cancel</Button>} />
          <Button tone="danger">Delete it</Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  </MessagesProvider>
);

/** What the server can be asked to render. */
export const fixtures = {
  question: <Question />,
  openQuestion: <Question defaultOpen />,
  menus: <TwoMenus />,
  menu: <WholeMenu defaultOpen />,
  buttons: <Buttons />,
  iconButtons: <IconButtons />,
  icons: <Icons />,
  messages: <Messages />,
  fields: <FieldsFromServer />,
  filledFields: <FilledFields />,
  amounts: <AmountsFromServer />,
  checks: <ChecksFromServer />,
  choices: <Choices />,
  dates: <Dates />,
  badges: <Badges />,
  history: <History />,
  rows: <Rows />,
  bottomTabs: <MainTabs />,
  tabs: <TabStates />,
  toast: <Toast />,
  bars: <Bars />,
  loading: <Loading />,
  nothing: <Nothing />,
  banners: <Banners />,
};
