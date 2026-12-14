import { parseRoomCode } from './client/invite';
import DataCheck from './dev/DataCheck';
import Home from './dev/Home';
import OnlineRoom from './dev/OnlineRoom';

// Developer pages only; the real HUD replaces them.
// ?room=CODE plays online, ?local plays against bots without a server, ?data shows the map data.
const query = new URLSearchParams(location.search);
const room = parseRoomCode(query.get('room') ?? '');

export default function App() {
  if (room) return <OnlineRoom roomId={room} />;
  if (query.has('local')) return <OnlineRoom roomId={null} />;
  return query.has('data') ? <DataCheck /> : <Home />;
}
