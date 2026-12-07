"use client";

/** Opens the browser print dialog; users pick "Save as PDF". */
export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn-primary">
      ⬇️ {label}
    </button>
  );
}
