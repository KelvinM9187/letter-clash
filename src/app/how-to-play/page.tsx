import Link from "next/link";
import { HowToPlay } from "@/components/screens/HowToPlay";

export const metadata = { title: "How to play — Letter Clash" };

export default function HowToPlayPage() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-10 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6">
      <Link href="/" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-white/60 hover:text-white">
        ← Back
      </Link>
      <HowToPlay />
    </div>
  );
}
