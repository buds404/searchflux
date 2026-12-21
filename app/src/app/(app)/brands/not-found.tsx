import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-24 text-center">
      <h1 className="text-xl font-medium">Brand not found</h1>
      <p className="mt-2 text-sm text-ink2">It may have been deleted, or it belongs to another account.</p>
      <Link href="/brands" className="mt-6 inline-block text-sm underline decoration-line2 underline-offset-4">
        Back to your brands
      </Link>
    </div>
  );
}
