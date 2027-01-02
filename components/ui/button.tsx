import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-2xl border border-transparent bg-clip-padding text-sm font-semibold tracking-tight whitespace-nowrap transition-all duration-150 outline-none select-none cursor-pointer touch-manipulation focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/35 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-emerald-600 text-white shadow-sm shadow-emerald-600/20 hover:bg-emerald-700 active:scale-[0.98] dark:bg-emerald-600 dark:hover:bg-emerald-500",
        accent:
          "bg-rose-600 text-white shadow-sm shadow-rose-600/20 hover:bg-rose-700 active:scale-[0.98]",
        outline:
          "border-slate-200/80 bg-white text-slate-900 shadow-2xs hover:bg-slate-50 active:scale-[0.98] dark:border-white/10 dark:bg-[#131A26] dark:text-slate-100 dark:hover:bg-slate-800",
        secondary:
          "bg-slate-100 text-slate-800 hover:bg-slate-200/80 active:scale-[0.98] dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700",
        ghost:
          "border-0 font-medium hover:bg-slate-100 hover:text-foreground aria-expanded:bg-slate-100 aria-expanded:text-foreground dark:hover:bg-white/8 dark:aria-expanded:bg-white/8",
        destructive:
          "bg-rose-600 text-white shadow-sm shadow-rose-600/20 hover:bg-rose-700 active:scale-[0.98]",
        link: "border-0 text-primary underline-offset-4 hover:underline",
      },
      size: {
        default:
          "min-h-11 sm:min-h-10 gap-1.5 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "min-h-9 sm:min-h-7 gap-1 rounded-xl px-3 sm:px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3.5 sm:[&_svg:not([class*='size-'])]:size-3",
        sm: "min-h-10 sm:min-h-9 gap-1.5 rounded-xl px-3.5 sm:px-3 text-xs sm:text-[0.84rem] [&_svg:not([class*='size-'])]:size-3.5",
        lg: "min-h-12 gap-2 rounded-2xl px-5 text-sm sm:text-base",
        icon: "size-11 sm:size-9 rounded-xl",
        "icon-xs":
          "size-10 sm:size-7 rounded-xl [&_svg:not([class*='size-'])]:size-4 sm:[&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-11 sm:size-8 rounded-xl",
        "icon-lg": "size-12 sm:size-11 rounded-2xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
