/**
 * Safely releases accidental body/html scroll locks when no modal dialog is open.
 */
export function unlockPageScroll(): void {
  if (typeof document === "undefined") return;
  const hasOpenModal = Boolean(document.querySelector('[aria-modal="true"]'));
  if (hasOpenModal) return;

  if (document.body) {
    if (document.body.style.overflow === "hidden") {
      document.body.style.overflow = "";
    }
    if (document.body.style.touchAction) {
      document.body.style.touchAction = "";
    }
  }

  if (document.documentElement && document.documentElement.style.overflow === "hidden") {
    document.documentElement.style.overflow = "";
  }
}
