import React, { useMemo } from 'react';
import { shortIf } from '../sim/util.js';

export default function TopologyCanvas({ topology, activeDevice, onSelectDevice, eveNodes }) {
  const { viewBox, nodeMap } = useMemo(() => {
    const nodes = topology?.nodes || [];
    const map = new Map(nodes.map((n) => [n.id, n]));
    if (!nodes.length) return { viewBox: '0 0 600 260', nodeMap: map };
    const xs = nodes.map((n) => n.x);
    const ys = nodes.map((n) => n.y);
    const minX = Math.min(...xs) - 75;
    const maxX = Math.max(...xs) + 75;
    const minY = Math.min(...ys) - 55;
    const maxY = Math.max(...ys) + 60;
    const w = Math.max(460, maxX - minX);
    const h = Math.max(220, maxY - minY);
    return { viewBox: `${minX} ${minY} ${w} ${h}`, nodeMap: map };
  }, [topology]);

  // Offset parallel links slightly so dual links (e.g. EtherChannel) are both visible
  const linkOffsets = useMemo(() => {
    const counts = new Map();
    const seen = new Map();
    for (const l of topology.links || []) {
      const k = [l.a, l.b].sort().join('--');
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    return (topology.links || []).map((l) => {
      const k = [l.a, l.b].sort().join('--');
      const total = counts.get(k) || 1;
      const idx = seen.get(k) || 0;
      seen.set(k, idx + 1);
      return total === 1 ? 0 : (idx - (total - 1) / 2) * 14;
    });
  }, [topology]);

  return (
    <div className="topo-box">
      <svg className="topo-svg" viewBox={viewBox} preserveAspectRatio="xMidYMid meet">
        {/* subtle engineering grid */}
        <defs>
          <pattern id="topo-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#1e2631" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect x="-2000" y="-2000" width="5000" height="5000" fill="url(#topo-grid)" />

        {/* Optional area / note annotations */}
        {(topology.notes || []).map((note, idx) => (
          <text
            key={idx}
            x={note.x}
            y={note.y}
            textAnchor="middle"
            fill="#8b949e"
            fontSize="11"
            fontFamily="JetBrains Mono, monospace"
          >
            {note.text}
          </text>
        ))}

        {/* Links */}
        {(topology.links || []).map((l, idx) => {
          const a = nodeMap.get(l.a);
          const b = nodeMap.get(l.b);
          if (!a || !b) return null;
          const off = linkOffsets[idx];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = (-dy / len) * off;
          const ny = (dx / len) * off;
          const x1 = a.x + nx;
          const y1 = a.y + ny;
          const x2 = b.x + nx;
          const y2 = b.y + ny;

          // Interface label positions near each endpoint
          const lx1 = x1 + (x2 - x1) * 0.24;
          const ly1 = y1 + (y2 - y1) * 0.24 - 5;
          const lx2 = x1 + (x2 - x1) * 0.76;
          const ly2 = y1 + (y2 - y1) * 0.76 - 5;

          return (
            <g key={idx}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#3d4957" strokeWidth="2" />
              <text x={lx1} y={ly1} textAnchor="middle" fill="#79c0ff" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                {shortIf(l.ai)}
              </text>
              <text x={lx2} y={ly2} textAnchor="middle" fill="#79c0ff" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                {shortIf(l.bi)}
              </text>
            </g>
          );
        })}

        {/* Nodes */}
        {(topology.nodes || []).map((n) => {
          const isActive = n.id === activeDevice;
          const eveNode = eveNodes?.[n.id];
          const isRunning = eveNode?.status === 2;
          return (
            <g
              key={n.id}
              transform={`translate(${n.x}, ${n.y})`}
              onClick={() => onSelectDevice?.(n.id)}
              style={{ cursor: 'pointer' }}
            >
              {n.type === 'router' && (
                <>
                  <circle
                    r="21"
                    fill={isActive ? '#0369a1' : '#161b22'}
                    stroke={isActive ? '#58a6ff' : '#484f58'}
                    strokeWidth={isActive ? 2.5 : 1.8}
                  />
                  <path d="M-9 -4 L9 4 M9 -4 L-9 4" stroke="#e6edf3" strokeWidth="1.5" strokeLinecap="round" />
                </>
              )}
              {n.type === 'switch' && (
                <>
                  <rect
                    x="-22"
                    y="-16"
                    width="44"
                    height="32"
                    rx="4"
                    fill={isActive ? '#0f766e' : '#161b22'}
                    stroke={isActive ? '#5eead4' : '#484f58'}
                    strokeWidth={isActive ? 2.5 : 1.8}
                  />
                  <path d="M-12 -5 L12 -5 M-12 5 L12 5" stroke="#e6edf3" strokeWidth="1.5" strokeLinecap="round" />
                </>
              )}
              {n.type === 'pc' && (
                <>
                  <rect
                    x="-18"
                    y="-14"
                    width="36"
                    height="24"
                    rx="3"
                    fill={isActive ? '#1d4ed8' : '#161b22'}
                    stroke={isActive ? '#93c5fd' : '#484f58'}
                    strokeWidth={isActive ? 2.5 : 1.8}
                  />
                  <line x1="-10" y1="14" x2="10" y2="14" stroke="#8b949e" strokeWidth="2" />
                </>
              )}

              {/* EVE-NG status dot if deployed */}
              {eveNode && (
                <circle
                  cx="17"
                  cy="-15"
                  r="4.5"
                  fill={isRunning ? '#3fb950' : '#6e7681'}
                  stroke="#0d1117"
                  strokeWidth="1.5"
                />
              )}

              <text
                y="34"
                textAnchor="middle"
                fill={isActive ? '#ffffff' : '#c9d1d9'}
                fontSize="12"
                fontWeight={isActive ? '700' : '500'}
                fontFamily="JetBrains Mono, monospace"
              >
                {n.id}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
