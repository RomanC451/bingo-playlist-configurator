import { ambassadorCopy } from "@/lib/ambassadors/copy";

export default function AmbassadorAccountLoading() {
  return <p className="text-sm text-[#5c564c]">{ambassadorCopy.ro.loadingPage}</p>;
}
