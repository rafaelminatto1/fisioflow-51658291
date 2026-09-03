import { ptBR } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type * as React from "react";
import { DayPicker, UI } from "react-day-picker";
import { buttonVariants } from "@/lib/ui-variants";
import { cn } from "@/lib/utils";

export type CalendarProps = React.ComponentProps<typeof DayPicker>;

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  locale = ptBR,
  ...props
}: CalendarProps) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("p-3 relative", className)}
      locale={locale}
      classNames={{
        [UI.Months]: "relative flex flex-col sm:flex-row gap-4",
        [UI.Month]: "space-y-3",
        [UI.MonthCaption]: "flex justify-center items-center h-8 relative px-8",
        [UI.CaptionLabel]: "text-sm font-semibold capitalize select-none",
        [UI.Dropdowns]: "flex items-center justify-center gap-1 text-sm font-semibold",
        [UI.DropdownRoot]: "relative inline-flex items-center",
        [UI.Dropdown]: "absolute inset-0 opacity-0 cursor-pointer w-full h-full z-20",
        [UI.Chevron]: "h-3.5 w-3.5 opacity-50 shrink-0",
        [UI.Nav]: "flex items-center justify-between absolute inset-x-1 top-2.5 h-8 pointer-events-none z-10",
        [UI.PreviousMonthButton]: cn(
          buttonVariants({ variant: "outline" }),
          "h-7 w-7 bg-background p-0 opacity-70 hover:opacity-100 pointer-events-auto rounded-lg border border-border/80 shadow-2xs hover:bg-muted transition-colors cursor-pointer",
        ),
        [UI.NextMonthButton]: cn(
          buttonVariants({ variant: "outline" }),
          "h-7 w-7 bg-background p-0 opacity-70 hover:opacity-100 pointer-events-auto rounded-lg border border-border/80 shadow-2xs hover:bg-muted transition-colors cursor-pointer",
        ),
        [UI.MonthGrid]: "w-full border-collapse space-y-1 mt-2",
        [UI.Weekdays]: "flex w-full justify-between mb-1 text-muted-foreground",
        [UI.Weekday]: "text-muted-foreground w-9 font-semibold text-[11px] uppercase flex-1 text-center select-none",
        [UI.Week]: "flex w-full mt-1 justify-between",
        [UI.Day]:
          "h-9 w-9 text-center text-sm p-0 relative focus-within:relative focus-within:z-20 flex-1 flex items-center justify-center",
        [UI.DayButton]: cn(
          buttonVariants({ variant: "ghost" }),
          "h-8 w-8 p-0 font-normal aria-selected:opacity-100 flex items-center justify-center rounded-lg transition-all hover:bg-accent hover:text-accent-foreground cursor-pointer text-xs",
        ),
        [UI.Selected]:
          "bg-primary text-primary-foreground font-bold hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground rounded-lg shadow-xs",
        [UI.Today]: "bg-muted text-foreground font-bold border border-primary/40",
        [UI.Outside]:
          "day-outside text-muted-foreground/35 opacity-50 aria-selected:bg-accent/50 aria-selected:text-muted-foreground aria-selected:opacity-30",
        [UI.Disabled]: "text-muted-foreground/30 opacity-30 cursor-not-allowed",
        [UI.RangeMiddle]: "aria-selected:bg-accent aria-selected:text-accent-foreground",
        [UI.Hidden]: "invisible",
        ...classNames,
      }}
      components={{
        Chevron: ({ ...props }) =>
          props.orientation === "left" ? (
            <ChevronLeft className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          ),
      }}
      {...props}
    />
  );
}
Calendar.displayName = "Calendar";

export { Calendar };
