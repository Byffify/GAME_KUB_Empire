import { icon } from "../art";
let active;
export function voiceButton() {
  const buttons = document.querySelectorAll("[data-a=mic]");
  if (!buttons.length) return;
  const count = active
    ? [...active.peers.values()].filter(
        (p) => p.connectionState === "connected",
      ).length
    : 0;
  for (const btn of buttons) {
    btn.classList.toggle("talking", !!active);
    btn.title = active
      ? "Leave voice · " + count + " connected"
      : "Join voice chat";
    btn.setAttribute("aria-label", btn.title);
    btn.innerHTML =
      icon(active ? "Mic" : "MicOff", 20) +
      (active ? "<small>" + count + "</small>" : "");
  }
}
export function stopVoice() {
  const call = active;
  active = null;
  if (call) {
    clearTimeout(call.timer);
    call.stream.getTracks().forEach((t) => t.stop());
    for (const peer of call.peers.values()) peer.close();
    call.send({ voice: null }).catch(() => {});
  }
  voiceButton();
}
export async function startVoice(send, notify, stillInRoom) {
  if (active) {
    stopVoice();
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection)
    return notify("Voice needs HTTPS or localhost. Use room chat here.");
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (!stillInRoom() || active) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    const peers = new Map(),
      call = { stream, send, peers };
    active = call;
    voiceButton();
    const { id, iceServers = [] } = await send({ voice: "join" });
    if (active !== call) return;
    function open(key) {
      const peer = new RTCPeerConnection({ iceServers });
      peers.set(key, peer);
      stream.getTracks().forEach((t) => peer.addTrack(t, stream));
      const audio = new Audio();
      peer.ontrack = (e) => {
        audio.srcObject = e.streams[0];
        audio
          .play()
          .catch(() => notify("Allow audio in this tab to hear your crew."));
      };
      peer.onconnectionstatechange = () => {
        voiceButton();
        if (peer.connectionState === "failed")
          notify("Voice unavailable on this network. Use room chat.");
      };
      peer.onicecandidate = ({ candidate }) => {
        if (candidate === null && active === call)
          send({
            voice: id,
            target: key,
            description: peer.localDescription,
          }).catch(() => notify("Could not connect audio. Rejoin voice."));
      };
      return peer;
    }
    async function tick() {
      if (active !== call) return;
      try {
        const state = await send({ voice: id });
        if (active !== call) return;
        for (const [key, peer] of peers)
          if (!state.peers.includes(key)) {
            peer.close();
            peers.delete(key);
          }
        for (const key of state.peers)
          if (id < key && !peers.has(key))
            await open(key).setLocalDescription();
        for (const { from, description } of state.messages) {
          if (!state.peers.includes(from)) continue;
          const peer = peers.get(from) || open(from);
          await peer.setRemoteDescription(description);
          if (description.type === "offer") await peer.setLocalDescription();
        }
        voiceButton();
        call.timer = setTimeout(tick, 1100);
      } catch {
        if (active === call) {
          stopVoice();
          notify("Voice disconnected. Tap the mic to rejoin.");
        }
      }
    }
    notify("Mic on · Ask your crew to join voice too.");
    tick();
  } catch {
    stopVoice();
    notify(
      "Could not start voice. Check microphone permission or use room chat.",
    );
  }
}
window.addEventListener("pagehide", stopVoice);
