import Link from "next/link";

export default function AmbassadorLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-full bg-[#f4f1e8] text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="border-b border-emerald-900/10 bg-emerald-900 text-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <Link href="/ambassador" className="font-semibold tracking-tight">
            Bingo Muzical ambassadors
          </Link>
          <Link href="/login" className="text-sm text-emerald-100 hover:text-white">
            Organizer sign in
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl px-4 py-8">{children}</main>
    </div>
  );
}
