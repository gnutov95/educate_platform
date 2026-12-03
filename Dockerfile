FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN --mount=type=secret,id=proxy_ca if [ -f /run/secrets/proxy_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca; fi; npm ci
COPY . .
RUN npm run build \
    && mkdir -p /runtime/src /runtime/node_modules \
    && cp -r dist server package.json /runtime/ \
    && cp src/content.js src/grade.js /runtime/src/ \
    && cp -r node_modules/sql.js /runtime/node_modules/ \
    && mkdir /runtime/data

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production DB_PATH=/app/data/academy.sqlite PORT=8787 BIND_HOST=0.0.0.0
COPY --from=build --chown=node:node /runtime/ ./
USER node
EXPOSE 8787
HEALTHCHECK --interval=5s --timeout=3s CMD ["node","-e","fetch('http://127.0.0.1:8787/health/ready').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"]
CMD ["node","server/index.mjs"]
