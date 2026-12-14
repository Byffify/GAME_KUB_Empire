import { useState } from 'react';
import { inviteLink } from '../client/invite';

/** The room code and a link to send to friends. */
export default function Invite({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const link = inviteLink(code, location.href);
  const onlyHere = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  // Browsers allow the clipboard only on https or localhost; the field can always be selected by hand.
  const copy = () => navigator.clipboard?.writeText(link).then(() => setCopied(true));

  return (
    <section className="mb-4">
      <p>
        Room code <strong className="text-2xl tracking-widest">{code}</strong>
      </p>
      <div className="flex gap-2">
        <input readOnly className="min-w-0 flex-1 rounded border border-slate-400 px-2" value={link} onFocus={(e) => e.target.select()} />
        <button className="rounded border border-slate-400 px-3 py-1 hover:bg-slate-100" onClick={copy}>
          {copied ? 'Copied' : 'Copy invite link'}
        </button>
      </div>
      {onlyHere && <p className="text-slate-500">This localhost link only works on this computer.</p>}
    </section>
  );
}
