# ---- Stage 1: compile the React panel (Vite) ----
FROM node:24-alpine AS client
WORKDIR /app
COPY package*.json ./
COPY client/package.json client/
RUN npm ci
COPY client client
# La salida va a ../public/app (ver client/vite.config.js)
RUN mkdir -p public && npm --prefix client run build

# ---- Stage 2: Express server + HBS ----
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY package*.json ./
COPY client/package.json client/
RUN npm ci --omit=dev --workspaces=false
COPY server server
COPY public public
COPY --from=client /app/public/app public/app
EXPOSE 3000
USER node
CMD ["node", "server/index.js"]
