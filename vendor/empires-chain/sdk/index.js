// ESM entry for the game server: import { createRelayerChain, chainDiceSource, createAuth } from "empires-chain"
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

const events = require("../src/chain/events.js");
const auth = require("../src/chain/auth.js");
const relayer = require("../src/chain/relayer.js");
const client = require("../src/chain/client.js");
export const abi = require("../src/chain/abi.json");

export const { createChain, rollDie, chainDiceSource, seedHashOf, newSeed, KIND } = events;
export const { createAuth } = auth;
export const { createRelayerChain } = relayer;
export const { createClient, fromSigner, fromEip1193, friendlyError, ChainError } = client;
