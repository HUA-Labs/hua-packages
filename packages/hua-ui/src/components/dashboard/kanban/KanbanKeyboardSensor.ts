import {
  KeyboardCode,
  KeyboardSensor,
  type KeyboardSensorProps,
} from "@dnd-kit/core";
import { getOwnerDocument } from "@dnd-kit/utilities";

const keyboardCodes = {
  start: [KeyboardCode.Space, KeyboardCode.Enter],
  end: [KeyboardCode.Space, KeyboardCode.Enter, KeyboardCode.Tab],
  cancel: [KeyboardCode.Esc],
};
// Only the sensor's retirement dispatch can produce this code.
const retireCode = "KanbanKeyboardSensorRetire" as KeyboardCode;
const directions = new Set<string>([
  KeyboardCode.Up,
  KeyboardCode.Down,
  KeyboardCode.Left,
  KeyboardCode.Right,
]);
const terminalKeys = new Set<string>([
  ...keyboardCodes.end,
  ...keyboardCodes.cancel,
]);

type KanbanKeyboardSensorProps = Omit<KeyboardSensorProps, "options"> & {
  options: KeyboardSensorProps["options"] & {
    cleanup: { current: (() => void) | null };
  };
};

/** Let dnd-kit measure the current move before receiving the next key. */
export class KanbanKeyboardSensor extends KeyboardSensor {
  constructor(props: KanbanKeyboardSensorProps) {
    const document = getOwnerDocument(props.event.target);
    const view = document.defaultView!;
    const pending: KeyboardEvent[] = [];
    const activeCodes = { ...keyboardCodes };
    let closed = false;
    let listenerReady = false;
    let initialCoordinates: Parameters<KeyboardSensorProps["onStart"]>[0];
    let frame: number | undefined;
    let replayed: KeyboardEvent | undefined;
    let terminalQueued = false;

    function close() {
      if (closed) return false;
      closed = true;
      document.removeEventListener("keydown", capture, true);
      if (frame !== undefined) view.cancelAnimationFrame(frame);
      pending.length = 0;
      activeCodes.end = [];
      activeCodes.cancel = [];
      props.options.cleanup.current = null;
      return true;
    }

    function retireNative() {
      // Use the native cancel path to remove its own listeners, even if its
      // deferred document listener only attached after the board came down.
      activeCodes.cancel = [retireCode];
      document.dispatchEvent(
        new view.KeyboardEvent("keydown", { code: retireCode }),
      );
      activeCodes.cancel = [];
    }

    function schedule() {
      if (
        closed ||
        !listenerReady ||
        frame !== undefined ||
        pending.length === 0
      )
        return;
      frame = view.requestAnimationFrame(() => {
        frame = undefined;
        const context = props.context.current;
        if (
          context.active?.id === props.active &&
          context.scrollAdjustedTranslate &&
          (terminalKeys.has(pending[0].code) || context.collisionRect)
        ) {
          replayed = new view.KeyboardEvent("keydown", pending.shift());
          // The native listener consumes the key without reactivating the card.
          document.dispatchEvent(replayed);
          replayed = undefined;
        }
        schedule();
      });
    }

    function capture(event: KeyboardEvent) {
      const terminal = terminalKeys.has(event.code);
      if (
        closed ||
        event === replayed ||
        (!terminal && !directions.has(event.code))
      ) {
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      if (terminalQueued) return;
      terminalQueued = terminal;
      pending.push(event);
      schedule();
    }

    super({
      ...props,
      options: {
        ...props.options,
        keyboardCodes: activeCodes,
        coordinateGetter(event, args) {
          return closed
            ? undefined
            : props.options.coordinateGetter?.(event, args);
        },
      },
      onStart(coordinates) {
        initialCoordinates = coordinates;
      },
      onEnd() {
        if (close()) props.onEnd();
      },
      onCancel() {
        if (close()) props.onCancel();
      },
    });

    const dispose = () => {
      if (close() && listenerReady) retireNative();
    };
    props.options.cleanup.current = dispose;
    document.addEventListener("keydown", capture, true);
    // The native sensor queued its document listener during construction.
    view.setTimeout(() => {
      listenerReady = true;
      if (closed) retireNative();
      else schedule();
    });
    // User code in onStart can synchronously unmount the board.
    try {
      props.onStart(initialCoordinates!);
    } catch (error) {
      dispose();
      throw error;
    }
  }
}
