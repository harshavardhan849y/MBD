import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 pb-10 pt-20">
      <div className="orb orb-a left-[-5rem] top-12 h-40 w-40 opacity-60" />
      <div className="orb orb-b bottom-0 right-[-2rem] h-44 w-44 opacity-55" />

      <div className="panel max-w-lg p-7 text-center sm:p-8">
        <p className="eyebrow">MDB</p>
        <h1 className="mt-3 text-[2.2rem] font-semibold text-main sm:text-[2.5rem]">That page drifted away.</h1>
        <p className="mt-4 text-sm leading-7 text-muted">
          The link may be outdated, or the shared conversation no longer exists.
        </p>
        <Link href="/" className="button-primary mt-6">
          Return to MDB
        </Link>
      </div>
    </main>
  );
}
