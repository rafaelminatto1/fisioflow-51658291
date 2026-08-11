import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { CreateBoardModal } from "@/components/boards/CreateBoardModal";
import { useCreateBoard } from "@/hooks/useBoards";

export default function BoardCreatePage() {
  const navigate = useNavigate();
  const createBoard = useCreateBoard();
  const [open, setOpen] = useState(true);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen && !createBoard.isPending) navigate("/boards", { replace: true });
  };

  return (
    <div className="min-h-[calc(100vh-3rem)] bg-background">
      <CreateBoardModal
        open={open}
        onOpenChange={handleOpenChange}
        isLoading={createBoard.isPending}
        onSubmit={(data) => {
          createBoard.mutate(data, {
            onSuccess: (board) => navigate(`/boards/${board.id}`, { replace: true }),
          });
        }}
      />
    </div>
  );
}
