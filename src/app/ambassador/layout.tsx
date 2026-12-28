import Image from "next/image";
import Link from "next/link";
import bingoLogo from "../../../public/bingo.png";
import { AmbassadorHeaderTitle } from "@/components/ambassadors/AmbassadorLanguage";
import { AmbassadorLogoutButton } from "@/components/ambassadors/AmbassadorLogoutButton";
import { AMBASSADOR_ROUTES } from "@/lib/ambassadors/routes";
import { currentAmbassadorId } from "@/lib/ambassadors/session";

export default async function AmbassadorLayout({ children }: { children: React.ReactNode }) {
  const signedIn = Boolean(await currentAmbassadorId());
  return (
    <div
      lang="ro"
      className="ambassador-shell flex min-h-dvh flex-1 flex-col text-[#1c1914]"
      style={{
        backgroundColor: "#f6efe2",
        backgroundImage:
          "radial-gradient(circle at 12% 8%, rgba(255, 79, 163, 0.16), transparent 28%), radial-gradient(circle at 92% 0%, rgba(46, 196, 240, 0.18), transparent 26%), radial-gradient(circle at 80% 100%, rgba(255, 225, 74, 0.22), transparent 30%)",
        fontFamily: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif",
      }}
    >
      <header className="bg-[#111111] text-white">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <Link href={signedIn ? AMBASSADOR_ROUTES.overview : AMBASSADOR_ROUTES.landing} className="flex items-center gap-3">
            <span className="relative block h-11 w-24 overflow-hidden sm:h-16 sm:w-36">
              <Image
                src={bingoLogo}
                alt="Bingo Muzical"
                fill
                className="scale-[1.45] object-contain object-center"
                priority
                sizes="144px"
              />
            </span>
            <AmbassadorHeaderTitle />
          </Link>
          {signedIn ? <AmbassadorLogoutButton /> : null}
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-3 sm:py-5">{children}</main>
    </div>
  );
}
