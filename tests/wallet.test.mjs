import test from "node:test";
import assert from "node:assert/strict";
import { readWallet } from "../src/game/wallet.js";

const address = "0x" + "12".repeat(20);
const word = (n) => "0x" + n.toString(16).padStart(64, "0");
test("wallet uses read calls on KUB Testnet and distinguishes zero from an unavailable balance", async () => {
  const calls = [];
  const p = {
    request({ method, params }) {
      calls.push(method);
      if (method === "eth_accounts") return [address];
      if (method === "eth_chainId") return "0x6545";
      if (method === "eth_getBalance") return "0x0";
      if (method === "eth_call") {
        assert.equal(params[1], "latest");
        return params[0].data === "0x313ce567" ? word(6n) : word(9250000n);
      }
      throw Error(method);
    },
  };
  assert.deepEqual(await readWallet(p), {
    status: "connected",
    address,
    kub: "0",
    crown: "9.25",
  });
  assert.equal(calls.includes("eth_requestAccounts"), false);
  const base = p.request;
  p.request = (args) => (args.method === "eth_call" ? "0x" : base(args));
  assert.deepEqual(await readWallet(p), {
    status: "connected",
    address,
    kub: "0",
    crown: null,
  });
});
test("wallet does not read balances on the wrong network or after denied consent", async () => {
  const calls = [];
  const p = {
    request({ method }) {
      calls.push(method);
      if (method === "eth_requestAccounts") return [address];
      if (method === "eth_chainId") return "0x1";
      throw Error(method);
    },
  };
  assert.deepEqual(await readWallet(p, { connect: true }), {
    status: "wrong-network",
    address,
  });
  assert.deepEqual(calls, ["eth_requestAccounts", "eth_chainId"]);
  p.request = () => {
    throw Object.assign(Error("cancelled"), { code: 4001 });
  };
  assert.deepEqual(await readWallet(p, { connect: true }), {
    status: "rejected",
  });
});
