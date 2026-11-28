/**
 * Custom Node server: serves the Next.js app and hosts the Socket.IO server
 * used for real-time order updates.
 *
 * Sockets are only used to PUSH events to browsers. All reads and writes go
 * through the REST API (app/api/*), which emits events via lib/realtime.ts.
 */
import { createServer } from "http";
import next from "next";
import { Server } from "socket.io";
import { getToken } from "next-auth/jwt";
import { setIO } from "./lib/realtime";
import { ADMIN_ROOM, GUEST_COOKIE, guestRoom, tableRoom } from "./lib/constants";

try {
  process.loadEnvFile(".env");
} catch {
  // .env is optional; variables may come from the environment.
}

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || "localhost";
const port = Number(process.env.PORT) || 5000;

const app = next({ dev, hostname, port, turbopack: dev });
const handle = app.getRequestHandler();

function readCookie(header: string | undefined, name: string) {
  if (!header) return null;
  const match = header.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

/** Verify the Auth.js session cookie sent with the socket handshake. */
async function resolveAdminId(cookieHeader: string | undefined) {
  const secret = process.env.AUTH_SECRET;
  if (!cookieHeader || !secret) return null;
  for (const secureCookie of [true, false]) {
    try {
      const token = await getToken({
        req: { headers: { cookie: cookieHeader } },
        secret,
        secureCookie,
      });
      if (token?.role === "admin") return token.id as string;
    } catch {
      // try the next cookie name
    }
  }
  return null;
}

app
  .prepare()
  .then(() => {
    const httpServer = createServer((req, res) => handle(req, res));

    const io = new Server(httpServer, {
      cors: {
        origin: process.env.DOMAIN_NAME ? [process.env.DOMAIN_NAME] : true,
        credentials: true,
      },
      pingTimeout: 60_000,
    });
    setIO(io);

    io.on("connection", async (socket) => {
      const cookie = socket.handshake.headers.cookie;
      const { tableId } = (socket.handshake.auth ?? {}) as { tableId?: string };

      const adminId = await resolveAdminId(cookie);
      if (adminId) {
        socket.join(ADMIN_ROOM);
        return;
      }

      // Guests are identified by the guest cookie issued in middleware.
      const guestId =
        readCookie(cookie, GUEST_COOKIE) ??
        ((socket.handshake.auth ?? {}) as { guestId?: string }).guestId ??
        null;
      if (guestId) socket.join(guestRoom(guestId));
      if (tableId) socket.join(tableRoom(tableId));
    });

    httpServer.listen(port, hostname, () => {
      console.log(
        `> Ready on http://${hostname}:${port} (${dev ? "development" : "production"})`
      );
    });

    httpServer.on("error", (err) => {
      console.error("Server error:", err);
      process.exit(1);
    });
  })
  .catch((err) => {
    console.error("Error during server setup:", err);
    process.exit(1);
  });
