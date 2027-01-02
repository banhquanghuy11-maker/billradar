import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-11 md:h-10 w-full min-w-0 rounded-2xl border-2 border-slate-200 bg-white px-3.5 py-1.5 text-base font-bold text-foreground transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-bold file:text-foreground placeholder:font-semibold placeholder:text-slate-400 focus-visible:border-[#10B981] focus-visible:ring-2 focus-visible:ring-emerald-500/20 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 md:text-sm dark:bg-[#162329] dark:border-[#2A3E48] dark:text-slate-50 dark:placeholder:text-slate-400 dark:focus-visible:border-[#10B981]",
        className
      )}
      {...props}
    />
  )
}

export { Input }
