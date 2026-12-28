import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { Agent, Work } from "./agents.ts"
import {
  agentsForDepartment,
  departmentById,
  departmentHref,
  parseDepartment,
  roleMatches,
  workForDepartment,
} from "./departments.ts"

const agent = (id: string, role: string): Agent => ({
  id,
  name: role,
  role,
  businessId: "co",
  instructions: "",
  autonomy: "ask",
  status: "active",
  createdAt: "2026-01-01",
  updatedAt: "2026-01-01",
})

const work = (id: string, agentId: string): Work => ({
  id,
  agentId,
  businessId: "co",
  title: id,
  summary: "",
  output: "",
  status: "waiting",
  createdAt: "2026-01-01",
})

describe("departments", () => {
  it("parses known desks and rejects unknown ones", () => {
    assert.equal(parseDepartment("sales"), "sales")
    assert.equal(parseDepartment("unknown"), null)
    assert.equal(departmentHref("executive"), "/")
    assert.equal(departmentById("finance")?.name, "Finance")
  })

  it("puts matching roles on a desk and every agent on Executive", () => {
    const sales = departmentById("sales")!
    const executive = departmentById("executive")!
    const team = [agent("1", "Sales"), agent("2", "Product"), agent("3", "Lead")]
    assert.equal(roleMatches("sales", sales), true)
    assert.deepEqual(
      agentsForDepartment(team, sales).map((item) => item.id),
      ["1"],
    )
    assert.equal(agentsForDepartment(team, executive).length, 3)
  })

  it("filters waiting work to the desk's agents", () => {
    const marketing = departmentById("marketing")!
    const team = [agent("m", "Marketing"), agent("s", "Sales")]
    const items = [work("a", "m"), work("b", "s")]
    assert.deepEqual(
      workForDepartment(items, team, marketing).map((item) => item.id),
      ["a"],
    )
  })
})
