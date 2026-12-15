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
};
