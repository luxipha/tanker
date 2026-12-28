FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.js ./
COPY public ./public
RUN mkdir data && chown node data
USER node
ENV PORT=8080
EXPOSE 8080
VOLUME /app/data
CMD ["node", "server.js"]
