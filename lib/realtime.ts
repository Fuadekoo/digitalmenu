import type { Server } from "socket.io";
import { STAFF_ROOM, guestRoom } from "@/lib/constants";

/**
 * The Socket.IO server is created by the custom server (server.ts) and shared
 * with Next.js route handlers through globalThis, since both run in the same
 * Node.js process. When the app runs without the custom server (e.g. plain
 * `next dev`), emits are silently skipped.
 */
const globalForIO = globalThis as unknown as { __io?: Server };

export function setIO(io: Server) {
  globalForIO.__io = io;
}

export function getIO() {
  return globalForIO.__io ?? null;
}

/** Every signed-in staff socket. Lists are permission-filtered by the API on refetch. */
export function emitToStaff(event: string, payload: unknown) {
  getIO()?.to(STAFF_ROOM).emit(event, payload);
}

export function emitToGuest(guestId: string | null | undefined, event: string, payload: unknown) {
  if (!guestId) return;
  getIO()?.to(guestRoom(guestId)).emit(event, payload);
}
