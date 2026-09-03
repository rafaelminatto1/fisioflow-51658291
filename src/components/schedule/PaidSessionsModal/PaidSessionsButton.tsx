import React, { useState } from "react";
import { Receipt, Wallet, DollarSign } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { PaidSessionsModal } from "./PaidSessionsModal";
import { cn } from "@/lib/utils";

export interface PaidSessionsButtonProps extends Omit<ButtonProps, "onClick"> {
  label?: string;
  showIcon?: boolean;
  iconOnly?: boolean;
  defaultDate?: string;
}

export const PaidSessionsButton: React.FC<PaidSessionsButtonProps> = ({
  label = "Pagas Hoje",
  showIcon = true,
  iconOnly = false,
  defaultDate,
  className,
  variant = "outline",
  size = "sm",
  ...props
}) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button
        variant={variant}
        size={size}
        onClick={() => setIsOpen(true)}
        className={cn(
          "font-bold text-[10px] sm:text-[11px] uppercase tracking-wider rounded-lg gap-1.5 transition-all shadow-2xs cursor-pointer",
          className,
        )}
        title="Visualizar pacientes com sessões pagas hoje e imprimir relatório"
        {...props}
      >
        {showIcon && <Receipt className="w-3.5 h-3.5 shrink-0 text-primary" />}
        {!iconOnly && <span>{label}</span>}
      </Button>

      <PaidSessionsModal
        open={isOpen}
        onOpenChange={setIsOpen}
        defaultDate={defaultDate}
      />
    </>
  );
};
