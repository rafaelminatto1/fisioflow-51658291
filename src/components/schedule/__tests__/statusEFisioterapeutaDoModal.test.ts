import { describe, expect, it } from "vitest";
import {
  listarStatusComAtual,
  resolverConfigDeStatus,
} from "@/components/schedule/shared/appointment-status";
import { listarTherapistsSelecionaveis } from "@/hooks/useTherapists";
import { resolverTherapistIdDoAgendamento } from "@/components/schedule/AppointmentModal/hooks/useAppointmentForm";

/* A clinica configura quais status existem. Quando `avaliacao` nao esta na
 * lista dela, o campo mostrava "Agendado" para um agendamento que seria salvo
 * como avaliacao — e o rodape, lendo o mesmo formulario, oferecia "Iniciar
 * Avaliacao". Achado na producao. */
describe("status do modal contra a lista configuravel da clinica", () => {
  const configDaClinica = {
    agendado: { label: "Agendado" },
    atendido: { label: "Atendido" },
  };

  it("usa o catalogo do codigo quando a clinica nao cadastrou o status", () => {
    expect(resolverConfigDeStatus(configDaClinica, "avaliacao").label).toBe("Avaliação");
  });

  it("prefere o rotulo que a clinica personalizou", () => {
    expect(
      resolverConfigDeStatus({ ...configDaClinica, atendido: { label: "Concluído" } }, "atendido")
        .label,
    ).toBe("Concluído");
  });

  it("cai em Agendado so quando o status e desconhecido em toda parte", () => {
    expect(resolverConfigDeStatus(configDaClinica, "status_inventado").label).toBe("Agendado");
  });

  it("deixa o status gravado escolhivel mesmo fora da lista da clinica", () => {
    expect(listarStatusComAtual(["agendado", "atendido"], "avaliacao")).toEqual([
      "agendado",
      "atendido",
      "avaliacao",
    ]);
    expect(listarStatusComAtual(["agendado", "atendido"], "atendido")).toEqual([
      "agendado",
      "atendido",
    ]);
  });
});

describe("profissional ao reabrir um agendamento", () => {
  it("le a grafia que a API devolve", () => {
    expect(resolverTherapistIdDoAgendamento({ therapist_id: "fisio-1" })).toBe("fisio-1");
  });

  it("continua lendo a grafia camelCase do front", () => {
    expect(resolverTherapistIdDoAgendamento({ therapistId: "fisio-2" })).toBe("fisio-2");
  });

  it("devolve vazio sem profissional", () => {
    expect(resolverTherapistIdDoAgendamento(null)).toBe("");
    expect(resolverTherapistIdDoAgendamento({})).toBe("");
  });
});

/* Inativos vem da API para exibir o responsavel de registros antigos; num
 * agendamento novo eles nao devem sequer aparecer no dropdown. */
describe("fisioterapeutas oferecidos no dropdown", () => {
  const lista = [
    { id: "ativo-1", selectable: true },
    { id: "desligado", selectable: false },
    { id: "ativo-2" },
  ];

  it("esconde os inativos num agendamento novo", () => {
    expect(listarTherapistsSelecionaveis(lista).map((t) => t.id)).toEqual(["ativo-1", "ativo-2"]);
  });

  it("mantem o inativo que ja e o responsavel do agendamento", () => {
    expect(listarTherapistsSelecionaveis(lista, "desligado").map((t) => t.id)).toEqual([
      "ativo-1",
      "desligado",
      "ativo-2",
    ]);
  });

  it("trata ausencia de `selectable` como ativo", () => {
    expect(listarTherapistsSelecionaveis([{ id: "sem-flag" }]).map((t) => t.id)).toEqual([
      "sem-flag",
    ]);
  });
});
