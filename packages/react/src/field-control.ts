import {
  type AriaAttributes,
  createContext,
  type RefObject,
  use,
  useEffect,
  useLayoutEffect,
  useReducer,
  useState,
} from "react";
import { announce } from "./announce.ts";
import { join } from "./join.ts";
import type { Keeper } from "./use-kept.ts";
import { type Control, type ErrorMessages, recheck, watch } from "./validation.ts";

/** What a `Field` and the control inside it know of each other. */
export interface FieldLink {
  /** For the control, unless the product gives it one of its own. */
  controlId: string;
  labelId: string;
  /** Missing when there is no description. */
  descriptionId: string | undefined;
  errorId: string;
  /** Is there an error now, from whatever source? */
  isInvalid: boolean;
  /** The control is there now, maybe with an `id` of the product. Returns a way to undo it. */
  connect(id: string | undefined): () => void;
  setError(error: string | undefined): void;
  changed(): void;
  sent(): void;
  isWaiting(): boolean;
}

export const FieldContext = createContext<FieldLink | undefined>(undefined);

export interface FieldControlOptions {
  /** Name of the component, for warnings. */
  component: string;
  /** The tag that the browser checks and sends. */
  input: RefObject<Control["input"] | null>;
  /** The tag that takes focus, if it is another one. */
  target?: RefObject<HTMLElement | null> | undefined;
  /**
   * Do the returned attributes go to a group around `target`? Then the group has the name,
   * and the behavior that holds it checks that.
   */
  isGroup?: boolean;
  /** Runs the function of the product with the value as it is right now. */
  validate: (() => string | undefined) | undefined;
  errorMessages: ErrorMessages | undefined;
  /** From `useKept`, if the product can hold the value. */
  keeper?: Keeper | undefined;
  /** What the product wrote on the control itself. */
  own: {
    id?: string | undefined;
    "aria-describedby"?: string | undefined;
    "aria-invalid"?: AriaAttributes["aria-invalid"];
    "aria-label"?: string | undefined;
    "aria-labelledby"?: string | undefined;
  };
}

/**
 * Connects a control with the `Field` around it, and checks its value when its form is
 * sent. Returns the attributes for the tag that takes focus. Everything that can be inside
 * a `Field` uses this, and works without one too.
 */
export function useFieldControl(options: FieldControlOptions) {
  const { component, input, target, isGroup, validate, errorMessages, keeper, own } = options;
  const field = use(FieldContext);
  const [ownError, setOwnError] = useState<string>();
  const [control] = useState(() => createControl());
  // Unlike a new state, this alone changes nothing on the page. A reducer runs while drawing.
  const [, probe] = useReducer(
    (_: undefined, onDraw: () => void) => onDraw() as undefined,
    undefined,
  );
  const isInvalid = field?.isInvalid ?? ownError !== undefined;

  useLayoutEffect(() => {
    control.current = { input, target, validate, errorMessages, keeper, field, setOwnError, probe };
  });
  useLayoutEffect(() => {
    const stop = watch(control);
    // React can take effects back and run them again, while the control stays the same.
    if (control.error !== undefined) control.draw();
    return () => {
      stop();
      control.silence();
      // The `Field` can outlive the control.
      control.current.field?.setError(undefined);
    };
  }, [control]);
  // The product can change the value, the rules or its function without any event.
  useEffect(() => recheck(control));

  const connect = field?.connect;
  useLayoutEffect(() => connect?.(own.id), [connect, own.id]);

  const isUnplaced = !field && Boolean(validate || errorMessages);
  const isNamedTwice = field !== undefined && own["aria-label"] !== undefined;
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    if (isUnplaced) {
      console.error(
        `<${component}>: \`validate\` and \`errorMessages\` need a <Field> around it. Without one there is no place for the message.`,
      );
    }
    if (isNamedTwice) {
      console.error(
        `<${component}>: its \`aria-label\` has no effect inside a <Field>, because the \`label\` of the <Field> is the name. Leave it out.`,
      );
    }
    if (!isGroup && (target?.current ?? input.current)) {
      const tag = (target?.current ?? input.current) as HTMLElement;
      if (!isNamed(tag)) {
        console.error(
          `<${component}>: it has no name for screen readers. Put it into a <Field>, or give it an \`aria-label\`.`,
        );
      }
    }
  }, [component, isUnplaced, isNamedTwice, input, target, isGroup]);

  return {
    // What field.css.ts looks at. An item inside of the control must not have it.
    "data-tide-control": field ? "" : undefined,
    id: own.id ?? field?.controlId,
    "aria-labelledby": own["aria-labelledby"] ?? field?.labelId,
    "aria-describedby": join(
      own["aria-describedby"],
      field?.descriptionId,
      field?.isInvalid && field.errorId,
    ),
    "aria-invalid": isInvalid || own["aria-invalid"],
    "data-invalid": isInvalid ? "" : undefined,
  };
}

const isNamed = (tag: HTMLElement) =>
  ["aria-label", "aria-labelledby", "title"].some((it) => tag.getAttribute(it)?.trim()) ||
  ((tag as HTMLInputElement).labels?.length ?? 0) > 0;

type Latest = Pick<
  FieldControlOptions,
  "input" | "target" | "validate" | "errorMessages" | "keeper"
> & {
  field: FieldLink | undefined;
  setOwnError(error: string | undefined): void;
  probe(onDraw: () => void): void;
};

/** Stays the same for as long as the component is there, and reads what it needs from `current`. */
function createControl(): Control & { current: Latest; silence: () => void } {
  return {
    current: undefined as unknown as Latest,
    error: undefined,
    /** Takes back what `say` said. */
    silence() {},
    get input() {
      return this.current.input.current as Control["input"];
    },
    get target() {
      return this.current.target?.current ?? this.current.input.current;
    },
    get hasPlace() {
      return this.current.field !== undefined;
    },
    get errorMessages() {
      return this.current.errorMessages;
    },
    validate() {
      return this.current.validate?.();
    },
    draw() {
      // Said again with every letter, an error that changes while typing would be noise.
      this.silence();
      this.current.field?.setError(this.error);
      this.current.setOwnError(this.error);
    },
    keep() {
      return this.current.keeper?.keep() ?? false;
    },
    letGo() {
      this.current.keeper?.letGo();
    },
    probe(onDraw) {
      this.current.probe(onDraw);
    },
    say() {
      this.silence();
      // Without the label: the cursor is in the field, so that is known.
      const { error, target } = this;
      if (error !== undefined && target) this.silence = announce(error, target);
    },
    changed() {
      this.current.field?.changed();
    },
    sent() {
      this.current.field?.sent();
    },
    isWaiting() {
      return this.current.field?.isWaiting() ?? false;
    },
  };
}
