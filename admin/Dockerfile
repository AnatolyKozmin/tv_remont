# Админка: Node без единой внешней зависимости — ставить нечего.
FROM node:22-alpine

WORKDIR /app

COPY package.json ./
COPY lib/    ./lib/
COPY admin/  ./admin/
COPY robots.txt ./
COPY assets/ ./assets/

# content/ и public/ приходят томами из docker-compose:
# content — исходные тексты, public — собранный сайт, который отдаёт nginx.

ENV ADMIN_PORT=3000
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1:3000/admin/login >/dev/null || exit 1

CMD ["node", "admin/server.js"]
