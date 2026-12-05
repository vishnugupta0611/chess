import net from "node:net";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
export async function mailCatcher() {
  const inbox = [];
  const server = net.createServer((socket) => {
    let buffer = "",
      body = "",
      reading = false;
    socket.setEncoding("utf8");
    socket.write("220 localhost smoke SMTP\r\n");
    socket.on("data", (chunk) => {
      buffer += chunk;
      let end;
      while ((end = buffer.indexOf("\r\n")) >= 0) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (reading) {
          if (line === ".") {
            inbox.push(body.replace(/=\r?\n/g, ""));
            reading = false;
            body = "";
            socket.write("250 accepted\r\n");
          } else body += line + "\n";
          continue;
        }
        if (line === "DATA") {
          reading = true;
          socket.write("354 send body\r\n");
        } else if (line === "QUIT") socket.end("221 bye\r\n");
        else socket.write("250 localhost\r\n");
      }
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    url: "smtp://127.0.0.1:" + server.address().port,
    async token() {
      for (let i = 0; i < 80; i++) {
        if (inbox.length) {
          const token = inbox.shift().match(/#([0-9a-f]{64})/);
          if (!token) throw Error("Missing token in delivered mail");
          return token[1];
        }
        await sleep(50);
      }
      throw Error("Mail delivery timed out");
    },
    close() {
      server.close();
    },
  };
}
