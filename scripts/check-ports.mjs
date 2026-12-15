// Before `pnpm dev`: if Strix (or anything else) already holds one of its ports, say so plainly
// instead of letting one service fail to start and turbo stop the others. Works on Windows, macOS and Linux.
import net from "node:net";

const PORTS = [
  { port: 8765, name: "voice service" },
  { port: 8787, name: "engine" },
  { port: 3200, name: "web app" },
];

function inUse(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port });
    socket.setTimeout(800);
    socket.once("connect", () => (socket.destroy(), resolve(true)));
    socket.once("timeout", () => (socket.destroy(), resolve(false)));
    socket.once("error", () => resolve(false));
  });
}

const busy = [];
for (const p of PORTS) if (await inUse(p.port)) busy.push(p);

if (busy.length) {
  const list = busy.map((p) => `${p.name} (port ${p.port})`).join(", ");
  console.error(
    `\nStrix looks like it's already running: ${list} ${busy.length === 1 ? "is" : "are"} in use.`,
  );
  console.error(
    "Open http://localhost:3200, or stop the other copy (Ctrl+C in its terminal) and run pnpm dev again.\n",
  );
  process.exit(1);
}
