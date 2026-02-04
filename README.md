# Monorepo Starter Template

A production-ready TypeScript monorepo template with:

- **API Server**: Hono + tRPC (deploys to Vercel)
- **Background Workers**: BullMQ Pro + PM2 (Docker/VPS deployment)
- **Frontend**: Next.js 15 + React 19 + Tailwind CSS
- **Database**: PostgreSQL + Drizzle ORM
- **Queue**: Redis + BullMQ Pro
- **Auth**: Privy embedded wallets + Discord OAuth

## Quick Start

```bash
# 1. Install dependencies
bun install

# 2. Copy environment files
cp apps/api/.env.example apps/api/.env
cp apps/worker/.env.example apps/worker/.env
cp apps/web-v2/.env.example apps/web-v2/.env.local

# 3. Set up your database
bun db:push

# 4. Start development
bun dev
```

---

## Project Structure

```
your-project/
├── apps/
│   ├── api/              # Hono + tRPC API server
│   ├── worker/           # BullMQ job processors
│   └── web-v2/           # Next.js frontend
├── packages/
│   ├── db/               # Drizzle ORM (schemas, repositories)
│   ├── utils/            # Shared utilities
│   ├── logger/           # Pino logging
│   ├── redis/            # Redis client
│   ├── events/           # Pub/sub event types
│   └── types/            # Shared TypeScript types
├── turbo.json            # Build orchestration
└── package.json          # Workspace root
```

---

## Environment Variables Setup

### 1. Database (PostgreSQL)

You'll need a PostgreSQL database. Recommended: [Supabase](https://supabase.com) (free tier available).

```bash
# In apps/api/.env and apps/worker/.env
DATABASE_URL="postgresql://user:password@host:5432/database"
DATABASE_URL_POOLED="postgresql://user:password@host:6543/database"  # Transaction pooler (Supabase)
```

**Supabase Setup:**

1. Create a new project at [supabase.com](https://supabase.com)
2. Go to Settings → Database → Connection String
3. Copy the "Transaction" connection string (port 6543) for `DATABASE_URL_POOLED`
4. Copy the "Session" connection string (port 5432) for `DATABASE_URL`

### 2. Redis

Required for job queues and caching. Recommended: [Upstash](https://upstash.com) (free tier) or [Railway](https://railway.app).

```bash
REDIS_URL="redis://default:password@host:6379"
```

**Upstash Setup:**

1. Create a Redis database at [upstash.com](https://upstash.com)
2. Copy the Redis URL from the console

### 3. Privy (Authentication & Wallets)

Privy provides embedded wallets and authentication. [Get started at privy.io](https://privy.io).

```bash
PRIVY_APP_ID="your-app-id"
PRIVY_APP_SECRET="your-app-secret"
PRIVY_SIGNER_ID="your-signer-id"              # For server-side signing
PRIVY_SIGNER_PRIVATE_KEY="your-signer-key"    # For server-side signing
```

**Privy Setup:**

1. Create an app at [console.privy.io](https://console.privy.io)
2. Enable "Embedded Wallets" in app settings
3. Create a Server Signer for backend transaction signing
4. Copy the App ID, App Secret, Signer ID, and Signer Private Key

### 4. Discord OAuth (Optional)

For Discord-based authentication and role-based access.

```bash
DISCORD_CLIENT_ID="your-client-id"
DISCORD_CLIENT_SECRET="your-client-secret"
DISCORD_REDIRECT_URI="http://localhost:3001/api/auth/discord/callback"
DISCORD_BOT_TOKEN="your-bot-token"  # For guild membership checks
```

**Discord Setup:**

1. Create an app at [discord.com/developers](https://discord.com/developers/applications)
2. Enable OAuth2 and add redirect URIs
3. Create a bot if you need guild membership checks

### 5. JWT Secret

For signing authentication tokens. Must be at least 32 characters.

```bash
JWT_SECRET="your-super-secret-jwt-key-at-least-32-chars"
```

Generate a secure secret:

```bash
openssl rand -base64 32
```

### 6. Blockchain RPC (If needed)

For blockchain interactions. Get a free RPC from [Alchemy](https://alchemy.com) or [Infura](https://infura.io).

```bash
POLYGON_RPC_URL="https://polygon-mainnet.g.alchemy.com/v2/your-key"
CHAIN_ID="137"  # Polygon Mainnet
```

---

## Complete .env Examples

### apps/api/.env

```bash
# Server
PORT=3001
NODE_ENV=development

# Database
DATABASE_URL="postgresql://user:pass@host:5432/db"
DATABASE_URL_POOLED="postgresql://user:pass@host:6543/db"

# Redis
REDIS_URL="redis://default:pass@host:6379"

# Auth
PRIVY_APP_ID=""
PRIVY_APP_SECRET=""
JWT_SECRET=""

# Discord (optional)
DISCORD_CLIENT_ID=""
DISCORD_CLIENT_SECRET=""
DISCORD_REDIRECT_URI="http://localhost:3001/api/auth/discord/callback"

# URLs
FRONTEND_URL="http://localhost:3000"
WEB_URL="http://localhost:3000"

# Logging
LOG_LEVEL="debug"
LOG_PRETTY="true"
```

### apps/worker/.env

```bash
# Database (use direct connection for workers)
DATABASE_URL="postgresql://user:pass@host:5432/db"
WORKER_DB_POOL_SIZE=3

# Redis
REDIS_URL="redis://default:pass@host:6379"

# Auth
PRIVY_APP_ID=""
PRIVY_APP_SECRET=""
PRIVY_SIGNER_ID=""
PRIVY_SIGNER_PRIVATE_KEY=""

# Blockchain (if needed)
RPC_URL="https://polygon-mainnet.g.alchemy.com/v2/key"
CHAIN_ID=137

# Webhooks (optional)
BUY_SELL_FEED=""  # Discord webhook URL

# Logging
LOG_LEVEL="info"
LOG_PRETTY="false"
```

### apps/web-v2/.env.local

```bash
# API
NEXT_PUBLIC_API_URL="http://localhost:3001"

# Privy
NEXT_PUBLIC_PRIVY_APP_ID=""

# Feature flags
NEXT_PUBLIC_ENABLE_FEATURE_X="true"
```

---

## Development Commands

```bash
# Start all apps in development mode
bun dev

# Start individual apps
bun dev:web          # Frontend only (port 3000)
bun dev:server       # API only (port 3001)

# Database
bun db:push          # Push schema to database
bun db:generate      # Generate migrations
bun db:studio        # Open Drizzle Studio (GUI)

# Type checking
bun check-types      # Check all packages

# Building
bun build            # Build all apps
```

---

## Production Deployment

### API (Vercel)

1. Connect your GitHub repo to Vercel
2. Set root directory to `apps/api`
3. Build command: `cd ../.. && bun install && bun run build --filter=@your-org/api`
4. Add all environment variables in Vercel dashboard

### Worker (Docker/VPS)

```bash
# Build the Docker image
cd apps/worker
docker build -t your-worker .

# Run with environment file
docker run --env-file .env -d your-worker
```

Or use the included `docker-compose.yml` for deployment platforms like Dokploy, Railway, or Render.

### Frontend (Vercel)

1. Connect your GitHub repo to Vercel
2. Set root directory to `apps/web-v2`
3. Framework preset: Next.js
4. Add environment variables

---

## Key Patterns Used

### Error Handling

Always use `catchError` instead of try/catch:

```typescript
import { catchError } from "@your-org/utils";

const [error, data] = await catchError(someAsyncOperation());
if (error) {
  logger.error("context", "Operation failed", { error: error.message });
  return;
}
// Use data safely
```

### Repository Pattern (Database)

```typescript
// packages/db/src/repositories/user.repository.ts
export class UserRepository {
  constructor(private db: PoolDb) {}

  async findById(id: string) {
    return this.db.query.users.findFirst({
      where: eq(users.id, id),
    });
  }

  async create(data: CreateUserData) {
    return this.db.insert(users).values(data).returning();
  }
}
```

### tRPC Routers

```typescript
// apps/api/src/routers/example.ts
export const exampleRouter = router({
  list: authenticatedProcedure
    .input(z.object({ limit: z.number().optional() }))
    .query(async ({ input, ctx }) => {
      return exampleService.list(ctx.userId, input.limit);
    }),

  create: authenticatedProcedure.input(createExampleSchema).mutation(async ({ input, ctx }) => {
    return exampleService.create(ctx.userId, input);
  }),
});
```

### Worker Handlers

```typescript
// apps/worker/src/worker/handlers/example.handler.ts
export function createExampleHandler(services: ExampleServices, logger: Logger): ExampleHandler {
  return {
    name: "example-handler",
    queueName: QUEUE_NAMES.EXAMPLE,

    async process(job: BullMQJob<ExampleJobData>): Promise<HandlerResult> {
      const [error, result] = await catchError(services.exampleService.process(job.data));

      if (error) {
        return { success: false, error: error.message, retryable: true };
      }

      return { success: true, data: result };
    },
  };
}
```

### Frontend Features

```
src/features/example/
├── components/
│   └── ExampleList.tsx
├── hooks/
│   └── useExample.ts
├── store.ts          # Zustand store
├── constants.ts
└── index.ts          # Public exports
```

---

## BullMQ Pro License

This template uses BullMQ Pro for advanced queue features. You'll need a license:

1. Get a license at [taskforce.sh](https://taskforce.sh)
2. Add the NPM token to `.npmrc`:
   ```
   @taskforcesh:registry=https://npm.taskforce.sh/
   //npm.taskforce.sh/:_authToken=YOUR_TOKEN
   ```

Or switch to the open-source BullMQ by updating the imports.

---

## Customization Checklist

- [ ] Update `package.json` names (replace `@trade-bot/` with your org)
- [ ] Update database schemas in `packages/db/src/schema/`
- [ ] Create your API routers in `apps/api/src/routers/`
- [ ] Create your worker handlers in `apps/worker/src/worker/handlers/`
- [ ] Update frontend features in `apps/web-v2/src/features/`
- [ ] Set up all environment variables
- [ ] Configure Privy authentication
- [ ] Set up your deployment pipeline

---

## Support

- Check the original codebase documentation
- Review the pattern files: `RULES.md`, `FEATURE_BASED_ARCHITECTURE.md`
- For Drizzle ORM: [orm.drizzle.team](https://orm.drizzle.team)
- For tRPC: [trpc.io](https://trpc.io)
- For BullMQ: [docs.bullmq.io](https://docs.bullmq.io)
