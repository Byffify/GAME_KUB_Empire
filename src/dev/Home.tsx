// Temporary front door: create a room, join one by code, or play alone. The real UI replaces it.
import { useState } from 'react';
import { newRoomCode, parseRoomCode } from '../client/invite';

const button = 'rounded border border-slate-400 px-4 py-2 hover:bg-slate-100 disabled:opacity-40';
const enter = (search: string) => location.assign(search);

export default function Home() {
  const [input, setInput] = useState('');
  const code = parseRoomCode(input);

  return (
    <main className="mx-auto flex max-w-sm flex-col gap-4 p-6 text-slate-900">
      <h1 className="text-2xl font-bold">Empires of the New World</h1>
      <button className={`${button} font-bold`} onClick={() => enter(`?room=${newRoomCode()}`)}>
        Create a room
      </button>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (code) enter(`?room=${code}`);
        }}
      >
        <input
          className="min-w-0 flex-1 rounded border border-slate-400 px-2"
          placeholder="Room code or invite link"
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button className={button} disabled={!code}>
          Join
        </button>
      </form>
      <button className={button} onClick={() => enter('?local')}>
        Play alone against bots
      </button>
    </main>
  );
}
