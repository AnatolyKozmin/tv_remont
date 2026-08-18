# Nginx отдаёт только готовую статику из тома public.
# Сами страницы сюда не копируются: их генерирует админка в общий том.
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1/healthz || exit 1
