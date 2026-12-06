FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY server ./server

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3001

USER node
EXPOSE 3001

CMD ["node", "server/index.js"]
