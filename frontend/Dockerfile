FROM node:22-alpine AS base
ENV NODE_OPTIONS="--dns-result-order=ipv4first"
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@10.33.0 --activate

WORKDIR /app

# Etapa 1: Instalar dependencias completas
FROM base AS dependencies
COPY package.json pnpm-lock.yaml ./
RUN pnpm install

# Etapa 2: Compilación de la aplicación Astro SSR
FROM base AS build
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .

ARG PUBLIC_SUPABASE_URL=""
ARG PUBLIC_SUPABASE_KEY=""
ENV PUBLIC_SUPABASE_URL=$PUBLIC_SUPABASE_URL
ENV PUBLIC_SUPABASE_KEY=$PUBLIC_SUPABASE_KEY

RUN pnpm run build
RUN pnpm prune --prod

# Etapa 3: Imagen final ligera de ejecución
FROM base AS runtime
WORKDIR /app

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./package.json

ENV HOST=0.0.0.0
ENV PORT=3000
ENV NODE_ENV=production

EXPOSE 3000
CMD ["node", "./dist/server/entry.mjs"]
