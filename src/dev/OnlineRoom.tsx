// Temporary developer page for testing play. The real HUD replaces it; it shows how to use useRoom.
import { useEffect, useState } from 'react';
import { useRoom } from '../client/useRoom';
import { COSTS, FACTIONS, FACTION_IDS, RESOURCE_TYPES } from '../engine/constants';
import { routeCost } from '../engine/gameEngine';
import type { Action, FactionId, GameState, ResourceType, Resources } from '../engine/gameTypes';
import type { LegalMoves } from '../engine/moves';
import { canDeliverTo } from '../engine/network';
import type { Seat } from '../server/protocol';
import Invite from './Invite';

const button = 'rounded border border-slate-400 px-3 py-1 text-sm hover:bg-slate-100 disabled:opacity-40';
const amounts = (r: Partial<Resources>) =>
  RESOURCE_TYPES.filter((t) => r[t]).map((t) => `${r[t]} ${t}`).join(' + ') || 'free';

/** roomId null: play against bots in this browser, without a server. */
export default function OnlineRoom({ roomId }: { roomId: string | null }) {
  const { connected, error, seats, you, game, chain, can, join, start, act } = useRoom(roomId);
  const [name, setName] = useState(() => sessionStorage.getItem('name') ?? '');

  return (
    <main className="mx-auto max-w-3xl p-4 text-sm text-slate-900">
      <a className="underline" href="./">← Home</a>
      <h1 className="text-2xl font-bold">{roomId === null ? 'Local game' : 'Online room'}</h1>
      {roomId !== null && <Invite code={roomId} />}
      <p className="mb-2">{connected ? 'Connected' : 'Connecting…'}</p>
      {error && <p className="mb-2 font-bold text-red-700">{error}</p>}

      {(!game || game.phase === 'ended') && connected && (
        <section className="mb-4 flex flex-wrap items-center gap-2">
          <input className="rounded border border-slate-400 px-2 py-1" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
          {FACTION_IDS.map((f) => (
            <button key={f} className={button} disabled={seats[f] !== null && you !== f} onClick={() => join(f, name)}>
              {FACTIONS[f].name}
              {seats[f] ? ` · ${seats[f]!.name}` : ''}
            </button>
          ))}
          <button className={`${button} font-bold`} disabled={!you} onClick={() => start()}>
            Start (bots fill empty seats)
          </button>
        </section>
      )}

      {chain && (
        <p className="mb-2">
          Chain record: {chain.status}
          {chain.tx && (
            <>
              {' · '}
              <a className="underline" href={`https://testnet.kubscan.com/tx/${chain.tx}`} target="_blank" rel="noreferrer">
                view on KUBScan
              </a>
            </>
          )}
        </p>
      )}

      {game && <Table game={game} seats={seats} you={you} can={can} act={act} />}
    </main>
  );
}

interface TableProps {
  game: GameState;
  seats: Record<FactionId, Seat | null>;
  you: FactionId | null;
  can: LegalMoves;
  act: (a: Action) => void;
}

function Table({ game, seats, you, can, act }: TableProps) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  const [give, setGive] = useState<ResourceType>('Timber');
  const [get, setGet] = useState<ResourceType>('Silver');
  const current = game.turnOrder[game.turnIndex];
  const mine = you ? game.players[you].resources : null;
  const nodeName = (id: string) => game.nodes[id].name;
  const offer = game.pendingTrade;
  const { order } = game;
  const myTurn = you === current && game.phase !== 'ended';

  return (
    <>
      <p className="mb-2 font-bold">
        {game.phase === 'ended'
          ? `${FACTIONS[game.winner!].name} wins`
          : `Round ${game.round} · ${FACTIONS[current].name}'s turn · ${Math.max(0, Math.ceil((game.deadline - now) / 1000))}s`}
        {game.lastRoll ? ` · rolled ${game.lastRoll[0] + game.lastRoll[1]}` : ''}
      </p>
      {order && (
        <p className="mb-2 rounded border-2 border-amber-500 bg-amber-50 p-2">
          Order: {nodeName(order.destination)} wants {amounts(order.needs)} · {order.vp} VP · {order.roundsLeft} rounds left
          {you && canDeliverTo(game, you, order.destination) ? ' · your routes reach it' : ''}
        </p>
      )}

      <table className="mb-3 border-collapse">
        <tbody>
          <tr>
            {['Faction', 'Player', 'VP', ...RESOURCE_TYPES].map((h) => (
              <th key={h} className="border border-slate-300 bg-slate-100 px-2 py-1 text-left">{h}</th>
            ))}
          </tr>
          {game.turnOrder.map((f) => {
            const p = game.players[f];
            const seat = seats[f];
            return (
              <tr key={f} className={f === current ? 'bg-amber-100' : ''}>
                {[
                  `${FACTIONS[f].name}${f === you ? ' (you)' : ''}`,
                  p.isBot ? 'bot' : `${p.name}${seat?.connected ? '' : ' (away)'}`,
                  p.vp,
                  ...RESOURCE_TYPES.map((t) => p.resources[t]),
                ].map((v, i) => (
                  <td key={i} className="border border-slate-300 px-2 py-1">{v}</td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>

      {offer && offer.to === you && (
        <p className="mb-2 flex items-center gap-2">
          {FACTIONS[offer.from].name} offers {amounts(offer.give)} for {amounts(offer.get)}
          <button className={button} onClick={() => act({ type: 'TRADE_ACCEPT' })}>Accept</button>
          <button className={button} onClick={() => act({ type: 'TRADE_DECLINE' })}>Decline</button>
        </p>
      )}

      {myTurn && (
        <section className="mb-3 flex flex-wrap items-center gap-2">
          <button className={button} disabled={!can.roll} onClick={() => act({ type: 'ROLL' })}>Roll</button>
          <button className={button} disabled={!can.deliver} onClick={() => act({ type: 'DELIVER' })}>Deliver</button>
          {can.routes.map((id) => (
            <button key={id} className={button} onClick={() => act({ type: 'BUILD_ROUTE', laneId: id })}>
              Route {nodeName(game.lanes[id].from)}–{nodeName(game.lanes[id].to)} ({amounts(routeCost(game, you!))})
            </button>
          ))}
          {can.ports.map((id) => (
            <button key={id} className={button} onClick={() => act({ type: 'BUILD_PORT', nodeId: id })}>
              Port {nodeName(id)} ({amounts(COSTS.port)})
            </button>
          ))}
          {can.upgrades.map((id) => (
            <button key={id} className={button} onClick={() => act({ type: 'UPGRADE', nodeId: id })}>
              Colony {nodeName(id)} ({amounts(COSTS.colony)})
            </button>
          ))}
          {can.attacks.map(({ from, target }) => (
            <button key={`${from}-${target}`} className={button} onClick={() => act({ type: 'ATTACK', from, target })}>
              Attack {nodeName(target)} from {nodeName(from)} ({amounts(COSTS.attack)})
            </button>
          ))}
          {myTurn && game.phase === 'action' && mine && (
            <span className="flex items-center gap-1">
              Bank
              <select value={give} onChange={(e) => setGive(e.target.value as ResourceType)}>
                {RESOURCE_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
              →
              <select value={get} onChange={(e) => setGet(e.target.value as ResourceType)}>
                {RESOURCE_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
              <button className={button} onClick={() => act({ type: 'BANK', give, get })}>Trade</button>
            </span>
          )}
          <button className={button} disabled={!can.endTurn} onClick={() => act({ type: 'END_TURN' })}>End turn</button>
        </section>
      )}

      <ul className="list-disc pl-5">
        {game.log.slice(-8).reverse().map((entry, i) => (
          <li key={game.log.length - i}>{entry.text}</li>
        ))}
      </ul>
    </>
  );
}
