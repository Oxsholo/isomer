// The visitor's input, as the catalogue's cards read it. One model, in one place:
//
// - Which card is being played is decided by the most recent input of any kind: the mouse pointer travelling onto a
//   card, a tap, or keyboard focus. A newer input replaces an older one; nothing else does.
// - The mouse counts only when the pointer itself travelled: its place in the window differs from the place of the
//   previous pointer event. (The window's coordinates, not the screen's: a pointer held still keeps its place in the
//   window while the page scrolls under it, and Playwright's WebKit reported the screen's in two different spaces, a
//   first move at -9280, -9780 and the moves the scroll made at 720, 500, which read as travel.) When the page scrolls under a pointer held still (by the wheel, by a script, by keyboard
//   focus), the browser reports whatever is carried under it as entered or left, at the same place: that is not the
//   visitor's input, and it plays nothing and stops nothing. The first pointer event the page sees only tells it where
//   the pointer is.
// - Focus on a card plays it, unless a pointer press gave it (that is the press's: a tap or a click).
// - Only a second tap on the same playing link opens it. A click made by the keyboard
//   (Enter on a focused card) always opens it, whatever input came before.
//
// The window listens first (capture), so a card's own handler sees the verdict for the very event it is handling.

const at = { x: NaN, y: NaN };
// When the pointer last reached a new place (the event's own time): every event a single move fires (pointerout,
// pointerover, pointerenter, pointermove, all at the new place in one go) is that move; an event at the same place later
// (a scroll carrying something under the still pointer) is not.
let movedAt = -Infinity;
const ONE_MOVE_MS = 30;
let contact: { x: number; y: number } | null = null;
let mousePress: Element | null = null;
let armed: HTMLAnchorElement | null = null;
let pressedAt = -Infinity;

if (typeof window !== 'undefined') {
  // (the place the page's head script saw the pointer at before this script loaded: app/layout.tsx, pointerScript;
  // on a slow page a pointer rested on it before then is otherwise unknown, and its first move onto a card not counted)
  const seen = (window as Window & { __isoPtr?: [number, number] }).__isoPtr;
  if (seen) { at.x = seen[0]; at.y = seen[1]; }
  const pointer = (e: PointerEvent) => {
    if (e.type === 'pointerdown') {
      pressedAt = performance.now();
      const target = e.target as Element;
      mousePress = e.pointerType === 'mouse' ? target.closest('[data-card]') : null;
      if (mousePress || !armed?.contains(target) || target.closest('[data-badge]')) armed = null;
    }
    if (e.pointerType !== 'mouse') {
      // End the mouse gesture, including any remaining events in its 30 ms group.
      at.x = at.y = NaN;
      movedAt = -Infinity;
      contact = { x: e.clientX, y: e.clientY };
      if (e.type === 'pointercancel') { mousePress = armed = null; }
      return;
    }
    // WebKit can report a mouse at the last tap long after the click, even after
    // keyboard scrolling. It supplies neither travel nor a new mouse baseline.
    if (contact && e.type !== 'pointerdown' && Math.abs(e.clientX - contact.x) < 1 && Math.abs(e.clientY - contact.y) < 1) return;
    const moved = !Number.isNaN(at.x) && (e.clientX !== at.x || e.clientY !== at.y);
    at.x = e.clientX; at.y = e.clientY;
    // A parked mouse may report its own location before the tap echo.
    // Knowing that location is not evidence that the mouse has moved.
    if (moved || e.type === 'pointerdown') contact = null;
    if (moved) { movedAt = e.timeStamp; armed = null; }
  };
  for (const t of ['pointermove', 'pointerover', 'pointerout', 'pointerdown', 'pointerup', 'pointercancel'] as const) addEventListener(t, pointer, { capture: true, passive: true });
  // A drag or a badge press may never deliver a card click.
  addEventListener('pointerup', () => { setTimeout(() => { mousePress = null; }, 0); }, { capture: true, passive: true });
  addEventListener('keydown', () => { mousePress = armed = null; pressedAt = -Infinity; }, { capture: true, passive: true });
}

// Whether this pointer event (the native event under a React one) is the mouse pointer travelling: at the place it has
// just moved to, fired by that move.
export const travelled = (e: Event) => { const p = e as PointerEvent; return p.pointerType === 'mouse' && p.clientX === at.x && p.clientY === at.y && Math.abs(e.timeStamp - movedAt) <= ONE_MOVE_MS; };
// Enter has no click count. A mouse click has a matching mouse press.
// WebKit can send only a compatibility click over a live iframe, with no
// pointerdown and pointerType "mouse". That is still the first tap.
export function playOnTap(link: HTMLAnchorElement, click: MouseEvent, live: boolean) {
  const mouse = mousePress === link;
  mousePress = null;
  if (!click.detail || mouse) return false;
  at.x = at.y = NaN;
  movedAt = -Infinity;
  contact = { x: click.clientX, y: click.clientY };
  const open = live && armed === link;
  armed = open ? null : link;
  return !open;
}

// Whether a focus now came from a pointer press (a tap or a click focuses what it presses, just before its click):
// such a focus is the press's, judged as a press; any other focus (the keyboard, a script) is focus.
export const fromPress = () => performance.now() - pressedAt < 150;
