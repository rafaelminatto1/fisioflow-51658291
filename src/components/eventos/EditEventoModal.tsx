import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useUpdateEvento } from "@/hooks/useEventos";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";


function extractDateForInput(val?: string | Date | null): string {
  if (!val) return "";
  if (val instanceof Date) {
    return val.toISOString().split("T")[0];
  }
  return String(val).slice(0, 10);
}

const updateSchema = z.object({
  id: z.string().uuid(),
  nome: z.string().min(2, "Nome deve ter pelo menos 2 caracteres").max(100),
  descricao: z.string().optional(),
  categoria: z.enum(["corrida", "corporativo", "ativacao", "workshop", "outro"]).default("corrida"),
  local: z.string().min(2, "Local é obrigatório"),
  data_evento: z.string().min(1, "Data é obrigatória"),
  hora_inicio: z.string().optional().or(z.literal("")),
  hora_fim: z.string().optional().or(z.literal("")),
  gratuito: z.boolean().default(false),
  link_whatsapp: z.string().optional(),
  valor_padrao_prestador: z.number().nonnegative().default(0),
  participantes_previstos: z.number().int().nonnegative().default(0),
  minimo_colaboradores: z.number().int().nonnegative().default(0),
});

type UpdateFormData = z.infer<typeof updateSchema>;

interface EditEventoModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  evento: {
    id: string;
    nome: string;
    descricao?: string | null;
    categoria?: string | null;
    status?: string | null;
    local: string;
    data_inicio: string;
    data_fim?: string | null;
    hora_inicio?: string | null;
    hora_fim?: string | null;
    gratuito?: boolean;
    link_whatsapp?: string | null;
    valor_padrao_prestador?: number | null;
    participantes_previstos?: number;
    minimo_colaboradores?: number;
  };
}

export function EditEventoModal({ open, onOpenChange, evento }: EditEventoModalProps) {
  const updateEvento = useUpdateEvento();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<UpdateFormData>({
    resolver: zodResolver(updateSchema),
  });

  useEffect(() => {
    if (evento) {
      const dateVal = extractDateForInput(evento.data_inicio || evento.data_fim);
      reset({
        id: evento.id,
        nome: evento.nome,
        descricao: evento.descricao || "",
        categoria: (evento.categoria as any) || "corrida",
        local: evento.local || "",
        data_evento: dateVal,
        hora_inicio: evento.hora_inicio?.slice(0, 5) || "",
        hora_fim: evento.hora_fim?.slice(0, 5) || "",
        gratuito: Boolean(evento.gratuito),
        link_whatsapp: evento.link_whatsapp || "",
        valor_padrao_prestador: Number(evento.valor_padrao_prestador || 0),
        participantes_previstos: Number(evento.participantes_previstos || 0),
        minimo_colaboradores: Number(evento.minimo_colaboradores || 0),
      });
    }
  }, [evento, reset]);

  const onSubmit = async (formData: UpdateFormData) => {
    const { id, data_evento, ...rest } = formData;
    const payload = {
      ...rest,
      data_inicio: data_evento,
      data_fim: data_evento,
    };
    await updateEvento.mutateAsync({ id, data: payload as any });
    onOpenChange(false);
  };

  const categoria = watch("categoria");
  const gratuito = watch("gratuito");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Evento</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <Label htmlFor="nome">Nome do Evento *</Label>
            <Input id="nome" {...register("nome")} />
            {errors.nome && <p className="text-sm text-destructive mt-1">{errors.nome.message}</p>}
          </div>

          <div>
            <Label htmlFor="descricao">Descrição</Label>
            <Textarea
              id="descricao"
              {...register("descricao")}
              rows={3}
              placeholder="Descreva detalhes ou observações do evento..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="categoria">Categoria *</Label>
              <Select
                value={categoria || "corrida"}
                onValueChange={(value) =>
                  setValue(
                    "categoria",
                    value as "corrida" | "corporativo" | "ativacao" | "workshop" | "outro",
                  )
                }
              >
                <SelectTrigger id="categoria">
                  <SelectValue placeholder="Selecione a categoria" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="corrida">🏃 Corrida</SelectItem>
                  <SelectItem value="corporativo">💼 Corporativo</SelectItem>
                  <SelectItem value="ativacao">⚡ Ativação</SelectItem>
                  <SelectItem value="workshop">🎓 Workshop</SelectItem>
                  <SelectItem value="outro">📋 Outro</SelectItem>
                </SelectContent>
              </Select>
              {errors.categoria && (
                <p className="text-sm text-destructive mt-1">{errors.categoria.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="local">Local *</Label>
              <Input id="local" {...register("local")} placeholder="Ex: PACAEMBU" />
              {errors.local && (
                <p className="text-sm text-destructive mt-1">{errors.local.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="data_evento">Data do Evento *</Label>
              <Input id="data_evento" type="date" {...register("data_evento")} />
              {errors.data_evento && (
                <p className="text-sm text-destructive mt-1">{errors.data_evento.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="hora_inicio">Horário Início</Label>
              <Input id="hora_inicio" type="time" {...register("hora_inicio")} />
            </div>

            <div>
              <Label htmlFor="hora_fim">Horário Fim</Label>
              <Input id="hora_fim" type="time" {...register("hora_fim")} />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="gratuito"
              checked={gratuito}
              onChange={(e) => setValue("gratuito", e.target.checked)}
              className="rounded border-input h-4 w-4"
            />
            <Label htmlFor="gratuito" className="cursor-pointer font-medium">
              Evento Gratuito
            </Label>
          </div>

          <div>
            <Label htmlFor="link_whatsapp">Link WhatsApp do Evento</Label>
            <Input
              id="link_whatsapp"
              {...register("link_whatsapp")}
              placeholder="https://chat.whatsapp.com/..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="valor_padrao_prestador">Valor Padrão Prestador (R$)</Label>
              <Input
                id="valor_padrao_prestador"
                type="number"
                step="0.01"
                {...register("valor_padrao_prestador", { valueAsNumber: true })}
              />
            </div>

            <div>
              <Label htmlFor="participantes_previstos">Participantes Previstos</Label>
              <Input
                id="participantes_previstos"
                type="number"
                {...register("participantes_previstos", { valueAsNumber: true })}
              />
            </div>

            <div>
              <Label htmlFor="minimo_colaboradores">Mínimo de Colaboradores</Label>
              <Input
                id="minimo_colaboradores"
                type="number"
                {...register("minimo_colaboradores", { valueAsNumber: true })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={updateEvento.isPending}>
              {updateEvento.isPending ? "Salvando..." : "Salvar Alterações"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
