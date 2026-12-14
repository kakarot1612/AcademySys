// WebSocket <-> Telnet console bridge mounted on /ws/console
import { WebSocketServer } from 'ws';
import { openConsole } from './telnet.js';

function sendWsText(ws, text) {
  if (ws.readyState === ws.OPEN) {
    ws.send(text);
  }
}

/**
 * Attach a WebSocket console bridge on `/ws/console` to an existing HTTP server.
 * Query params: `lab` (e.g. /CCNP/lab.unl) and `node` (e.g. R1).
 */
export function attachConsoleWs(httpServer, eve) {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/console' });

  wss.on('connection', async (ws, req) => {
    let parsed;
    try {
      parsed = new URL(req.url || '/', 'http://localhost');
    } catch {
      sendWsText(ws, '\r\n[Lỗi] URL WebSocket không hợp lệ.\r\n');
      ws.close(1008, 'Invalid URL');
      return;
    }

    const lab = parsed.searchParams.get('lab') || '';
    const node = parsed.searchParams.get('node') || '';

    if (!lab || !node) {
      sendWsText(ws, '\r\n[Lỗi] Thiếu tham số lab hoặc node trên đường dẫn /ws/console.\r\n');
      ws.close(1008, 'Missing lab or node');
      return;
    }

    if (!eve.connected) {
      sendWsText(ws, '\r\n[Lỗi] Chưa kết nối EVE-NG. Hãy kết nối EVE-NG trước khi mở console.\r\n');
      ws.close(1011, 'EVE-NG not connected');
      return;
    }

    let target;
    try {
      target = await eve.resolveConsole(lab, node);
    } catch (err) {
      sendWsText(ws, `\r\n[Lỗi] Không mở được console cho ${node}: ${err.message}\r\n`);
      ws.close(1011, 'Console resolve failed');
      return;
    }

    if (ws.readyState !== ws.OPEN) return;

    const { host, port } = target;
    const telnet = openConsole(host, port);
    let closing = false;

    const cleanup = () => {
      if (closing) return;
      closing = true;
      telnet.close();
    };

    telnet.onData((buf) => {
      if (ws.readyState === ws.OPEN) {
        ws.send(buf.toString('utf8'));
      }
    });

    telnet.onError((err) => {
      sendWsText(ws, `\r\n[Lỗi kết nối telnet ${node} (${host}:${port})]: ${err.message}\r\n`);
      if (ws.readyState === ws.OPEN) {
        ws.close(1011, 'Telnet error');
      }
      cleanup();
    });

    telnet.onClose(() => {
      if (!closing && ws.readyState === ws.OPEN) {
        sendWsText(ws, `\r\n[Đã ngắt kết nối console ${node}]\r\n`);
        ws.close(1000, 'Telnet closed');
      }
      closing = true;
    });

    ws.on('message', (data, isBinary) => {
      if (closing) return;
      if (isBinary) {
        telnet.write(Buffer.isBuffer(data) ? data : Buffer.from(data));
      } else {
        telnet.write(typeof data === 'string' ? data : data.toString('utf8'));
      }
    });

    ws.on('close', cleanup);
    ws.on('error', cleanup);
  });

  return wss;
}
