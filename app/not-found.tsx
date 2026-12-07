import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card mx-auto max-w-md py-10 text-center">
      <p className="text-5xl" aria-hidden="true">🍂</p>
      <h1 className="mt-2 text-xl font-bold">Page not found</h1>
      <p className="text-sm text-muted">This page does not exist or is not public.</p>
      <Link href="/" className="btn-primary mt-4">Go home</Link>
    </div>
  );
}
