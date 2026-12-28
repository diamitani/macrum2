---
name: plan-project
description: Turn an idea or client request into a Macrum project with tasks, some for the user and some for agents. Use when the user says "add a project to Macrum", "break this into tasks" or "set up this client work".
---

# Plan a project

Needs the `macrum` MCP server (Macrum, Settings, Claude access).

1. Call `list_companies` and find the company. If it does not exist, ask whether the user owns it or works for it, then call `add_company`.
2. Call `list_projects` for that company so you do not add a second copy.
3. Write the plan first and show it: one sentence on what done looks like, then 4 to 10 tasks. Each task starts with a verb and fits in one sitting.
4. Call `list_agents` for the company. Suggest an agent for writing, research and planning tasks. Calls, decisions, payments and anything that needs a login stay with the user.
5. When the user agrees, call `add_project`, then `add_task` for each one. Put everything needed to do the task in its description, because the agent sees nothing else.
   For a task with several parts, add it first, then add each part with `parent` set to that task.
6. Set due dates only when the user gave one or you can work back from a real deadline.
