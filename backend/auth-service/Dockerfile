FROM node:20-alpine AS builder

WORKDIR /app

COPY package.json . 

RUN npm install 

FROM node:20-alpine

WORKDIR /app

COPY --from=builder /app/node_modules ./node_modules

COPY . .

EXPOSE 3001

RUN addgroup -g 1001 -S nodejs

RUN adduser -S nodejs -u 1001

USER nodejs

CMD ["npm", "start"]




