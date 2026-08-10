jest.mock("expo-crypto", () => ({ randomUUID: jest.fn(() => "operation-1") }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
}));
jest.mock("@/lib/api", () => ({ fetchApi: jest.fn() }));

import * as SecureStore from "expo-secure-store";
import { createNoteSyncOperation, NoteSyncUnavailableError } from "../note-sync";

describe("note sync operation", () => {
  it("creates a versioned operation with the trusted device and monotonic sequence", async () => {
    (SecureStore.getItemAsync as jest.Mock)
      .mockResolvedValueOnce("device-1")
      .mockResolvedValueOnce("4");

    const operation = await createNoteSyncOperation("user-1", {
      noteId: "note-1",
      baseRevision: 2,
      contentText: "Rascunho seguro",
    });

    expect(operation).toMatchObject({
      id: "operation-1",
      actorId: "user-1",
      deviceId: "device-1",
      clientSequence: 5,
      baseRevision: 2,
      kind: "note.update",
    });
  });

  it("rejects sync when the device has not been registered", async () => {
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValueOnce(null);
    await expect(createNoteSyncOperation("user-1", { noteId: "note-1", baseRevision: 0 }))
      .rejects.toBeInstanceOf(NoteSyncUnavailableError);
  });
});
