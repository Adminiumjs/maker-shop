/**
 * Printing a page of the shop's, or only its model withdrawal form
 * (`legal.css` keeps the rest off the paper). The page's Print button is one
 * of the shop's own controls a look places (the `print` host).
 */
import { Printer } from "lucide-react";

/** Print the page, or only its model form (`legal.css` keeps the rest off the paper). */
export function printPart(part: "page" | "form"): void {
  if (typeof window === "undefined" || typeof window.print !== "function") return;
  document.body.dataset["print"] = part;
  try {
    window.print();
  } catch {
    // a browser that prints nothing (a test's) says nothing
  } finally {
    delete document.body.dataset["print"];
  }
}

export function PrintButton({ part = "page", label }: { part?: "page" | "form"; label: string }) {
  return (
    <button type="button" className="sh-button lg-print" data-noprint="" onClick={() => printPart(part)}>
      <Printer size={15} aria-hidden="true" />
      {label}
    </button>
  );
}

