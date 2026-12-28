---
name: weekly-review
description: Review every company in Macrum and decide what matters this week. Use when the user asks "what is going on across my companies", "plan my week" or "what is about to go wrong".
---

# Weekly review

Needs the `macrum` MCP server (Macrum, Settings, Claude access).

1. Call `weekly_brief`, and `list_projects` for anything that needs a closer look.
2. Answer in this order, leaving out empty parts:
   - The three things to do first, and why each one matters
   - What will slip if nothing changes
   - Client work waiting on the user
   - Agent work waiting for approval
   - What got finished
3. Name the company next to every item. Use the numbers Macrum returned and no others.
4. Offer to move due dates, give tasks to agents or post project updates. Make the changes only after the user agrees.
