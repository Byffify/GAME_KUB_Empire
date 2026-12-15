// Vercel entry for the room API. The static client is served from dist/; see vercel.json and docs/VERCEL.md.
import { service } from "../server/rooms.js";

const handler = service();
export const config = { maxDuration: 60 };
export default (req, res) =>
  handler(req, res, () => {
    res.statusCode = 404;
    res.end("Not found");
  });
