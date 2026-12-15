import { service } from "./server/rooms.js";
const install = (server) => {
  server.middlewares.use(service());
};
export default {
  plugins: [
    {
      name: "voyage-rooms",
      configureServer: install,
      configurePreviewServer: install,
    },
  ],
  // the vendored chain client is CommonJS
  build: { commonjsOptions: { include: [/node_modules/, /vendor/] } },
};
