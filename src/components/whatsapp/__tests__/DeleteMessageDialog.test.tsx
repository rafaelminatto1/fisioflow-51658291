import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { DeleteMessageDialog } from "../DeleteMessageDialog";
import type { Message } from "@/services/whatsapp-api";

describe("DeleteMessageDialog", () => {
  const baseOutboundMessage: Message = {
    id: "msg_outbound_123",
    conversationId: "conv_1",
    direction: "outbound",
    content: "Mensagem de teste enviada pela clínica",
    timestamp: new Date().toISOString(),
    status: "delivered",
    canDeleteForEveryone: true,
  };

  const baseInboundMessage: Message = {
    id: "msg_inbound_456",
    conversationId: "conv_1",
    direction: "inbound",
    content: "Mensagem recebida do paciente",
    timestamp: new Date().toISOString(),
    status: "received",
  };

  it("exibe opções 'Apagar para todos' e 'Apagar para mim' para mensagens enviadas dentro da janela", () => {
    const handleConfirm = vi.fn();
    const handleOpenChange = vi.fn();

    render(
      <DeleteMessageDialog
        open={true}
        onOpenChange={handleOpenChange}
        message={baseOutboundMessage}
        onConfirm={handleConfirm}
        isDeleting={false}
      />,
    );

    expect(screen.getByText("Apagar mensagem?")).toBeInTheDocument();
    expect(screen.getByText("Apagar para todos")).toBeInTheDocument();
    expect(screen.getByText("Apagar para mim")).toBeInTheDocument();
    expect(screen.getByText("Cancelar")).toBeInTheDocument();
  });

  it("exibe apenas 'Apagar para mim' para mensagens recebidas", () => {
    const handleConfirm = vi.fn();
    const handleOpenChange = vi.fn();

    render(
      <DeleteMessageDialog
        open={true}
        onOpenChange={handleOpenChange}
        message={baseInboundMessage}
        onConfirm={handleConfirm}
        isDeleting={false}
      />,
    );

    expect(screen.getByText("Apagar mensagem?")).toBeInTheDocument();
    expect(screen.queryByText("Apagar para todos")).not.toBeInTheDocument();
    expect(screen.getByText("Apagar para mim")).toBeInTheDocument();
    expect(screen.getByText(/Mensagens recebidas podem ser apagadas apenas do histórico do seu atendimento/i)).toBeInTheDocument();
  });

  it("dispara onConfirm com 'everyone' ao clicar em 'Apagar para todos'", () => {
    const handleConfirm = vi.fn();
    const handleOpenChange = vi.fn();

    render(
      <DeleteMessageDialog
        open={true}
        onOpenChange={handleOpenChange}
        message={baseOutboundMessage}
        onConfirm={handleConfirm}
        isDeleting={false}
      />,
    );

    const deleteEveryoneBtn = screen.getByText("Apagar para todos");
    fireEvent.click(deleteEveryoneBtn);

    expect(handleConfirm).toHaveBeenCalledWith("everyone");
  });

  it("dispara onConfirm com 'local' ao clicar em 'Apagar para mim'", () => {
    const handleConfirm = vi.fn();
    const handleOpenChange = vi.fn();

    render(
      <DeleteMessageDialog
        open={true}
        onOpenChange={handleOpenChange}
        message={baseOutboundMessage}
        onConfirm={handleConfirm}
        isDeleting={false}
      />,
    );

    const deleteLocalBtn = screen.getByText("Apagar para mim");
    fireEvent.click(deleteLocalBtn);

    expect(handleConfirm).toHaveBeenCalledWith("local");
  });

  it("chama onOpenChange(false) ao clicar em Cancelar", () => {
    const handleConfirm = vi.fn();
    const handleOpenChange = vi.fn();

    render(
      <DeleteMessageDialog
        open={true}
        onOpenChange={handleOpenChange}
        message={baseOutboundMessage}
        onConfirm={handleConfirm}
        isDeleting={false}
      />,
    );

    const cancelBtn = screen.getByText("Cancelar");
    fireEvent.click(cancelBtn);

    expect(handleOpenChange).toHaveBeenCalledWith(false);
  });
});
