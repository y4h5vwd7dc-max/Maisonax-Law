# MAISONAX · Telegram Mini App — образ без внешних зависимостей
FROM node:22-alpine
WORKDIR /app
COPY package.json build.js server.js bot.js ./
COPY src ./src
COPY tools ./tools
RUN node build.js && node tools/selftest.js && mkdir -p /app/data && chown -R node:node /app
ENV PORT=8080 NODE_ENV=production
EXPOSE 8080
VOLUME ["/app/data"]
USER node
CMD ["node", "server.js"]
