FROM node:20-alpine

# arca-facturacion usa OpenSSL para firmar tokens WSAA
RUN apk add --no-cache openssl

WORKDIR /app

COPY package*.json ./
COPY scripts/ ./scripts/
RUN npm install --omit=dev

COPY src/ ./src/

EXPOSE 3000

CMD ["node", "src/index.js"]
