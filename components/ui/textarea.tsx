import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-16 w-full rounded-2xl border-2 border-input bg-white px-3.5 py-2 text-base font-semibold text-foreground transition-colors outline-none placeholder:text-muted-foreground/80 focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-[#171C24] dark:border-[#39445B] dark:text-[#F4F6FA] dark:placeholder:text-[#8E9BB5] dark:disabled:bg-[#222938]",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
