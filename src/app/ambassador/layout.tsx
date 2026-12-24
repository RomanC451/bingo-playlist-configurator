import Link from "next/link";

export default function AmbassadorLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-full bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <Link href="/ambassador" className="font-semibold text-emerald-700 dark:text-emerald-400">
            Bingo ambassadors
          </Link>
          <Link href="/login" className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200">
            Organizer sign in
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl px-4 py-8">{children}</main>
    </div>
  );
}
