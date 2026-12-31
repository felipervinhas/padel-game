FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY index.mjs ./
USER node
ENV PORTA=8080
EXPOSE 8080
CMD ["node", "index.mjs"]
