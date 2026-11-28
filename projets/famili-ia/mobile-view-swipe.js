export const PRIMARY_NAV_VIEWS = Object.freeze([
  "accueil",
  "recherche",
  "maison",
  "alertes",
  "vos-donnees"
]);

const MIN_SWIPE_DISTANCE = 72;
const HORIZONTAL_AXIS_RATIO = 1.25;
const IGNORED_TARGETS = [
  "a",
  "button",
  "input",
  "textarea",
  "select",
  "option",
  "label",
  "form",
  "fieldset",
  "dialog",
  "[aria-modal='true']",
  "[contenteditable]:not([contenteditable='false'])",
  "[role='button']",
  "[role='textbox']",
  "[role='combobox']",
  "[role='slider']",
  "[role='spinbutton']",
  "[role='tab']",
  "[role='tablist']",
  "[data-swipe-exclude]",
  "audio",
  "video",
  "canvas"
].join(",");

export function isSmartphoneScreen(screen) {
  const { width, height } = screen || {};
  return Number.isFinite(width) && Number.isFinite(height) &&
    width > 0 && height > 0 && Math.min(width, height) <= 600;
}

export function resolveSwipeDestination(view, deltaX, deltaY) {
  const index = PRIMARY_NAV_VIEWS.indexOf(view);
  if (index < 0 || Math.abs(deltaX) < MIN_SWIPE_DISTANCE ||
      Math.abs(deltaX) <= Math.abs(deltaY) * HORIZONTAL_AXIS_RATIO) {
    return null;
  }

  return PRIMARY_NAV_VIEWS[index + (deltaX < 0 ? 1 : -1)] || null;
}

function isIgnoredTarget(target, root, getStyle) {
  const element = target?.nodeType === 1 ? target : target?.parentElement;
  if (!element || !root.contains(element) || element.closest(IGNORED_TARGETS)) return true;

  for (let ancestor = element; ancestor && ancestor !== root; ancestor = ancestor.parentElement) {
    const style = getStyle(ancestor);
    if (/(auto|scroll)/.test(style.overflowX) && ancestor.scrollWidth > ancestor.clientWidth) {
      return true;
    }
  }
  return false;
}

export function installMobileViewSwipe({
  root,
  isEnabled,
  getCurrentView,
  navigate,
  eventTarget = root.ownerDocument ?? globalThis.document,
  getSelection = () => globalThis.getSelection?.(),
  getStyle = element => globalThis.getComputedStyle(element)
}) {
  let start = null;

  const onTouchStart = event => {
    start = null;
    if (!isEnabled() || event.touches.length !== 1 ||
        !PRIMARY_NAV_VIEWS.includes(getCurrentView()) ||
        getSelection()?.isCollapsed === false ||
        isIgnoredTarget(event.target, root, getStyle)) {
      return;
    }
    const touch = event.changedTouches[0] ?? event.touches[0];
    start = {
      x: touch.clientX,
      y: touch.clientY,
      identifier: touch.identifier,
      view: getCurrentView()
    };
  };

  const onTouchEnd = event => {
    if (!start) return;
    let touch;
    for (let index = 0; index < event.changedTouches.length; index++) {
      if (event.changedTouches[index].identifier === start.identifier) {
        touch = event.changedTouches[index];
        break;
      }
    }
    if (!touch) return;

    const origin = start;
    start = null;
    if (event.touches.length !== 0 || !isEnabled() || getCurrentView() !== origin.view ||
        getSelection()?.isCollapsed === false) {
      return;
    }
    const destination = resolveSwipeDestination(
      origin.view,
      touch.clientX - origin.x,
      touch.clientY - origin.y
    );
    if (destination) navigate(destination);
  };

  const onTouchCancel = event => {
    if (!start) return;
    for (let index = 0; index < event.changedTouches.length; index++) {
      if (event.changedTouches[index].identifier === start.identifier) {
        start = null;
        return;
      }
    }
  };

  const onConcurrentTouchStart = event => {
    if (start && event.touches.length !== 1) start = null;
  };

  root.addEventListener("touchstart", onTouchStart, { passive: true });
  root.addEventListener("touchend", onTouchEnd, { passive: true });
  root.addEventListener("touchcancel", onTouchCancel, { passive: true });
  eventTarget?.addEventListener("touchstart", onConcurrentTouchStart, { capture: true, passive: true });
  eventTarget?.addEventListener("touchcancel", onTouchCancel, { capture: true, passive: true });

  return () => {
    start = null;
    root.removeEventListener("touchstart", onTouchStart);
    root.removeEventListener("touchend", onTouchEnd);
    root.removeEventListener("touchcancel", onTouchCancel);
    eventTarget?.removeEventListener("touchstart", onConcurrentTouchStart, { capture: true });
    eventTarget?.removeEventListener("touchcancel", onTouchCancel, { capture: true });
  };
}
