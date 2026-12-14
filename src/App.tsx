import DataCheck from './dev/DataCheck';
import OnlineRoom from './dev/OnlineRoom';

// Developer pages only; the real HUD replaces them.
// ?room=name plays online, ?local plays against bots without a server.
const query = new URLSearchParams(location.search);
const room = query.get('room');

export default function App() {
  if (room) return <OnlineRoom roomId={room} />;
  return query.has('local') ? <OnlineRoom roomId={null} /> : <DataCheck />;
}
