import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-2xl border-2 border-transparent bg-clip-padding text-sm font-extrabold tracking-tight whitespace-nowrap transition-all duration-100 outline-none select-none cursor-pointer touch-manipulation focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-emerald-500 text-white border-emerald-600 border-b-4 border-b-emerald-700 hover:bg-emerald-400 active:border-b-0 active:translate-y-[3px]",
        accent:
          "bg-rose-500 text-white border-rose-600 border-b-4 border-b-rose-700 hover:bg-rose-400 active:border-b-0 active:translate-y-[3px]",
        outline:
          "bg-card text-foreground border-[#EAE4DA] border-b-4 border-b-[#DCD3C4] hover:bg-[#FFF8EE] active:border-b-0 active:translate-y-[3px] dark:bg-card dark:text-slate-100 dark:border-[#2D354C] dark:border-b-[#151A28] dark:hover:bg-[#242B40]",
        secondary:
          "bg-[#FFE4EC] text-rose-700 border-rose-200 border-b-4 border-b-rose-300 hover:bg-[#FFD6E3] active:border-b-0 active:translate-y-[3px] dark:bg-[#371F33] dark:text-rose-200 dark:border-rose-800/80 dark:border-b-rose-950",
        ghost:
          "border-0 font-bold hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground",
        destructive:
          "bg-rose-500 text-white border-rose-600 border-b-4 border-b-rose-700 hover:bg-rose-400 active:border-b-0 active:translate-y-[3px]",
        link: "border-0 text-primary underline-offset-4 hover:underline",
      },
      size: {
        default:
          "min-h-11 sm:min-h-10 gap-1.5 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "min-h-9 sm:min-h-7 gap-1 rounded-xl px-3 sm:px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3.5 sm:[&_svg:not([class*='size-'])]:size-3",
        sm: "min-h-11 sm:min-h-9 gap-1.5 rounded-2xl px-3.5 sm:px-3 text-xs sm:text-[0.84rem] [&_svg:not([class*='size-'])]:size-3.5",
        lg: "min-h-12 sm:min-h-11 gap-2 rounded-2xl px-5 text-base",
        icon: "size-11 sm:size-9 rounded-2xl",
        "icon-xs":
          "size-10 sm:size-7 rounded-xl [&_svg:not([class*='size-'])]:size-4 sm:[&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-11 sm:size-8 rounded-2xl",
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
