FROM node:22-alpine AS builder
WORKDIR /app
COPY package.json ./
COPY server/package*.json ./server/
COPY client/package*.json ./client/
RUN npm --prefix server ci --omit=dev && npm --prefix client ci
COPY client ./client
RUN npm --prefix client run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/server/node_modules ./server/node_modules
COPY --from=builder /app/client/dist ./client/dist
COPY package.json ./
COPY server ./server
EXPOSE 5000
CMD ["npm", "start"]
