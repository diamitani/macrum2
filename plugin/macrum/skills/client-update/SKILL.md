---
name: client-update
description: Write a plain status update for one client from their Macrum projects. Use when the user asks for a client update, a status email or a summary to send a client.
---

# Client update

Needs the `macrum` MCP server (Macrum, Settings, Claude access).

1. Call `list_projects` and `list_tasks` for the client.
2. Write under 150 words: what got done, what happens next and when, what you need from them.
3. Leave out internal notes, other clients, and anything about tools or agents. If a project is late, say so and give the new date only if the user has one.
4. Show the draft. Ask before calling `post_project_update` to save it on the project.
5. To send it as a page, the user opens the company in Macrum, Status page, and publishes. You cannot publish it for them.
