import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-2xl border-2 border-b-4 border-transparent bg-clip-padding text-sm font-extrabold tracking-tight whitespace-nowrap transition-all duration-100 outline-none select-none cursor-pointer touch-manipulation active:translate-y-[2px] active:border-b-2 focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-[#10B981] text-white border-[#047857] hover:bg-[#059669]",
        accent:
          "bg-[#FF4B4B] text-white border-[#DC2626] hover:bg-[#EF4444]",
        outline:
          "bg-card text-foreground border-slate-200 hover:bg-slate-50 dark:border-[#2A3E48] dark:hover:bg-[#22333D]",
        secondary:
          "bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200/80 dark:bg-[#243640] dark:text-slate-100 dark:border-[#334A56] dark:hover:bg-[#2A3E48]",
        ghost:
          "border-0 border-b-0 font-bold active:translate-y-0 hover:bg-slate-100 hover:text-foreground aria-expanded:bg-slate-100 aria-expanded:text-foreground dark:hover:bg-[#243640] dark:aria-expanded:bg-[#243640]",
        destructive:
          "bg-[#FF4B4B] text-white border-[#DC2626] hover:bg-[#EF4444]",
        link: "border-0 border-b-0 active:translate-y-0 text-primary underline-offset-4 hover:underline",
      },
      size: {
        default:
          "min-h-11 sm:min-h-10 gap-1.5 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "min-h-9 sm:min-h-7.5 gap-1 rounded-xl px-3 sm:px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3.5 sm:[&_svg:not([class*='size-'])]:size-3",
        sm: "min-h-10 sm:min-h-9 gap-1.5 rounded-2xl px-3.5 sm:px-3 text-xs sm:text-[0.84rem] [&_svg:not([class*='size-'])]:size-3.5",
        lg: "min-h-12 gap-2 rounded-2xl px-5 text-sm sm:text-base",
        icon: "size-11 sm:size-9 rounded-2xl",
        "icon-xs":
          "size-10 sm:size-7.5 rounded-xl [&_svg:not([class*='size-'])]:size-4 sm:[&_svg:not([class*='size-'])]:size-3.5",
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
