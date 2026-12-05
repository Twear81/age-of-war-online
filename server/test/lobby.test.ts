import { describe, expect, it } from "vitest";
import { listOpenRooms, MAX_LISTED_ROOMS, type RoomCacheLike } from "../src/lobby";

const room = (over: Partial<RoomCacheLike> = {}): RoomCacheLike => ({
  roomId: "ABCD",
  clients: 1,
  maxClients: 2,
  metadata: { phase: "waiting", host: "Alice", createdAt: 0 },
  ...over,
});

describe("liste des parties en attente", () => {
  it("liste une partie qui attend un adversaire, avec l'hôte et l'ancienneté", () => {
    expect(listOpenRooms([room()], 65_000)).toEqual([
      { code: "ABCD", host: "Alice", waitingSeconds: 65 },
    ]);
  });

  it("ignore les parties pleines, commencées, verrouillées ou vides", () => {
    const rooms = [
      room({ roomId: "FULL", clients: 2 }),
      room({ roomId: "PLAY", metadata: { phase: "playing", host: "Bob", createdAt: 0 } }),
      room({ roomId: "LOCK", locked: true }),
      room({ roomId: "EMPT", clients: 0 }),
      room({ roomId: "NOMD", metadata: null }),
    ];
    expect(listOpenRooms(rooms, 1000)).toEqual([]);
  });

  it("trie de la plus récente à la plus ancienne et plafonne la liste", () => {
    const rooms = Array.from({ length: MAX_LISTED_ROOMS + 5 }, (_, i) =>
      room({ roomId: `R${i}`, metadata: { phase: "waiting", host: `J${i}`, createdAt: i * 1000 } }),
    );
    const list = listOpenRooms(rooms, 100_000);
    expect(list).toHaveLength(MAX_LISTED_ROOMS);
    expect(list[0]?.code).toBe(`R${MAX_LISTED_ROOMS + 4}`);
  });
});
