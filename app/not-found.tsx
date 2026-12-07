import { SearchX } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card mx-auto max-w-md py-10 text-center">
      <SearchX className="mx-auto h-12 w-12 text-muted" aria-hidden="true" />
      <h1 className="mt-2 text-xl font-bold">Page not found</h1>
      <p className="text-sm text-muted">This page does not exist or is not public.</p>
      <Link href="/" className="btn-primary mt-4">Go home</Link>
    </div>
  );
}
