import { CalendarSync, ExternalLink, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

export function AutomaticCalendarSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[90vh] overflow-y-auto border-slate-300 bg-white sm:inset-x-[calc(50%-20rem)] sm:max-w-2xl sm:rounded-t-3xl"
      >
        <SheetHeader className="pr-8 text-left">
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-teal-700 text-white">
            <CalendarSync aria-hidden="true" className="h-5 w-5" />
          </div>
          <SheetTitle className="text-2xl text-slate-950">
            Adicionar todas automaticamente
          </SheetTitle>
          <SheetDescription className="text-base leading-6 text-slate-700">
            Dê seu consentimento uma única vez. Novos agendamentos, remarcações e cancelamentos
            serão atualizados. Não acessaremos outros eventos do seu calendário.
          </SheetDescription>
        </SheetHeader>

        <div className="my-6 rounded-2xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-950">
          <p className="flex gap-2 font-semibold">
            <ShieldCheck aria-hidden="true" className="h-5 w-5 shrink-0" />
            Você mantém o controle
          </p>
          <p className="mt-1 pl-7">
            Quando a conexão segura estiver disponível, você poderá desativá-la a qualquer
            momento.
          </p>
        </div>

        <div className="space-y-3">
          <Button
            type="button"
            disabled
            className="min-h-11 w-full justify-between bg-slate-200 px-4 text-slate-700 disabled:opacity-100"
          >
            <span>Google Calendar — conectar</span>
            <span className="text-xs font-bold uppercase tracking-wide">Em breve</span>
          </Button>
          <Button
            type="button"
            disabled
            variant="outline"
            className="min-h-11 w-full justify-between border-slate-300 bg-slate-100 px-4 text-slate-700 disabled:opacity-100"
          >
            <span>Apple, Outlook ou outro — assinar calendário</span>
            <span className="text-xs font-bold uppercase tracking-wide">Em breve</span>
          </Button>
          <p className="flex gap-2 text-sm leading-5 text-slate-600">
            <ExternalLink aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            Assinaturas Apple/Outlook dependem do provedor e podem levar algum tempo para
            atualizar.
          </p>
        </div>

        <SheetClose asChild>
          <Button type="button" variant="outline" className="mt-6 min-h-11 w-full bg-white">
            Agora não
          </Button>
        </SheetClose>
      </SheetContent>
    </Sheet>
  );
}
