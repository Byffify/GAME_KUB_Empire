// A room that runs inside the browser: one player against bots, no server needed.
// For building screens and for demos when the network is down.
import { Room } from '../server/room';
import type { Connect } from './roomClient';

const ME = 'me';

export const localTransport = (tickMs = 700): Connect => (handlers) => {
  const room = new Room('local');
  const publish = () => handlers.onMessage({ type: 'room', ...structuredClone(room.view(ME)) });
  const clock = setInterval(() => {
    if (room.step()) publish();
  }, tickMs);
  // Deferred, so that whoever is connecting has finished setting up.
  queueMicrotask(() => {
    handlers.onOpen();
    publish();
  });
  return {
    send: (message) => {
      const error = room.handle(ME, message);
      if (error) handlers.onMessage({ type: 'error', message: error });
      else publish();
    },
    close: () => clearInterval(clock),
  };
};
