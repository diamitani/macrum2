# Macrum

Projects, tasks and AI agents for people who own companies and also work for clients.

- **Departments**: Executive, Sales, Marketing, Product, Finance, and Operations. Each desk holds that department's metrics, records, and agents.
- **Two sides**: Portfolio (companies you own) and Clients (companies you work for), with one list of what needs you.
- **Workspace**: companies and projects in the sidebar, tasks with sub-tasks, list, board and calendar views.
- **Agent team**: give each company agents, dispatch tasks from a desk, chat in context, and approve, revise, or dismiss what comes back.
- **Claude access**: an MCP server at `/api/mcp`. Create a key in Settings and paste the command it gives you.
- **Status pages**: publish a private link that shows a client where their projects stand.

## Claude skills

After connecting Claude Code from Settings, add the skills:

```
/plugin marketplace add diamitani/macrum2
/plugin install macrum@macrum
```

## Agent backend

Agents chat through OpenRouter and can use Composio toolkits. Set these on the server, never in git:

```
OPENROUTER_API_KEY=
COMPOSIO_API_KEY=
OPENROUTER_DEFAULT_MODEL=openrouter/free
COMPOSIO_ENTITY_ID=
```

Until those are set, open Agent team → Backend setup and paste browser-only keys. They stay in this browser and are sent only as request headers.

## Run it locally

```
npx -y pnpm@9 install
npx -y pnpm@9 dev
```

Local runs use the live database unless you set your own Supabase values. See `.env.example`.
Notes for people and agents changing the code are in `AGENTS.md`.
