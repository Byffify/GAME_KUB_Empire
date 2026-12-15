FROM node:22-alpine AS build
WORKDIR /game
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm test && npm run build

FROM node:22-alpine
WORKDIR /game
ENV NODE_ENV=production PORT=3000
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY --from=build /game/dist ./dist
COPY server ./server
COPY --from=build /game/src/game ./src/game
COPY art/World/frontier.json ./art/World/frontier.json
COPY vendor ./vendor
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=4s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","server/start.js"]
