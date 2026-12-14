// Minimal Telnet client over net.Socket for EVE-NG node consoles (Cisco IOS / VPCS)
import net from 'node:net';
import { EventEmitter } from 'node:events';

// Telnet protocol bytes (RFC 854)
const SE = 240;
const NOP = 241;
const SB = 250;
const WILL = 251;
const WONT = 252;
const DO = 253;
const DONT = 254;
const IAC = 255;

// Telnet options
const OPT_ECHO = 1;
const OPT_SGA = 3; // Suppress Go Ahead

const STATE_DATA = 0;
const STATE_IAC = 1;
const STATE_NEG = 2;
const STATE_SB = 3;
const STATE_SB_IAC = 4;

// Prompt regex for Cisco IOS / IOSv / IOSvL2 / VPCS
const PROMPT_RE = /[\w.\-()]+[>#]\s*$/;
const PROMPT_LINE_RE = /^[\w.\-()]+[>#]\s*$/;
const INITIAL_DIALOG_RE = /Would you like to enter the initial configuration dialog\?\s*\[yes\/no\]:/i;
const PRESS_RETURN_RE = /Press RETURN to get started/i;
const MORE_RE = /--More--/i;
const ANSI_RE = /\x1b\[[0-9;?]*[A-Za-z]/g;

function stripAnsi(str) {
  return String(str || '').replace(ANSI_RE, '');
}

/**
 * Open a raw Telnet console connection with minimal IAC negotiation.
 * Accepts WILL ECHO, WILL SGA, DO SGA; refuses other WILL/DO options.
 * Strips all IAC sequences from emitted data.
 */
export function openConsole(host, port, { connectTimeoutMs = 10000 } = {}) {
  const emitter = new EventEmitter();
  const socket = net.createConnection({ host, port });
  socket.setNoDelay(true);

  let state = STATE_DATA;
  let negCmd = 0;
  let closed = false;
  let connected = false;

  const connectTimer =
    connectTimeoutMs > 0
      ? setTimeout(() => {
          if (!connected && !closed) {
            const err = new Error(`Kết nối telnet tới ${host}:${port} quá thời gian (${Math.round(connectTimeoutMs / 1000)}s)`);
            err.code = 'ETIMEDOUT';
            emitter.emit('error', err);
            socket.destroy();
          }
        }, connectTimeoutMs)
      : null;

  function clearConnectTimer() {
    if (connectTimer) clearTimeout(connectTimer);
  }

  function sendIac(cmd, opt) {
    if (!closed && socket.writable) {
      socket.write(Buffer.from([IAC, cmd, opt]));
    }
  }

  socket.on('connect', () => {
    connected = true;
    clearConnectTimer();
    emitter.emit('connect');
  });

  socket.on('data', (chunk) => {
    const out = [];
    for (let i = 0; i < chunk.length; i++) {
      const b = chunk[i];
      switch (state) {
        case STATE_DATA:
          if (b === IAC) state = STATE_IAC;
          else out.push(b);
          break;

        case STATE_IAC:
          if (b === IAC) {
            out.push(IAC);
            state = STATE_DATA;
          } else if (b === WILL || b === WONT || b === DO || b === DONT) {
            negCmd = b;
            state = STATE_NEG;
          } else if (b === SB) {
            state = STATE_SB;
          } else {
            // NOP, AYT, GA, etc.
            state = STATE_DATA;
          }
          break;

        case STATE_NEG:
          if (negCmd === WILL) {
            if (b === OPT_ECHO || b === OPT_SGA) sendIac(DO, b);
            else sendIac(DONT, b);
          } else if (negCmd === DO) {
            if (b === OPT_SGA) sendIac(WILL, b);
            else sendIac(WONT, b);
          }
          // Ignore WONT / DONT to avoid negotiation loops
          state = STATE_DATA;
          break;

        case STATE_SB:
          if (b === IAC) state = STATE_SB_IAC;
          break;

        case STATE_SB_IAC:
          if (b === SE) state = STATE_DATA;
          else if (b !== IAC) state = STATE_SB;
          break;
      }
    }
    if (out.length) {
      emitter.emit('data', Buffer.from(out));
    }
  });

  socket.on('error', (err) => {
    clearConnectTimer();
    emitter.emit('error', err);
  });

  socket.on('close', (hadError) => {
    clearConnectTimer();
    if (!closed) {
      closed = true;
      emitter.emit('close', hadError);
    }
  });

  return {
    write(bufOrStr) {
      if (closed || !socket.writable) return false;
      const data = Buffer.isBuffer(bufOrStr) ? bufOrStr : Buffer.from(String(bufOrStr), 'utf8');
      return socket.write(data);
    },
    close() {
      clearConnectTimer();
      if (!closed) {
        closed = true;
        socket.end();
        socket.destroy();
      }
    },
    onData(cb) {
      emitter.on('data', cb);
      return () => emitter.off('data', cb);
    },
    onClose(cb) {
      emitter.on('close', cb);
      return () => emitter.off('close', cb);
    },
    onError(cb) {
      emitter.on('error', cb);
      return () => emitter.off('error', cb);
    },
    onConnect(cb) {
      if (connected) cb();
      else emitter.once('connect', cb);
      return () => emitter.off('connect', cb);
    },
  };
}

function cleanCommandOutput(raw, command) {
  const normalized = stripAnsi(raw).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const cmdTrim = String(command || '').trim();

  // Strip leading empty lines and echoed command line
  while (lines.length && lines[0].trim() === '') lines.shift();
  if (lines.length && cmdTrim) {
    const first = lines[0].trim();
    if (first === cmdTrim || first.endsWith(cmdTrim)) {
      lines.shift();
    }
  }

  // Strip trailing empty lines and trailing prompt line
  while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
  if (lines.length && PROMPT_LINE_RE.test(lines[lines.length - 1].trim())) {
    lines.pop();
  }
  while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();

  return lines.join('\n');
}

function lastPromptLine(text) {
  const clean = stripAnsi(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = clean.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i].trim();
    if (l) return l;
  }
  return '';
}

/**
 * Connect to a Telnet console, wake it up, enter privileged EXEC if needed,
 * disable paging (`terminal length 0`), and run each command sequentially.
 * Returns Array<{ command, output }>.
 */
export async function runCommands(host, port, commands, { timeoutMs = 15000 } = {}) {
  const cmdList = Array.isArray(commands) ? commands : [commands];
  const deadline = Date.now() + timeoutMs;
  const conn = openConsole(host, port, { connectTimeoutMs: Math.min(timeoutMs, 8000) });

  let buffer = '';
  let waiter = null;
  let closed = false;
  let fatalErr = null;

  function remainingMs() {
    return Math.max(0, deadline - Date.now());
  }

  function failWaiter(err) {
    if (waiter) {
      const w = waiter;
      waiter = null;
      clearTimeout(w.timer);
      w.reject(err);
    }
  }

  function checkWaiter() {
    if (!waiter) return;
    if (MORE_RE.test(buffer)) {
      buffer = buffer.replace(MORE_RE, '');
      conn.write(' ');
      return;
    }
    const clean = stripAnsi(buffer);
    if (waiter.predicate(clean)) {
      const w = waiter;
      waiter = null;
      clearTimeout(w.timer);
      w.resolve(clean);
    }
  }

  conn.onData((chunk) => {
    buffer += chunk.toString('utf8');
    checkWaiter();
  });

  conn.onError((err) => {
    fatalErr = err;
    failWaiter(err);
  });

  conn.onClose(() => {
    closed = true;
    failWaiter(fatalErr || new Error(`Kết nối telnet tới ${host}:${port} đã bị đóng`));
  });

  function waitFor(predicate, stepTimeoutMs) {
    const ms = Math.min(stepTimeoutMs ?? remainingMs(), remainingMs());
    if (fatalErr) return Promise.reject(fatalErr);
    if (closed) return Promise.reject(new Error(`Kết nối telnet tới ${host}:${port} đã bị đóng`));
    if (ms <= 0) return Promise.reject(new Error(`Quá thời gian chờ phản hồi từ console ${host}:${port}`));

    const cleanNow = stripAnsi(buffer);
    if (predicate(cleanNow)) return Promise.resolve(cleanNow);

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (waiter && waiter.resolve === resolve) {
          waiter = null;
          reject(new Error(`Quá thời gian chờ prompt từ console ${host}:${port}`));
        }
      }, ms);
      waiter = { predicate, resolve, reject, timer };
    });
  }

  try {
    // Wait for TCP connect
    await new Promise((resolve, reject) => {
      const ms = Math.min(remainingMs(), 8000);
      const t = setTimeout(() => reject(new Error(`Kết nối telnet tới ${host}:${port} quá thời gian`)), ms);
      conn.onConnect(() => {
        clearTimeout(t);
        resolve();
      });
      conn.onError((err) => {
        clearTimeout(t);
        reject(err);
      });
    });

    // Wake up console & handle initial dialog / Press RETURN
    let ready = false;
    for (let attempt = 0; attempt < 6 && !ready; attempt++) {
      conn.write('\r');
      let seen = '';
      try {
        seen = await waitFor(
          (txt) => PROMPT_RE.test(lastPromptLine(txt)) || INITIAL_DIALOG_RE.test(txt) || PRESS_RETURN_RE.test(txt),
          Math.min(2500, remainingMs()),
        );
      } catch {
        if (remainingMs() <= 0) throw new Error(`Console ${host}:${port} không phản hồi prompt (thiết bị có đang khởi động không?)`);
        continue;
      }

      if (INITIAL_DIALOG_RE.test(seen)) {
        buffer = '';
        conn.write('no\r');
        await new Promise((r) => setTimeout(r, 400));
        continue;
      }
      if (PRESS_RETURN_RE.test(seen) && !PROMPT_RE.test(lastPromptLine(seen))) {
        buffer = '';
        conn.write('\r');
        continue;
      }
      if (PROMPT_RE.test(lastPromptLine(seen))) {
        ready = true;
      }
    }

    if (!ready) {
      throw new Error(`Không nhận được prompt từ console ${host}:${port}`);
    }

    // Enter privileged EXEC mode if prompt ends with '>'
    const currentPrompt = lastPromptLine(buffer);
    if (currentPrompt.endsWith('>')) {
      buffer = '';
      conn.write('enable\r');
      await waitFor((txt) => PROMPT_RE.test(lastPromptLine(txt)) || /Password:/i.test(txt));
      if (/Password:/i.test(stripAnsi(buffer)) && !PROMPT_RE.test(lastPromptLine(buffer))) {
        buffer = '';
        conn.write('\r');
        await waitFor((txt) => PROMPT_RE.test(lastPromptLine(txt)));
      }
    }

    // Disable pagination
    buffer = '';
    conn.write('terminal length 0\r');
    await waitFor((txt) => PROMPT_RE.test(lastPromptLine(txt)));

    // Run requested commands
    const results = [];
    for (const rawCmd of cmdList) {
      const cmd = String(rawCmd ?? '');
      buffer = '';
      conn.write(cmd + '\r');
      const captured = await waitFor((txt) => {
        // Require at least a newline or prompt after command echo
        const norm = txt.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
        const lines = norm.split('\n').filter((l) => l.trim() !== '');
        if (!lines.length) return false;
        const last = lines[lines.length - 1].trim();
        if (!PROMPT_RE.test(last)) return false;
        // Avoid matching the echoed command line itself if it happens to end with > or #
        if (lines.length === 1 && cmd.trim() && last === cmd.trim()) return false;
        return true;
      });
      results.push({ command: cmd, output: cleanCommandOutput(captured, cmd) });
    }

    return results;
  } finally {
    conn.close();
  }
}

/**
 * Fetch `show running-config` with echoed command and trailing prompt stripped.
 */
export async function getRunningConfig(host, port, { timeoutMs = 20000 } = {}) {
  const [res] = await runCommands(host, port, ['show running-config'], { timeoutMs });
  return res?.output || '';
}

/**
 * Push configuration lines wrapped in `configure terminal` ... `end`.
 * Accepts a string (multiline) or array of lines.
 */
export async function pushConfig(host, port, commands, { timeoutMs = 25000 } = {}) {
  const rawLines = Array.isArray(commands)
    ? commands.flatMap((c) => String(c ?? '').split(/\r?\n/))
    : String(commands ?? '').split(/\r?\n/);

  const lines = rawLines
    .map((l) => l.trimEnd())
    .filter((l) => l.trim() !== '' && !l.trim().startsWith('!'));

  // Avoid duplicate configure terminal / end if caller included them
  if (lines.length && /^conf(?:ig(?:ure)?)?\s+t(?:erm(?:inal)?)?$/i.test(lines[0].trim())) {
    lines.shift();
  }
  if (lines.length && /^end$/i.test(lines[lines.length - 1].trim())) {
    lines.pop();
  }

  const wrapped = ['configure terminal', ...lines, 'end'];
  const outputs = await runCommands(host, port, wrapped, { timeoutMs });
  return { commands: wrapped, outputs };
}
