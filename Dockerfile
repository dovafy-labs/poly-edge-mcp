FROM node:22-alpine

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev

COPY bin ./bin
COPY src ./src

ENTRYPOINT ["node", "bin/poly-edge-mcp.mjs"]
