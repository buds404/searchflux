import type { Metadata } from "next";
import { Steps } from "@/components/steps";
import { BrandForm } from "./brand-form";

export const metadata: Metadata = { title: "Add a brand" };

export default function NewBrandPage() {
  return (
    <div className="pt-10">
      <Steps current={1} />
      <h1 className="text-[28px] font-semibold leading-tight">Add a brand to track</h1>
      <p className="mb-10 mt-1 max-w-[60ch] text-sm text-ink2">
        Tell us who you are and who you compete with. Next, we suggest the questions your buyers ask AI search, and you pick
        which ones to track.
      </p>
      <BrandForm />
    </div>
  );
}
