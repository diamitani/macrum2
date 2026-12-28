"use client"

import { createContext, useContext, type ReactNode } from "react"
import { toast } from "@/components/ui/use-toast"
import { useCloud, useCloudList } from "@/context/cloud-context"
import type { ProjectUpdate } from "@/lib/health"

// Generate a simple ID function to avoid external dependencies
function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2)
}

export interface Project {
  id: string
  name: string
  description: string
  businessId: string
  clientId?: string
  /** Link to the code repository, if there is one. */
  repoUrl?: string
  /** Status updates, newest first. */
  updates?: ProjectUpdate[]
  status: "planning" | "in-progress" | "in-review" | "completed"
  priority: "low" | "medium" | "high"
  progress: number
  startDate: string
  dueDate: string
  createdAt: string
  updatedAt: string
  taskCount: number
  completedTasks: number
}

interface ProjectContextType {
  projects: Project[]
  isLoading: boolean
  getProject: (id: string) => Project | undefined
  getProjectsByBusiness: (businessId: string) => Project[]
  addProject: (project: Omit<Project, "id" | "createdAt" | "updatedAt" | "taskCount" | "completedTasks">) => Project
  updateProject: (id: string, project: Partial<Project>) => Project | undefined
  deleteProject: (id: string) => boolean
  incrementTaskCount: (projectId: string, completed?: boolean) => void
  decrementTaskCount: (projectId: string, completed?: boolean) => void
}

const ProjectContext = createContext<ProjectContextType | undefined>(undefined)

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects, isLoading] = useCloudList<Project>("project")
  const { setItems } = useCloud()

  const getProject = (id: string) => {
    return projects.find((project) => project.id === id)
  }

  const getProjectsByBusiness = (businessId: string) => {
    return projects.filter((project) => project.businessId === businessId)
  }

  const addProject = (
    projectData: Omit<Project, "id" | "createdAt" | "updatedAt" | "taskCount" | "completedTasks">,
  ) => {
    try {
      const now = new Date().toISOString()
      const newProject: Project = {
        id: generateId(),
        ...projectData,
        createdAt: now,
        updatedAt: now,
        taskCount: 0,
        completedTasks: 0,
        progress: 0,
      }

      setProjects((prev) => {
        const updated = [...prev, newProject]
        return updated
      })

      toast({
        title: "Success",
        description: `Project "${newProject.name}" has been created successfully.`,
      })

      return newProject
    } catch (error) {
      console.error("Failed to add project:", error)
      toast({
        title: "Error",
        description: "Failed to create project. Please try again.",
        variant: "destructive",
      })
      throw error
    }
  }

  const updateProject = (id: string, projectData: Partial<Project>) => {
    try {
      let updatedProject: Project | undefined

      setProjects((prev) => {
        const updated = prev.map((project) => {
          if (project.id === id) {
            updatedProject = {
              ...project,
              ...projectData,
              updatedAt: new Date().toISOString(),
            }
            return updatedProject
          }
          return project
        })
        return updated
      })

      if (updatedProject) {
        toast({
          title: "Success",
          description: `Project "${updatedProject.name}" has been updated.`,
        })
      }

      return updatedProject
    } catch (error) {
      console.error("Failed to update project:", error)
      toast({
        title: "Error",
        description: "Failed to update project. Please try again.",
        variant: "destructive",
      })
      return undefined
    }
  }

  const deleteProject = (id: string) => {
    try {
      const project = getProject(id)
      if (!project) return false

      setProjects((prev) => {
        const updated = prev.filter((p) => p.id !== id)
        return updated
      })
      // The confirmation says these go too.
      const inProject = (item: object) => (item as { projectId?: string }).projectId === id
      setItems("task", (prev) => prev.filter((item) => !inProject(item)))
      setItems("expense", (prev) => prev.filter((item) => !inProject(item)))

      toast({
        title: "Success",
        description: `Project "${project.name}" has been deleted.`,
      })

      return true
    } catch (error) {
      console.error("Failed to delete project:", error)
      toast({
        title: "Error",
        description: "Failed to delete project. Please try again.",
        variant: "destructive",
      })
      return false
    }
  }

  const incrementTaskCount = (projectId: string, completed = false) => {
    setProjects((prev) => {
      const updated = prev.map((project) => {
        if (project.id === projectId) {
          const newTaskCount = project.taskCount + 1
          const newCompletedTasks = completed ? project.completedTasks + 1 : project.completedTasks
          const newProgress = newTaskCount > 0 ? Math.round((newCompletedTasks / newTaskCount) * 100) : 0

          return {
            ...project,
            taskCount: newTaskCount,
            completedTasks: newCompletedTasks,
            progress: newProgress,
            updatedAt: new Date().toISOString(),
          }
        }
        return project
      })
      return updated
    })
  }

  const decrementTaskCount = (projectId: string, completed = false) => {
    setProjects((prev) => {
      const updated = prev.map((project) => {
        if (project.id === projectId) {
          const newTaskCount = Math.max(0, project.taskCount - 1)
          const newCompletedTasks = completed ? Math.max(0, project.completedTasks - 1) : project.completedTasks
          const newProgress = newTaskCount > 0 ? Math.round((newCompletedTasks / newTaskCount) * 100) : 0

          return {
            ...project,
            taskCount: newTaskCount,
            completedTasks: newCompletedTasks,
            progress: newProgress,
            updatedAt: new Date().toISOString(),
          }
        }
        return project
      })
      return updated
    })
  }

  return (
    <ProjectContext.Provider
      value={{
        projects,
        isLoading,
        getProject,
        getProjectsByBusiness,
        addProject,
        updateProject,
        deleteProject,
        incrementTaskCount,
        decrementTaskCount,
      }}
    >
      {children}
    </ProjectContext.Provider>
  )
}

export function useProjects() {
  const context = useContext(ProjectContext)
  if (context === undefined) {
    throw new Error("useProjects must be used within a ProjectProvider")
  }
  return context
}