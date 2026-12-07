"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card mx-auto max-w-md py-10 text-center">
      <p className="text-5xl" aria-hidden="true">🌧️</p>
      <h1 className="mt-2 text-xl font-bold">Something went wrong</h1>
      <p className="text-sm text-muted">Please try again. If it keeps happening, refresh the page.</p>
      <button type="button" onClick={reset} className="btn-primary mt-4">Try again</button>
    </div>
  );
}
