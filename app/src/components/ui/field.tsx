import { cn } from "@/lib/cn";

const control =
  "w-full rounded-sm border border-line2 bg-bg px-3 text-ink placeholder:text-ink3 outline-none transition-colors focus:border-ink3 focus-visible:outline-2 focus-visible:outline-lime aria-invalid:border-red";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(control, "h-10 text-sm", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(control, "min-h-20 py-2 text-sm", className)} {...props} />;
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-1.5 block text-[13px] text-ink2", className)} {...props} />;
}

export function Hint({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("mt-1.5 text-[12px] text-ink3", className)} {...props} />;
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-sm border border-red/30 bg-red/5 px-3 py-2 text-[13px] text-red">
      {message}
    </p>
  );
}
