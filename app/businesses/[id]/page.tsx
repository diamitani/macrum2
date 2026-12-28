"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useParams, useRouter, notFound, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { TaskWorkspace } from "@/components/tasks/task-workspace"
import { ProjectList } from "@/components/project-list"
import { CompanyTeam } from "@/components/agents/company-team"
import { StatusPagePublisher } from "@/components/status-page-publisher"
import { ExpenseList } from "@/components/expense-list"
import { EntityCms } from "@/components/entity-cms"
import { EntityFiles } from "@/components/entity-files"
import { useEntityWorkspace } from "@/context/entity-workspace-context"
import { useProjects } from "@/context/project-context"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { ArrowLeft, PlusCircle, Users, Trash, Pencil, Loader2 } from "lucide-react"
import { useClientContext } from "@/context/client-context"
import { SIDES, sideOf } from "@/lib/sides"
import { useBusinesses } from "@/context/business-context"
import { TwentySyncButton } from "@/components/twenty-sync-button"
import { TwentyBadge } from "@/components/twenty-badge"
import { toast } from "@/components/ui/use-toast"
import { formatDistanceToNow } from "date-fns"

export default function BusinessPage() {
  const params = useParams()
  const router = useRouter()
  const searchParams = useSearchParams()
  const id = params.id as string
  const { getBusiness, updateBusiness, deleteBusiness, isLoading } = useBusinesses()
  const { getProjectsByBusiness, projects: allProjects, updateProject } = useProjects()
  const { clients, updateClient } = useClientContext()
  const { purgeScope } = useEntityWorkspace()
  const [isDeleting, setIsDeleting] = useState(false)
  const [activeTab, setActiveTab] = useState("projects")

  // Get business data
  const business = getBusiness(id)

  // Handle tab from URL parameters
  const tab = searchParams.get("tab")
  useEffect(() => {
    if (tab && ["projects", "tasks", "team", "status", "expenses", "contacts", "files", "pages", "settings"].includes(tab)) {
      setActiveTab(tab)
    }
  }, [tab])

  // Show loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-sm text-muted-foreground">Loading business...</p>
        </div>
      </div>
    )
  }

  // Show not found state
  if (!business) {
    return notFound()
  }

  const side = SIDES[sideOf(business)]
  const projects = getProjectsByBusiness(id)
  const people = clients.filter((person) => person.businessId === id)

  const handleDeleteBusiness = async () => {
    setIsDeleting(true)
    try {
      for (const project of allProjects.filter((item) => item.businessId === id)) {
        updateProject(project.id, { businessId: "" })
      }
      for (const person of clients.filter((item) => item.businessId === id)) {
        updateClient(person.id, { businessId: undefined })
      }
      await purgeScope({ entityType: "company", entityId: id })
      const success = deleteBusiness(id)

      if (success) {
        toast({
          title: "Deleted",
          description: "The company has been deleted successfully",
        })
        router.push(side.listHref)
      } else {
        throw new Error("Failed to delete business")
      }
    } catch (error) {
      console.error("Error deleting business:", error)
      toast({
        title: "Error",
        description: "Failed to delete business. Please try again.",
        variant: "destructive",
      })
      setIsDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Link href={side.listHref}>
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              {side.label}
            </Button>
          </Link>
          <h1 className="text-3xl font-bold tracking-tight">{business.name}</h1>
          <span className="inline-flex items-center rounded-md bg-muted px-2 py-1 text-xs font-medium">
            {side.statuses[business.status]}
          </span>
          {business.industry && (
            <span className="inline-flex items-center rounded-md bg-muted px-2 py-1 text-xs font-medium">
              {business.industry}
            </span>
          )}
          <TwentyBadge twentyId={business.twentyId} />
        </div>
        <div className="flex items-center gap-2">
          <TwentySyncButton
            type="company"
            record={business}
            onSynced={(twentyId) => updateBusiness(id, { twentyId })}
          />
          <Link href={`/businesses/${id}/edit`}>
            <Button variant="outline" size="sm">
              <Pencil className="mr-2 h-4 w-4" />
              Edit
            </Button>
          </Link>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm">
                <Trash className="mr-2 h-4 w-4" />
                Delete
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  This action cannot be undone. This will permanently delete this company. Its projects stay in All projects without a company.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={(e) => {
                    e.preventDefault()
                    handleDeleteBusiness()
                  }}
                  disabled={isDeleting}
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    "Delete"
                  )}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <p className="text-muted-foreground">{business.description}</p>

          {(business.website || business.email || business.phone || business.address) && (
            <div className="mt-4 space-y-2">
              {business.website && (
                <p className="text-sm">
                  <span className="font-medium">Website:</span>{" "}
                  <a
                    href={business.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    {business.website}
                  </a>
                </p>
              )}
              {business.email && (
                <p className="text-sm">
                  <span className="font-medium">Email:</span>{" "}
                  <a href={`mailto:${business.email}`} className="text-primary hover:underline">
                    {business.email}
                  </a>
                </p>
              )}
              {business.phone && (
                <p className="text-sm">
                  <span className="font-medium">Phone:</span>{" "}
                  <a href={`tel:${business.phone}`} className="text-primary hover:underline">
                    {business.phone}
                  </a>
                </p>
              )}
              {business.address && (
                <p className="text-sm">
                  <span className="font-medium">Address:</span> {business.address}
                </p>
              )}
            </div>
          )}

          <p className="text-xs text-muted-foreground mt-4">
            Created {formatDistanceToNow(new Date(business.createdAt), { addSuffix: true })}
            {business.updatedAt !== business.createdAt &&
              ` • Updated ${formatDistanceToNow(new Date(business.updatedAt), { addSuffix: true })}`}
          </p>
        </div>

        <div className="flex flex-wrap gap-4">
          <Card className="w-full md:w-[calc(50%-0.5rem)]">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Projects</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{projects.length}</div>
            </CardContent>
          </Card>
          <Card className="w-full md:w-[calc(50%-0.5rem)]">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Open Projects</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{projects.filter((p) => p.status !== "completed").length}</div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="h-auto w-full flex-wrap justify-start">
          <TabsTrigger value="projects">Projects</TabsTrigger>
          <TabsTrigger value="tasks">Tasks</TabsTrigger>
          <TabsTrigger value="team">Agent team</TabsTrigger>
          <TabsTrigger value="status">Status page</TabsTrigger>
          <TabsTrigger value="expenses">Expenses</TabsTrigger>
          <TabsTrigger value="contacts">People</TabsTrigger>
          <TabsTrigger value="files">Files</TabsTrigger>
          <TabsTrigger value="pages">Pages</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>
        <TabsContent value="projects" className="mt-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold">Projects</h2>
            <Link href={`/projects/new?businessId=${business.id}`}>
              <Button>
                <PlusCircle className="mr-2 h-4 w-4" />
                New Project
              </Button>
            </Link>
          </div>
          <ProjectList businessId={business.id} />
        </TabsContent>
        <TabsContent value="tasks" className="mt-6">
          <TaskWorkspace companyId={business.id} />
        </TabsContent>
        <TabsContent value="team" className="mt-6">
          <CompanyTeam company={business} />
        </TabsContent>
        <TabsContent value="status" className="mt-6">
          <StatusPagePublisher company={business} />
        </TabsContent>
        <TabsContent value="expenses" className="mt-6">
          <ExpenseList businessId={business.id} />
        </TabsContent>
        <TabsContent value="contacts" className="mt-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-semibold">People</h2>
            <Button asChild>
              <Link href={`/contacts/new?businessId=${business.id}`}>
                <PlusCircle className="mr-2 h-4 w-4" />
                Add person
              </Link>
            </Button>
          </div>
          {people.length > 0 ? (
            <ul className="divide-y rounded-lg border">
              {people.map((person) => (
                <li key={person.id} className="px-4 py-3">
                  <Link href={`/contacts/${person.id}`} className="text-sm font-medium hover:underline">
                    {person.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {[person.email, person.phone].filter(Boolean).join(" · ")}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
              <Users className="mx-auto mb-3 h-8 w-8" />
              No one linked to {business.name} yet.
            </p>
          )}
        </TabsContent>
        <TabsContent value="files" className="mt-6">
          <EntityFiles entityType="company" entityId={business.id} />
        </TabsContent>
        <TabsContent value="pages" className="mt-6">
          <EntityCms entityType="company" entityId={business.id} />
        </TabsContent>
        <TabsContent value="settings" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Settings</CardTitle>
              <CardDescription>Manage details and preferences</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <Link href={`/businesses/${id}/edit`}>
                  <Button>
                    <Pencil className="mr-2 h-4 w-4" />
                    Edit details
                  </Button>
                </Link>

                <div className="pt-4 border-t">
                  <h3 className="text-lg font-medium mb-2">Danger Zone</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Permanently delete this company. Projects are kept.
                  </p>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="destructive">
                        <Trash className="mr-2 h-4 w-4" />
                        Delete company
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This action cannot be undone. This will permanently delete this company. Its projects stay in All projects without a company.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          onClick={(e) => {
                            e.preventDefault()
                            handleDeleteBusiness()
                          }}
                          disabled={isDeleting}
                        >
                          {isDeleting ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              Deleting...
                            </>
                          ) : (
                            "Delete"
                          )}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
