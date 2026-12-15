// Server side: proves a player controls a wallet, then binds it to one seat. Never trust an address the browser just sends.
const { ethers } = require("ethers");

const MAGIC = "0x1626ba7e"; // ERC-1271 isValidSignature selector
const abi1271 = ["function isValidSignature(bytes32,bytes) view returns (bytes4)"];

/**
 * @param {{provider: import("ethers").Provider, ttlMs?: number, now?: () => number}} cfg
 * provider must reach KUB (chain 96 / 25925) so smart-account wallets can be checked with ERC-1271.
 */
function createAuth({ provider, ttlMs = 2 * 60_000, now = Date.now }) {
  const pending = new Map();   // nonce -> { room, seat, exp }
  const rooms = new Map();     // room -> { bySeat: Map<seat,address>, byAddr: Map<addressLower,seat> }

  const room_ = (r) => { if (!rooms.has(r)) rooms.set(r, { bySeat: new Map(), byAddr: new Map() }); return rooms.get(r); };
  const message = (room, seat, nonce, exp) =>
    `Empires of the New World\nเซ็นเพื่อผูกกระเป๋านี้กับที่นั่ง ${seat} ในห้อง ${room}\n(ไม่เสียค่า gas ไม่ใช่ธุรกรรม)\nnonce: ${nonce}\nหมดอายุ: ${new Date(exp).toISOString()}`;

  async function isValid(addr, msg, sig) {
    try { if (ethers.verifyMessage(msg, sig).toLowerCase() === addr.toLowerCase()) return true; } catch {}
    if ((await provider.getCode(addr)) === "0x") return false; // plain wallet and the ECDSA check failed
    try {
      const r = await new ethers.Contract(addr, abi1271, provider).isValidSignature(ethers.hashMessage(msg), sig);
      return r === MAGIC;
    } catch { return false; }
  }

  return {
    /** Step 1: server issues a one-time message for this room and seat. */
    challenge(room, seat) {
      const nonce = ethers.hexlify(ethers.randomBytes(16));
      const exp = now() + ttlMs;
      pending.set(nonce, { room, seat, exp });
      return { nonce, expires: exp, message: message(room, seat, nonce, exp) };
    },
    /** Step 2: player signed it. Returns the bound address or throws a readable error. */
    async verify({ nonce, address, signature }) {
      const c = pending.get(nonce);
      if (!c) throw new Error("ข้อความหมดอายุหรือถูกใช้ไปแล้ว");
      pending.delete(nonce); // one time only, even if the signature turns out bad
      if (now() > c.exp) throw new Error("ข้อความหมดอายุ กรุณาเซ็นใหม่");
      if (!ethers.isAddress(address)) throw new Error("ที่อยู่กระเป๋าไม่ถูกต้อง");
      if (!(await isValid(address, message(c.room, c.seat, nonce, c.exp), signature))) throw new Error("ลายเซ็นไม่ตรงกับกระเป๋า");
      const addr = ethers.getAddress(address);
      const r = room_(c.room);
      const other = r.byAddr.get(addr.toLowerCase());
      if (other !== undefined && other !== c.seat) throw new Error("กระเป๋านี้ผูกกับอีกที่นั่งในห้องนี้แล้ว (1 กระเป๋าต่อ 1 ที่นั่ง)");
      const prev = r.bySeat.get(c.seat);
      if (prev && prev !== addr) throw new Error("ที่นั่งนี้ผูกกับอีกกระเป๋าแล้ว");
      r.bySeat.set(c.seat, addr); r.byAddr.set(addr.toLowerCase(), c.seat);
      return { room: c.room, seat: c.seat, address: addr };
    },
    /** Wallets by seat for startMatch(): [addr|null x4]. Anything unproven stays null. */
    players(room) {
      const r = rooms.get(room);
      return [0, 1, 2, 3].map((s) => r?.bySeat.get(s) ?? null);
    },
    /** Seat left or disconnected before buying: free the binding. */
    release(room, seat) {
      const r = rooms.get(room); const a = r?.bySeat.get(seat);
      if (a) { r.bySeat.delete(seat); r.byAddr.delete(a.toLowerCase()); }
    },
  };
}
module.exports = { createAuth };
