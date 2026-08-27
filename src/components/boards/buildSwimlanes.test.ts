import { describe, expect, it } from "vitest";

import { buildSwimlanes } from "./BoardListView";
import type { BoardColumn } from "@/types/boards";
import type { Tarefa } from "@/types/tarefas";

const col = (id: string, name: string, order_index: number, wip_limit?: number) =>
  ({ id, name, order_index, color: null, wip_limit: wip_limit ?? null }) as unknown as BoardColumn;

const task = (id: string, over: Partial<Tarefa> = {}) =>
  ({ id, titulo: id, order_index: 0, ...over }) as Tarefa;

const columns = [col("c2", "Fazendo", 1), col("c1", "A Fazer", 0, 3)];
const members = [
  { id: "u1", full_name: "Ana" },
  { id: "u2", full_name: "Bruno" },
];

describe("buildSwimlanes — por coluna", () => {
  it("ordena as colunas por order_index e mantém o wip_limit", () => {
    const lanes = buildSwimlanes("column", columns, [], members);
    expect(lanes.map((l) => l.name)).toEqual(["A Fazer", "Fazendo"]);
    expect(lanes[0].wipLimit).toBe(3);
  });

  it("preserva colunas vazias e expõe columnId para permitir adicionar tarefa", () => {
    const lanes = buildSwimlanes("column", columns, [], members);
    expect(lanes).toHaveLength(2);
    expect(lanes.every((l) => l.columnId)).toBe(true);
  });

  it("ordena as tarefas por order_index dentro da faixa", () => {
    const tarefas = [
      task("b", { column_id: "c1", order_index: 2 }),
      task("a", { column_id: "c1", order_index: 1 }),
    ];
    const lanes = buildSwimlanes("column", columns, tarefas, members);
    expect(lanes[0].tarefas.map((t) => t.id)).toEqual(["a", "b"]);
  });
});

describe("buildSwimlanes — por responsável", () => {
  it("cria uma faixa por membro com tarefas e omite membros sem tarefa", () => {
    const tarefas = [task("a", { responsavel_id: "u1" })];
    const lanes = buildSwimlanes("assignee", columns, tarefas, members);
    expect(lanes.map((l) => l.name)).toEqual(["Ana"]);
  });

  it("agrupa tarefas sem responsável e as de responsável desconhecido", () => {
    const tarefas = [task("a"), task("b", { responsavel_id: "demitido" })];
    const lanes = buildSwimlanes("assignee", columns, tarefas, members);
    const semResp = lanes.find((l) => l.name === "Sem responsável");
    expect(semResp?.tarefas.map((t) => t.id)).toEqual(["a", "b"]);
  });

  it("não expõe columnId — não dá para criar tarefa em uma faixa de pessoa", () => {
    const tarefas = [task("a", { responsavel_id: "u1" })];
    const lanes = buildSwimlanes("assignee", columns, tarefas, members);
    expect(lanes[0].columnId).toBeUndefined();
  });
});

describe("buildSwimlanes — por prioridade", () => {
  it("ordena da mais urgente para a menos e descarta faixas vazias", () => {
    const tarefas = [
      task("baixa", { prioridade: "BAIXA" }),
      task("urgente", { prioridade: "URGENTE" }),
    ];
    const lanes = buildSwimlanes("priority", columns, tarefas, members);
    expect(lanes.map((l) => l.name)).toEqual(["Urgente", "Baixa"]);
  });

  it("junta tarefas sem prioridade em uma faixa própria", () => {
    const lanes = buildSwimlanes("priority", columns, [task("a")], members);
    expect(lanes.map((l) => l.name)).toEqual(["Sem prioridade"]);
  });
});
