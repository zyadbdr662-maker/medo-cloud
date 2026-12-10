export const universalPrint = (
  elementId: string = "printable-report",
  onBeforePrint?: () => void,
  onAfterPrint?: () => void
) => {
  if (onBeforePrint) onBeforePrint();
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const sourceEl =
    document.getElementById(elementId) ||
    document.getElementById("printable-invoice") ||
    document.getElementById("printable-report") ||
    document.getElementById("printable-document-canvas");

  const PORTAL_ID = "medo-universal-print-portal";
  const STYLE_ID = "medo-universal-print-style";

  const cleanupPortal = () => {
    window.removeEventListener("afterprint", cleanupPortal);
    document.getElementById(PORTAL_ID)?.remove();
    document.getElementById(STYLE_ID)?.remove();
    document.body.classList.remove("printing-invoice");
    if (onAfterPrint) onAfterPrint();
  };

  if (sourceEl) {
    document.getElementById(PORTAL_ID)?.remove();
    document.getElementById(STYLE_ID)?.remove();

    const styleEl = document.createElement("style");
    styleEl.id = STYLE_ID;
    styleEl.textContent = `
      @media screen {
        #${PORTAL_ID} { display: none !important; }
      }
      @media print {
        @page { size: auto; margin: 10mm; }
        html, body {
          background: #ffffff !important;
          color: #000000 !important;
          height: auto !important;
          min-height: 0 !important;
          overflow: visible !important;
          visibility: visible !important;
          margin: 0 !important;
          padding: 0 !important;
        }
        body > #root {
          display: none !important;
        }
        #${PORTAL_ID} {
          display: block !important;
          position: static !important;
          visibility: visible !important;
          width: 100% !important;
          max-width: 100% !important;
          height: auto !important;
          background: #ffffff !important;
          color: #000000 !important;
          padding: 10px !important;
          margin: 0 !important;
          font-family: 'Cairo', 'Tajawal', 'Tahoma', sans-serif !important;
        }
        #${PORTAL_ID} * {
          visibility: visible !important;
          color: #000000 !important;
          background: transparent !important;
          border-color: #000000 !important;
          text-shadow: none !important;
          box-shadow: none !important;
        }
        #${PORTAL_ID} .print-hide,
        #${PORTAL_ID} .print\\:hidden,
        #${PORTAL_ID} button {
          display: none !important;
        }
      }
    `;
    document.head.appendChild(styleEl);

    const portalWrapper = document.createElement("div");
    portalWrapper.id = PORTAL_ID;
    portalWrapper.dir = "rtl";
    const cloned = sourceEl.cloneNode(true) as HTMLElement;
    cloned.removeAttribute("id");
    cloned.classList.remove("hidden");
    cloned.style.display = "block";
    cloned.style.position = "static";
    cloned.style.width = "100%";
    cloned.style.maxWidth = "100%";
    cloned.style.height = "auto";
    cloned.style.overflow = "visible";
    portalWrapper.appendChild(cloned);
    document.body.appendChild(portalWrapper);
  }

  document.body.classList.add("printing-invoice");
  window.addEventListener("afterprint", cleanupPortal);

  setTimeout(() => {
    try {
      window.print();
    } finally {
      // Fallback cleanup for mobile WebViews that do not dispatch afterprint
      setTimeout(cleanupPortal, 4000);
    }
  }, 500);
};
