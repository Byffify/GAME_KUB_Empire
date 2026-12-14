// Temporary developer page for checking the engine's data. The real HUD replaces it.
import { useState } from 'react';
import { BANK_RATE, COSTS, FACTIONS, RESOURCE_TYPES } from '../engine/constants';
import { createGame } from '../engine/createGame';
import type { ResourceType, Resources } from '../engine/gameTypes';

const COLOR: Record<ResourceType, string> = {
  Gold: '#F2B91D',
  Silver: '#C3CCD6',
  Spice: '#E2492F',
  Sugar: '#F08CB4',
  Timber: '#4FA64A',
};

const newGame = () => createGame({ id: 'dev', humans: { england: 'You' } });
const amounts = (r: Partial<Resources>) =>
  RESOURCE_TYPES.filter((t) => r[t]).map((t) => `${r[t]} ${t}`).join(' + ');
const cell = 'border border-slate-300 px-2 py-1 text-left';

function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="mb-6 border-collapse text-sm">
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h} className={`${cell} bg-slate-100`}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {row.map((v, j) => (
              <td key={j} className={cell}>{v}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function DataCheck() {
  const [game, setGame] = useState(newGame);
  const [selected, setSelected] = useState('london');
  const nodes = Object.values(game.nodes);
  const lanes = Object.values(game.lanes);
  const node = game.nodes[selected];
  const neighbours = lanes
    .filter((l) => l.from === selected || l.to === selected)
    .map((l) => (l.from === selected ? l.to : l.from));

  return (
    <main className="mx-auto max-w-5xl p-4 text-slate-900">
      <h1 className="text-2xl font-bold">Engine data check</h1>
      <p className="mb-3 text-sm">
        {nodes.length} nodes · {lanes.length} lanes · round {game.round} · phase {game.phase}. Click a node to see its
        neighbours.
      </p>

      {game.order && (
        <section className="mb-3 rounded-lg border-2 border-amber-500 bg-amber-50 p-3 text-sm">
          <strong>Delivery order:</strong> {game.nodes[game.order.destination].name} wants {amounts(game.order.needs)} ·{' '}
          {game.order.vp} VP · {game.order.roundsLeft} rounds left
        </section>
      )}

      <svg viewBox="-7.6 -3.8 15.2 7.9" className="w-full rounded-lg bg-sky-900">
        {lanes.map((l) => {
          const [x1, y1] = game.nodes[l.from].pos3D;
          const [x2, y2] = game.nodes[l.to].pos3D;
          const on = l.from === selected || l.to === selected;
          // The Pacific lane leaves the west edge and comes back from the east; the northern one bends over London.
          const d =
            l.id === 'mexico-canton'
              ? `M${x1} ${y1} L-7.6 -1.1 M7.6 -1.1 L${x2} ${y2}`
              : l.id === 'amsterdam-newfoundland'
                ? `M${x1} ${y1} Q-0.8 -4.2 ${x2} ${y2}`
                : `M${x1} ${y1} L${x2} ${y2}`;
          return <path key={l.id} d={d} fill="none" stroke={on ? '#FFD83D' : '#ffffff66'} strokeWidth={on ? 0.09 : 0.04} />;
        })}
        {nodes.map((n) => (
          <g key={n.id} transform={`translate(${n.pos3D[0]} ${n.pos3D[1]})`} onClick={() => setSelected(n.id)} className="cursor-pointer">
            <circle
              r={0.34}
              fill={n.owner ? FACTIONS[n.owner].color : n.resource ? COLOR[n.resource] : '#94a3b8'}
              stroke={n.id === selected ? '#FFD83D' : n.id === game.order?.destination ? '#fb923c' : '#0f172a'}
              strokeWidth={n.id === selected || n.id === game.order?.destination ? 0.1 : 0.04}
            />
            <text y={0.09} textAnchor="middle" fontSize={0.28} fontWeight={700} fill="#0f172a">
              {n.diceNumber ?? (n.owner ? '⌂' : '–')}
            </text>
            <text y={0.64} textAnchor="middle" fontSize={0.24} fill="#fff">
              {n.name}
              {n.isDiscovery ? ' ★' : ''}
            </text>
          </g>
        ))}
      </svg>

      <section className="my-4 rounded-lg border border-slate-300 p-3 text-sm">
        <strong>{node.name}</strong> · id <code>{node.id}</code> ·{' '}
        {node.resource ? `${node.resource}, dice ${node.diceNumber}` : 'no production'}
        {node.isDiscovery ? ' · Discovery ★' : ''}
        <br />
        {node.lore}
        <br />
        Connects to: {neighbours.map((id) => game.nodes[id].name).join(', ')}
      </section>

      <div className="mb-2 flex items-center gap-3">
        <h2 className="text-lg font-bold">Starting state</h2>
        <button className="rounded border border-slate-400 px-3 py-1 text-sm hover:bg-slate-100" onClick={() => setGame(newGame())}>
          New game (reshuffle turn order)
        </button>
      </div>
      <Table
        head={['Turn', 'Faction', 'Player', 'VP', ...RESOURCE_TYPES, 'Bank rate', 'Bonus']}
        rows={game.turnOrder.map((id, i) => {
          const p = game.players[id];
          return [
            i + 1,
            FACTIONS[id].name,
            p.isBot ? 'bot' : p.name,
            p.vp,
            ...RESOURCE_TYPES.map((t) => p.resources[t]),
            `${BANK_RATE[id]}:1`,
            FACTIONS[id].bonus,
          ];
        })}
      />

      <h2 className="mb-2 text-lg font-bold">Costs</h2>
      <Table head={['Action', 'Cost']} rows={Object.entries(COSTS).map(([name, cost]) => [name, amounts(cost)])} />

      <h2 className="mb-2 text-lg font-bold">Nodes</h2>
      <Table
        head={['Node', 'Resource', 'Dice', 'Discovery']}
        rows={nodes.map((n) => [n.name, n.resource ?? '-', n.diceNumber ?? '-', n.isDiscovery ? '★' : ''])}
      />
    </main>
  );
}
