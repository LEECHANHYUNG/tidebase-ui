"use client";

import {
  type HTMLAttributes,
  type ReactNode,
  type Ref,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { announce as say } from "./announce.ts";
import * as styles from "./banner.css.ts";
import { Icon } from "./icon.tsx";
import { IconButton } from "./icon-button.tsx";
import { join } from "./join.ts";
import { useMessages } from "./messages.tsx";
import { useMergedRefs } from "./render.ts";
import { rememberPlace } from "./restore-focus.ts";
import { visuallyHidden } from "./shared.css.ts";
import { watchShown } from "./watch-shown.ts";

export interface BannerProps extends HTMLAttributes<HTMLDivElement> {
  /** The message. Its color and icon only repeat what kind it is. */
  children: ReactNode;
  /**
   * What kind of message it is. `warning` and `danger` are important: screen readers interrupt
   * what they are saying to read one that appears later.
   * @default "info"
   */
  tone?: "info" | "success" | "warning" | "danger";
  /**
   * What screen readers say before the message, because they do not say its color or icon.
   * Without it, it is the word that `<MessagesProvider>` has for the `tone`.
   */
  toneLabel?: string | undefined;
  /** Whether it shows. Without it the banner remembers by itself that it was closed. */
  open?: boolean | undefined;
  /**
   * Whether it shows at first, when it remembers that by itself.
   * @default true
   */
  defaultOpen?: boolean | undefined;
  /**
   * Runs when the user presses the button that closes it. With `open` it stays until `open` is
   * `false`.
   */
  onOpenChange?: ((open: boolean, details: { reason: "close-button" }) => void) | undefined;
  /**
   * Whether screen readers are told of it when it appears. They are never told of one that is
   * in the HTML of the server, or on the page from its first moment. In the browser nobody can
   * tell a new message from one that belongs to a page or a tab that has just been opened: say
   * `false` for the latter. Say it also for one on the first screen of an app without a server
   * whose HTML shows something before that, such as "Loading": that looks like a page too.
   * @default true
   */
  announce?: boolean | undefined;
  /**
   * What the button that closes it is called. Without it, it is the word that
   * `<MessagesProvider>` has for it.
   * @default "Close"
   */
  closeLabel?: string | undefined;
  /** Receives the `<div>` around everything. */
  ref?: Ref<HTMLDivElement> | undefined;
}

/** How long the words for screen readers stay after they were said. */
const SAID = 5000;

const never = () => () => {};

/** Nothing is on it yet: the browser draws the first screen of an app without a server. */
const isPageEmpty = () =>
  // biome-ignore lint/performance/useDomNodeTextContent: `textContent` has scripts and what is hidden.
  document.body.innerText.trim() === "" &&
  !document.body.querySelector("a, button, img, input, select, textarea");

/** Has to outlive the tag of the banner, to know why that goes away. */
interface Life {
  /** The last press of the button that closes it, as long as that has not closed it. */
  press: "now" | "earlier" | undefined;
  isMounted: boolean;
}

/** A message in the page that stays until the user closes it. */
export function Banner({
  open,
  defaultOpen = true,
  onOpenChange,
  announce = true,
  ...props
}: BannerProps) {
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const isOpen = open ?? ownOpen;

  // `true` on the server, and while React takes over what the server sent.
  const isFromServer = useSyncExternalStore(
    never,
    () => false,
    () => true,
  );
  const [isNews, setNews] = useState(() => !isFromServer && !isPageEmpty());
  // Whatever was closed is news once it opens again.
  if (!isOpen && !isNews) setNews(true);

  const life = useRef<Life>({ press: undefined, isMounted: false });
  useLayoutEffect(() => {
    const { current } = life;
    current.isMounted = true;
    return () => {
      current.isMounted = false;
    };
  }, []);

  if (!isOpen) return null;
  return (
    <OpenBanner
      {...props}
      isNews={isNews && announce}
      setNews={setNews}
      life={life}
      onClose={() => {
        life.current.press = "now";
        // By then React has drawn what the product does right away.
        setTimeout(() => {
          if (life.current.press) life.current.press = "earlier";
        });
        setOwnOpen(false);
        onOpenChange?.(false, { reason: "close-button" });
      }}
    />
  );
}

interface OpenBannerProps
  extends Omit<BannerProps, "announce" | "defaultOpen" | "onOpenChange" | "open"> {
  isNews: boolean;
  setNews: (isNews: boolean) => void;
  life: RefObject<Life>;
  onClose: () => void;
}

/** A component of its own, because its effects have to end before its tag is gone. */
function OpenBanner({
  tone = "info",
  toneLabel,
  closeLabel,
  isNews,
  setNews,
  life,
  onClose,
  className,
  children,
  ref,
  ...props
}: OpenBannerProps) {
  const messages = useMessages();
  const node = useRef<HTMLElement>(null);
  const message = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const isImportant = tone === "warning" || tone === "danger";
  const kind = toneLabel || (tone === "danger" ? messages.important : messages[tone]);

  useLayoutEffect(() => {
    const banner = node.current as HTMLElement;
    const { current } = life;
    // One that opens again has not been pressed yet.
    current.press = undefined;
    return () => {
      const root = banner.getRootNode() as Document | ShadowRoot;
      if (!banner.contains(root.activeElement)) return;
      const place = rememberPlace(banner);
      // Once React is done, also with what the product does in an effect of its own.
      queueMicrotask(() => {
        // An <Activity> only hid it.
        if (banner.isConnected) return;
        if (!current.isMounted) {
          // It went away with the page. A product that has saved the press takes it away late
          // too, but then nothing new comes instead of it.
          if (!current.press || (current.press === "earlier" && place.isTaken())) return;
        }
        const { activeElement } = document;
        if (!activeElement || activeElement === document.body) place.focus();
      });
    };
  }, [life]);

  useEffect(() => {
    if (!isNews) return;
    const banner = node.current as HTMLElement;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let takeBack: (() => void) | undefined;
    let wasShown = false;
    const onShow = () => {
      wasShown = true;
      // The browser itself tells of an alert. It is less reliable with quieter messages.
      if (isImportant) return;
      // biome-ignore lint/performance/useDomNodeTextContent: `textContent` has what is hidden, and nothing between two paragraphs.
      const text = message.current?.innerText ?? "";
      takeBack = say(text.replace(/\s+/g, " ").trim(), banner);
      timer = setTimeout(takeBack, SAID);
    };
    /** When it shows again it is no news anymore. The browser would read an alert once more. */
    const onHide = () => {
      if (wasShown && banner.isConnected && !banner.checkVisibility()) setNews(false);
    };
    const stop = watchShown(banner, onShow, onHide);
    return () => {
      stop();
      clearTimeout(timer);
      takeBack?.();
      // An <Activity> may have hidden it. In strict mode a dialog around it can be closed for this
      // moment only.
      queueMicrotask(onHide);
    };
  }, [isNews, isImportant, setNews]);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" || content.current?.textContent?.trim()) return;
    console.error(
      "<Banner>: it has no text. Not everyone can tell what a color or an icon means, so write it out.",
    );
  });

  return (
    <div
      {...props}
      ref={useMergedRefs(node, ref as Ref<HTMLElement> | undefined)}
      className={join(styles.root, styles.tones[tone], className)}
    >
      {/* Without the button, or its name would be read as part of the message. */}
      <div
        ref={message}
        role={isNews && isImportant ? "alert" : undefined}
        className={styles.message}
      >
        <span className={styles.mark}>
          <Icon tone={tone}>
            <Mark tone={tone} />
          </Icon>
        </span>
        <span className={visuallyHidden}>{kind}</span>{" "}
        <div ref={content} className={styles.content}>
          {children}
        </div>
      </div>
      <IconButton
        label={closeLabel || messages.close}
        variant="subtle"
        tone="neutral"
        onClick={onClose}
      >
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="m6 6 12 12M18 6 6 18" {...stroke} />
        </svg>
      </IconButton>
    </div>
  );
}

const stroke = {
  stroke: "currentColor",
  strokeWidth: 2.25,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** Each has an outline of its own, for those who cannot tell the colors apart. */
const MARKS = {
  info: "M12 11v5.5m0-9v.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  success: "m8 12.5 2.75 2.75L16 9.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  warning: "M12 9.5v4m0 3.25v.01M12 3.5 2.5 20h19L12 3.5Z",
  danger: "M12 7.5v5m0 3.75v.01M8.3 3h7.4L21 8.3v7.4L15.7 21H8.3L3 15.7V8.3L8.3 3Z",
};

const Mark = ({ tone }: { tone: keyof typeof MARKS }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d={MARKS[tone]} {...stroke} />
  </svg>
);
