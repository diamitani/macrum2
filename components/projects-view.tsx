"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Columns3, List, PlusCircle, Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { ProjectBoard } from "@/components/project-board"
import { ProjectList } from "@/components/project-list"
import { needsAttention } from "@/lib/health"
import { useProjects, type Project } from "@/context/project-context"
import { useBusinesses } from "@/context/business-context"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { CompanySelect } from "@/components/company-select"
import { SIDES, sideOf, type Side } from "@/lib/sides"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

type ViewMode = "list" | "board"
const VIEW_KEY = "macrum_projects_view"

/** All projects, or only those on one side. */
export function ProjectsView({ side }: { side?: Side }) {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedBusiness, setSelectedBusiness] = useState<string>("all")
  const [selectedStatus, setSelectedStatus] = useState<string>("all")
  const [selectedPriority, setSelectedPriority] = useState<string>("all")

  const [viewMode, setViewMode] = useState<ViewMode>("list")

  // Remember list or board between visits.
  useEffect(() => {
    if (localStorage.getItem(VIEW_KEY) === "board") setViewMode("board")
  }, [])
  const changeView = (mode: ViewMode) => {
    setViewMode(mode)
    localStorage.setItem(VIEW_KEY, mode)
  }

  const { projects: allProjects, isLoading } = useProjects()
  const { businesses } = useBusinesses()

  const projects = side
    ? allProjects.filter((project) => {
        const company = businesses.find((b) => b.id === project.businessId)
        return company !== undefined && sideOf(company) === side
      })
    : allProjects

  // Filter projects based on search and filters
  const filteredProjects = projects.filter((project) => {
    const business = businesses.find((b) => b.id === project.businessId)
    const businessName = business?.name || ""

    const matchesSearch =
      project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      project.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      businessName.toLowerCase().includes(searchQuery.toLowerCase())

    const matchesBusiness = selectedBusiness === "all" || project.businessId === selectedBusiness
    const matchesStatus = selectedStatus === "all" || project.status === selectedStatus
    const matchesPriority = selectedPriority === "all" || project.priority === selectedPriority

    return matchesSearch && matchesBusiness && matchesStatus && matchesPriority
  })

  if (isLoading) {
    return <div>Loading...</div>
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{side ? `${SIDES[side].label} projects` : "All projects"}</h1>
          <p className="text-muted-foreground">
            {projects.length} total{side ? "" : ", across portfolio and clients"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-md border p-1" role="group" aria-label="View">
            <Button
              variant={viewMode === "list" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => changeView("list")}
              aria-pressed={viewMode === "list"}
            >
              <List className="mr-1 h-4 w-4" />
              List
            </Button>
            <Button
              variant={viewMode === "board" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => changeView("board")}
              aria-pressed={viewMode === "board"}
            >
              <Columns3 className="mr-1 h-4 w-4" />
              Board
            </Button>
          </div>
          <Link href="/projects/new">
            <Button>
              <PlusCircle className="mr-2 h-4 w-4" />
              New Project
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search projects..."
            className="w-full pl-8"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CompanySelect
            className="w-[180px]"
            side={side}
            allLabel="All companies"
            value={selectedBusiness}
            onValueChange={setSelectedBusiness}
          />

          <Select value={selectedStatus} onValueChange={setSelectedStatus}>
            <SelectTrigger className="w-[130px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="planning">Planning</SelectItem>
              <SelectItem value="in-progress">In Progress</SelectItem>
              <SelectItem value="in-review">In Review</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>

          <Select value={selectedPriority} onValueChange={setSelectedPriority}>
            <SelectTrigger className="w-[130px]">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Priorities</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Tabs defaultValue="all" className="w-full">
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="all">All ({filteredProjects.length})</TabsTrigger>
          <TabsTrigger value="attention">
            Needs attention ({filteredProjects.filter(needsAttention).length})
          </TabsTrigger>
          <TabsTrigger value="active">
            Active ({filteredProjects.filter((p) => p.status !== "completed").length})
          </TabsTrigger>
          <TabsTrigger value="completed">
            Completed ({filteredProjects.filter((p) => p.status === "completed").length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-6">
          <ProjectListWithFilter view={viewMode} projects={filteredProjects} />
        </TabsContent>

        <TabsContent value="attention" className="mt-6">
          <ProjectListWithFilter view={viewMode} projects={filteredProjects.filter(needsAttention)} />
        </TabsContent>

        <TabsContent value="active" className="mt-6">
          <ProjectListWithFilter view={viewMode} projects={filteredProjects.filter((p) => p.status !== "completed")} />
        </TabsContent>

        <TabsContent value="completed" className="mt-6">
          <ProjectListWithFilter view={viewMode} projects={filteredProjects.filter((p) => p.status === "completed")} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function ProjectListWithFilter({ projects, view }: { projects: Project[]; view: ViewMode }) {
  if (projects.length === 0) {
    return (
      <div className="flex items-center justify-center p-8 border rounded-lg">
        <div className="text-center">
          <h3 className="mt-4 text-lg font-medium">No projects found</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Create a new project or adjust your filters to see more results
          </p>
          <Link href="/projects/new">
            <Button className="mt-4">
              <PlusCircle className="mr-2 h-4 w-4" />
              Create Project
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  return view === "board" ? <ProjectBoard projects={projects} /> : <ProjectList projects={projects} />
}
