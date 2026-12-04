# Built on Google Cloud Build and run on Cloud Run.
# Stage 1 builds the static site (out/). Stage 2 runs server.mjs, which serves it and the /api routes.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY server.mjs ./
COPY --from=build /app/out ./out
EXPOSE 8080
USER node
CMD ["node", "server.mjs"]
