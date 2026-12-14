import React, { useEffect, useRef, useState } from 'react';

const QUICK_CMDS = [
  'show ip interface brief',
  'show ip route',
  'show ip ospf neighbor',
  'show ip eigrp neighbors',
  'show ip bgp summary',
  'show vlan brief',
  'show interfaces trunk',
  'show running-config',
];

export default function SimTerminal({ net, deviceId, onCommandExecuted }) {
  const [logsByDev, setLogsByDev] = useState({});
  const [historyByDev, setHistoryByDev] = useState({});
  const [histIdx, setHistIdx] = useState(-1);
  const [input, setInput] = useState('');
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  const dev = net?.device(deviceId);
  const logs = logsByDev[deviceId] || [
    { kind: 'sys', text: `Cisco IOS Simulator — ${deviceId} (${dev?.type || 'router'}). Gõ '?' để xem lệnh, Tab để tự động hoàn thiện.` },
  ];

  useEffect(() => {
    setHistIdx(-1);
    setInput('');
    inputRef.current?.focus();
  }, [deviceId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs.length, deviceId]);

  function appendLogs(entries) {
    setLogsByDev((prev) => ({
      ...prev,
      [deviceId]: [...(prev[deviceId] || logs), ...entries],
    }));
  }

  function runLine(raw) {
    if (!dev) return;
    const cmd = raw.trim();
    const promptStr = dev.prompt();
    if (!cmd) {
      appendLogs([{ kind: 'cmd', text: promptStr }]);
      return;
    }
    const output = dev.exec(cmd);
    const newEntries = [{ kind: 'cmd', text: `${promptStr} ${cmd}` }];
    if (output) {
      newEntries.push({ kind: output.startsWith('%') ? 'err' : 'out', text: output });
    }
    appendLogs(newEntries);
    setHistoryByDev((prev) => ({
      ...prev,
      [deviceId]: [cmd, ...(prev[deviceId] || []).slice(0, 99)],
    }));
    setHistIdx(-1);
    setInput('');
    onCommandExecuted?.();
  }

  function handleKeyDown(e) {
    if (!dev) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      runLine(input);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const completed = dev.complete(input);
      if (completed !== input) setInput(completed);
    } else if (e.key === '?') {
      e.preventDefault();
      const helpText = dev.help(input);
      appendLogs([
        { kind: 'cmd', text: `${dev.prompt()} ${input}?` },
        { kind: 'sys', text: helpText || '  <cr>' },
      ]);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const hist = historyByDev[deviceId] || [];
      if (!hist.length) return;
      const nextIdx = Math.min(histIdx + 1, hist.length - 1);
      setHistIdx(nextIdx);
      setInput(hist[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const hist = historyByDev[deviceId] || [];
      if (histIdx <= 0) {
        setHistIdx(-1);
        setInput('');
      } else {
        const nextIdx = histIdx - 1;
        setHistIdx(nextIdx);
        setInput(hist[nextIdx]);
      }
    } else if (e.ctrlKey && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      runLine('end');
    } else if (e.ctrlKey && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      appendLogs([{ kind: 'cmd', text: `${dev.prompt()} ${input}^C` }]);
      setInput('');
    }
  }

  function runQuick(cmd) {
    if (!dev) return;
    const isConfig = dev.mode !== 'user' && dev.mode !== 'priv';
    runLine(isConfig ? `do ${cmd}` : cmd);
    inputRef.current?.focus();
  }

  return (
    <>
      <div className="quick-bar">
        {QUICK_CMDS.map((c) => (
          <button key={c} type="button" className="quick-chip" onClick={() => runQuick(c)}>
            {c}
          </button>
        ))}
      </div>
      <div className="sim-console" ref={scrollRef} onClick={() => inputRef.current?.focus()}>
        {logs.map((l, i) => (
          <div key={i} className={`sim-line ${l.kind}`}>
            {l.text}
          </div>
        ))}
        <div className="sim-input-row">
          <span className="sim-prompt">{dev?.prompt() || '#'}</span>
          <input
            ref={inputRef}
            className="sim-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            autoComplete="off"
            aria-label="Cisco IOS CLI"
          />
        </div>
      </div>
    </>
  );
}
