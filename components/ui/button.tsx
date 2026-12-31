import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-2xl border-2 border-transparent bg-clip-padding text-sm font-extrabold tracking-tight whitespace-nowrap transition-all duration-100 outline-none select-none cursor-pointer touch-manipulation focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-emerald-500 text-white border-emerald-600 border-b-4 border-b-emerald-700 hover:bg-emerald-400 active:border-b-0 active:translate-y-1",
        accent:
          "bg-pink-500 text-white border-pink-600 border-b-4 border-b-pink-700 hover:bg-pink-400 active:border-b-0 active:translate-y-1",
        outline:
          "bg-white text-slate-700 border-slate-200 border-b-4 border-b-slate-300 hover:bg-slate-50 active:border-b-0 active:translate-y-1 dark:bg-card dark:text-slate-100 dark:border-slate-700 dark:border-b-slate-800 dark:hover:bg-slate-800",
        secondary:
          "bg-pink-50 text-pink-700 border-pink-200 border-b-4 border-b-pink-300 hover:bg-pink-100 active:border-b-0 active:translate-y-1 dark:bg-pink-950/50 dark:text-pink-200 dark:border-pink-800 dark:border-b-pink-900",
        ghost:
          "border-0 font-bold hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground",
        destructive:
          "bg-rose-500 text-white border-rose-600 border-b-4 border-b-rose-700 hover:bg-rose-400 active:border-b-0 active:translate-y-1",
        link: "border-0 text-primary underline-offset-4 hover:underline",
      },
      size: {
        default:
          "min-h-11 sm:min-h-10 gap-1.5 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "min-h-9 sm:min-h-7 gap-1 rounded-xl px-3 sm:px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3.5 sm:[&_svg:not([class*='size-'])]:size-3",
        sm: "min-h-11 sm:min-h-9 gap-1.5 rounded-xl px-3.5 sm:px-3 text-xs sm:text-[0.82rem] [&_svg:not([class*='size-'])]:size-3.5",
        lg: "min-h-12 sm:min-h-11 gap-2 rounded-2xl px-5 text-base",
        icon: "size-11 sm:size-9 rounded-xl",
        "icon-xs": "size-10 sm:size-7 rounded-xl [&_svg:not([class*='size-'])]:size-4 sm:[&_svg:not([class*='size-'])]:size-3.5",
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
