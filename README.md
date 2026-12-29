# Macrum

Projects, tasks and AI agents for people who own companies and also work for clients.

- **Two sides**: Portfolio (companies you own) and Clients (companies you work for), with one list of what needs you.
- **CRM**: people, deals, contact history and follow-ups per company or all at once. Import from HubSpot or CSV.
- **Only what you use**: switch parts off in Settings. Nothing is deleted.
- **Planner**: goals with dates, sorted NPAO, fitted into your free calendar time.
- **Workspace**: companies and projects in the sidebar, tasks with sub-tasks, list, board and calendar views.
- **Agent team**: give each company agents, hand them tasks, approve what comes back.
- **Claude access**: an MCP server at `/api/mcp`. Create a key in Settings and paste the command it gives you.
- **Status pages**: publish a private link that shows a client where their projects stand.

## Claude skills

After connecting Claude Code from Settings, add the skills:

```
/plugin marketplace add diamitani/macrum2
/plugin install macrum@macrum
```

## Run it locally

```
npx -y pnpm@9 install
npx -y pnpm@9 dev
```

Local runs use the live database unless you set your own Supabase values. See `.env.example`.
Notes for people and agents changing the code are in `AGENTS.md`.
