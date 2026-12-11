"use client"

import * as React from "react"
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import { DayPicker, getDefaultClassNames } from "react-day-picker"

import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"

export type CalendarProps = React.ComponentProps<typeof DayPicker>

const DEFAULT_START_MONTH = new Date(2018, 0)

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  captionLayout = "dropdown",
  startMonth = DEFAULT_START_MONTH,
  endMonth,
  formatters,
  components,
  ...props
}: CalendarProps) {
  const defaultClassNames = getDefaultClassNames()
  const resolvedEndMonth =
    endMonth ?? new Date(new Date().getFullYear() + 2, 11)
  const isDropdown =
    captionLayout === "dropdown" ||
    captionLayout === "dropdown-months" ||
    captionLayout === "dropdown-years"

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      captionLayout={captionLayout}
      startMonth={startMonth}
      endMonth={resolvedEndMonth}
      formatters={{
        formatYearDropdown: (date) =>
          `${date.getFullYear() + 543} (${date.getFullYear()})`,
        ...formatters,
      }}
      className={cn("p-3 bg-popover text-popover-foreground rounded-lg", className)}
      classNames={{
        months: cn(
          "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0 relative",
          defaultClassNames.months
        ),
        month: cn("space-y-4", defaultClassNames.month),
        month_caption: cn(
          "flex justify-center pt-1 relative items-center px-9 min-h-8",
          defaultClassNames.month_caption
        ),
        caption_label: cn(
          isDropdown ? "sr-only" : "text-sm font-medium",
          defaultClassNames.caption_label
        ),
        dropdowns: cn(
          "flex items-center justify-center gap-1.5",
          defaultClassNames.dropdowns
        ),
        dropdown_root: cn("relative inline-flex items-center", defaultClassNames.dropdown_root),
        dropdown: cn(
          "h-8 rounded-md border border-input bg-background px-2 py-1 text-xs font-medium text-foreground shadow-xs focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer",
          defaultClassNames.dropdown
        ),
        months_dropdown: cn("max-w-[116px]", defaultClassNames.months_dropdown),
        years_dropdown: cn("max-w-[110px]", defaultClassNames.years_dropdown),
        nav: cn("flex items-center justify-between absolute inset-x-0 top-1 z-10 pointer-events-none", defaultClassNames.nav),
        button_previous: cn(
          buttonVariants({ variant: "outline" }),
          "h-7 w-7 bg-background/90 p-0 opacity-80 hover:opacity-100 pointer-events-auto",
          defaultClassNames.button_previous
        ),
        button_next: cn(
          buttonVariants({ variant: "outline" }),
          "h-7 w-7 bg-background/90 p-0 opacity-80 hover:opacity-100 pointer-events-auto",
          defaultClassNames.button_next
        ),
        month_grid: cn("w-full border-collapse space-y-1", defaultClassNames.month_grid),
        weekdays: cn("flex", defaultClassNames.weekdays),
        weekday: cn(
          "text-muted-foreground rounded-md w-8 font-normal text-[0.8rem]",
          defaultClassNames.weekday
        ),
        week: cn("flex w-full mt-2", defaultClassNames.week),
        day: cn(
          "relative p-0 text-center text-sm focus-within:relative focus-within:z-20 [&:has([data-selected=true])]:bg-accent [&:has([data-selected=true].day-outside)]:bg-accent/50 [&:has([data-range-end=true])]:rounded-r-md [&:has([data-range-start=true])]:rounded-l-md first:[&:has([data-selected=true])]:rounded-l-md last:[&:has([data-selected=true])]:rounded-r-md",
          defaultClassNames.day
        ),
        day_button: cn(
          buttonVariants({ variant: "ghost" }),
          "h-8 w-8 p-0 font-normal aria-selected:opacity-100",
          defaultClassNames.day_button
        ),
        range_start: cn("day-range-start rounded-l-md", defaultClassNames.range_start),
        range_end: cn("day-range-end rounded-r-md", defaultClassNames.range_end),
        selected: cn(
          "bg-primary text-primary-foreground rounded-md hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground",
          defaultClassNames.selected
        ),
        today: cn("bg-accent text-accent-foreground rounded-md font-semibold", defaultClassNames.today),
        outside: cn(
          "day-outside text-muted-foreground opacity-50 aria-selected:bg-accent/50 aria-selected:text-muted-foreground",
          defaultClassNames.outside
        ),
        disabled: cn("text-muted-foreground opacity-40", defaultClassNames.disabled),
        range_middle: cn(
          "aria-selected:bg-accent aria-selected:text-accent-foreground",
          defaultClassNames.range_middle
        ),
        hidden: cn("invisible", defaultClassNames.hidden),
        ...classNames,
      }}
      components={{
        Chevron: ({ className, orientation, ...chevronProps }) => {
          if (orientation === "left") {
            return <ChevronLeft className={cn("h-4 w-4", className)} {...chevronProps} />
          }
          if (orientation === "right") {
            return <ChevronRight className={cn("h-4 w-4", className)} {...chevronProps} />
          }
          return <ChevronDown className={cn("h-3.5 w-3.5", className)} {...chevronProps} />
        },
        ...components,
      }}
      {...props}
    />
  )
}
Calendar.displayName = "Calendar"

export { Calendar }
