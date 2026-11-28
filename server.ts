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
import { tokenFromHeaders, verifyToken } from "./lib/jwt";
import { setIO } from "./lib/realtime";
import { validateEnv } from "./lib/env";
import { GUEST_COOKIE, STAFF_ROOM, guestRoom, tableRoom } from "./lib/constants";

// Same precedence as Next.js: real environment > .env.local > .env
// (loadEnvFile never overwrites variables that are already set).
for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // optional file
  }
}
validateEnv();

const dev = process.env.NODE_ENV !== "production";
// SERVER_HOST, not HOSTNAME: shells (e.g. Git Bash) set HOSTNAME to the
// computer name, which would silently override the value in .env.
const hostname = process.env.SERVER_HOST || "localhost";
const port = Number(process.env.PORT) || 5000;

const app = next({ dev, hostname, port, turbopack: dev });
const handle = app.getRequestHandler();

function readCookie(header: string | undefined, name: string) {
  if (!header) return null;
  const match = header.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

/**
 * Verify the staff JWT sent with the socket handshake: the httpOnly cookie for
 * browsers, or `auth: { token }` for other clients (e.g. a mobile app).
 * Any signed-in staff member joins the staff room; the REST API decides what
 * each person may actually see when their screen refetches.
 */
async function resolveStaffId(cookieHeader: string | undefined, authToken?: string) {
  const user = await verifyToken(authToken || tokenFromHeaders(null, cookieHeader));
  return user?.id ?? null;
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
      const { tableId, token } = (socket.handshake.auth ?? {}) as { tableId?: string; token?: string };

      const staffId = await resolveStaffId(cookie, token);
      if (staffId) socket.join(STAFF_ROOM);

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
