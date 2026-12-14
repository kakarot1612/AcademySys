import React, { useEffect, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';

export default function EveTerminal({ labPath, nodeName }) {
  const containerRef = useRef(null);
  const [status, setStatus] = useState('connecting');

  useEffect(() => {
    if (!containerRef.current || !labPath || !nodeName) return;

    const term = new Terminal({
      cursorBlink: true,
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: 13,
      theme: {
        background: '#0d1117',
        foreground: '#e6edf3',
        cursor: '#58a6ff',
      },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(containerRef.current);
    setTimeout(() => fit.fit(), 30);

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws/console?lab=${encodeURIComponent(labPath)}&node=${encodeURIComponent(nodeName)}`;
    term.writeln(`\x1b[90mĐang kết nối console EVE-NG tới ${nodeName} (${labPath})...\x1b[0m`);

    const ws = new WebSocket(wsUrl);
    setStatus('connecting');

    ws.onopen = () => {
      setStatus('connected');
      term.writeln('\x1b[32mĐã kết nối. Nhấn Enter nếu màn hình chưa hiện prompt.\x1b[0m\r\n');
      ws.send('\r');
    };
    ws.onmessage = (ev) => {
      if (typeof ev.data === 'string') term.write(ev.data);
      else if (ev.data instanceof Blob) ev.data.text().then((t) => term.write(t));
    };
    ws.onerror = () => {
      setStatus('error');
      term.writeln('\r\n\x1b[31mLỗi WebSocket khi kết nối console EVE-NG.\x1b[0m');
    };
    ws.onclose = () => {
      setStatus('closed');
      term.writeln('\r\n\x1b[90m[Đã ngắt kết nối console]\x1b[0m');
    };

    const disp = term.onData((data) => {
      if (ws.readyState === WebSocket.OPEN) ws.send(data);
    });

    const onResize = () => fit.fit();
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      disp.dispose();
      try {
        ws.close();
      } catch {
        // ignore
      }
      term.dispose();
    };
  }, [labPath, nodeName]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div className="quick-bar" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 12, color: '#8b949e', fontFamily: 'var(--font-mono)' }}>
          EVE-NG Console: {nodeName} — {status === 'connected' ? 'Đang kết nối' : status === 'connecting' ? 'Đang mở telnet...' : 'Đã đóng'}
        </span>
      </div>
      <div className="xterm-wrap" ref={containerRef} />
    </div>
  );
}
