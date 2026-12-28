import Image from "next/image";
import Link from "next/link";
import bingoBanner from "../../../public/bannner.png";
import { buttonClassName } from "@/components/ui/button";
import { ambassadorCopy } from "@/lib/ambassadors/copy";
import { AMBASSADOR_ROUTES } from "@/lib/ambassadors/routes";
import { currentAmbassadorId } from "@/lib/ambassadors/session";

const PRIMARY_LINK = buttonClassName({
  size: "lg",
  className: "min-h-11 w-full !bg-[#d4146a] !text-white hover:!bg-[#b01058] sm:w-auto",
});
const SECONDARY_LINK = buttonClassName({
  variant: "outline",
  size: "lg",
  className: "min-h-11 w-full bg-[#fffaf1] text-[#1c1914] sm:w-auto",
});

export default async function AmbassadorLandingPage() {
  const copy = ambassadorCopy.ro;
  // Signed-in ambassadors still see this page so browser Back from the account lands here instead of bouncing.
  const signedIn = Boolean(await currentAmbassadorId());
  const steps = [copy.landingStepJoin, copy.landingStepCode, copy.landingStepScore];

  return (
    <div className="space-y-4">
      <div className="rounded-[28px] border border-[#e4d3b4] bg-[linear-gradient(180deg,#fff4c8_0%,#fffaf1_58%)] px-4 py-4 shadow-[0_18px_40px_rgba(28,25,20,0.08)] sm:px-6 sm:py-5">
        <Image
          src={bingoBanner}
          alt={copy.bannerAlt}
          className="mx-auto h-20 w-auto max-w-full object-contain sm:h-28"
          priority
        />
      </div>
      <section className="rounded-[24px] border border-[#e4d3b4] bg-[#fffaf1] p-5 sm:p-6">
        <h1 className="text-2xl font-semibold tracking-tight text-[#2ec4f0] sm:text-3xl">{copy.landingTitle}</h1>
        <p className="mt-2 text-[#3f3a33]">{copy.landingLead}</p>
        <ol className="mt-4 space-y-2">
          {steps.map((step, index) => (
            <li key={step} className="flex items-start gap-3 text-sm text-[#1c1914]">
              <span
                aria-hidden="true"
                className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#d4146a] text-xs font-semibold text-white"
              >
                {index + 1}
              </span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          {signedIn ? (
            <Link href={AMBASSADOR_ROUTES.overview} className={PRIMARY_LINK}>
              {copy.openAccount}
            </Link>
          ) : (
            <>
              <Link href={AMBASSADOR_ROUTES.login} className={PRIMARY_LINK}>
                {copy.signIn}
              </Link>
              <Link href={AMBASSADOR_ROUTES.register} className={SECONDARY_LINK}>
                {copy.requestAccess}
              </Link>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
