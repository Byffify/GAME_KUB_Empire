// Connects a Room to PartyKit: sockets in, per-player views out, and a clock for bots and timers.
import type * as Party from 'partykit/server';
import { recorderFromEnv } from '../chain/kub';
import { matchRecord, type Recorder } from '../chain/record';
import type { ServerMessage } from './protocol';
import { Room } from './room';

const TICK_MS = 700; // the pause between bot moves, so players can follow them

export default class GameServer implements Party.Server {
  private game: Room;
  private clock: ReturnType<typeof setInterval> | null = null;

  private recorder: Recorder | null;

  // PartyKit passes only the room; tests also pass a recorder.
  constructor(readonly room: Party.Room, recorder?: Recorder | null) {
    this.recorder = recorder === undefined ? recorderFromEnv(room.env ?? {}) : recorder;
    this.game = new Room(room.id);
  }

  onConnect(connection: Party.Connection) {
    this.clock ??= setInterval(() => {
      if (this.game.step()) {
        this.broadcast();
        void this.recordIfFinished();
      }
    }, TICK_MS);
    this.send(connection, { type: 'room', ...this.game.view(connection.id) });
  }

  onMessage(raw: string | ArrayBuffer | ArrayBufferView, sender: Party.Connection) {
    let message: unknown;
    try {
      message = JSON.parse(String(raw));
    } catch {
      message = null;
    }
    const error = this.game.handle(sender.id, message);
    if (error) this.send(sender, { type: 'error', message: error });
    else {
      this.broadcast();
      void this.recordIfFinished();
    }
  }

  onClose(connection: Party.Connection) {
    this.game.leave(connection.id);
    if ([...this.room.getConnections()].length > 0) return this.broadcast();
    // Nobody is watching: stop the clock. The game resumes when someone comes back.
    if (this.clock) clearInterval(this.clock);
    this.clock = null;
  }

  onError(connection: Party.Connection) {
    this.onClose(connection);
  }

  private async recordIfFinished() {
    const game = this.game.takeFinished();
    if (!game) return;
    if (!this.recorder) {
      this.game.setChain(game.id, { status: 'off' });
    } else {
      try {
        const tx = await this.recorder(await matchRecord(game));
        this.game.setChain(game.id, { status: 'recorded', tx });
      } catch (error) {
        console.error('Recording the match failed', error);
        this.game.setChain(game.id, { status: 'failed' });
      }
    }
    this.broadcast();
  }

  private broadcast() {
    for (const connection of this.room.getConnections()) {
      this.send(connection, { type: 'room', ...this.game.view(connection.id) });
    }
  }

  private send(connection: Party.Connection, message: ServerMessage) {
    connection.send(JSON.stringify(message));
  }
}
