"use client"

import { createContext, useContext, type ReactNode } from "react"
import { toast } from "@/components/ui/use-toast"
import { useCloudList } from "@/context/cloud-context"
import { supabase } from "@/lib/supabase"
import type { Side } from "@/lib/sides"

// Generate a simple ID function
function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2)
}

export interface Business {
  id: string
  name: string
  /** Which section this company lives in. Missing means portfolio. */
  side?: Side
  /** Free-text heading used to group companies inside a section. */
  group?: string
  description: string
  industry: string
  website?: string
  email?: string
  phone?: string
  address?: string
  status: "active" | "inactive" | "planning"
  createdAt: string
  updatedAt: string
  projectCount: number
  activeProjects: number
  /** Twenty CRM record id after syncing (set via the Twenty sync button). */
  twentyId?: string
  hubspotId?: string
  domain?: string
  size?: string
  mrr?: number
  arr?: number
  activities?: { id: string; type: "call" | "email" | "meeting" | "note" | "task"; text: string; createdAt: string; dueAt?: string }[]
}

interface BusinessContextType {
  businesses: Business[]
  isLoading: boolean
  getBusiness: (id: string) => Business | undefined
  addBusiness: (
    business: Omit<Business, "id" | "createdAt" | "updatedAt" | "projectCount" | "activeProjects">,
  ) => Business
  updateBusiness: (id: string, business: Partial<Business>) => Business | undefined
  deleteBusiness: (id: string) => boolean
  incrementProjectCount: (businessId: string, active?: boolean) => void
  decrementProjectCount: (businessId: string, active?: boolean) => void
}

const BusinessContext = createContext<BusinessContextType | undefined>(undefined)

export function BusinessProvider({ children }: { children: ReactNode }) {
  const [businesses, setBusinesses, isLoading] = useCloudList<Business>("business")

  const getBusiness = (id: string) => {
    return businesses.find((business) => business.id === id)
  }

  const addBusiness = (
    businessData: Omit<Business, "id" | "createdAt" | "updatedAt" | "projectCount" | "activeProjects">,
  ) => {
    try {
      const now = new Date().toISOString()
      const newBusiness: Business = {
        id: generateId(),
        ...businessData,
        createdAt: now,
        updatedAt: now,
        projectCount: 0,
        activeProjects: 0,
      }

      setBusinesses((prev) => {
        const updated = [...prev, newBusiness]
        return updated
      })

      toast({
        title: "Success",
        description: `Business "${newBusiness.name}" has been created successfully.`,
      })

      return newBusiness
    } catch (error) {
      console.error("Failed to add business:", error)
      toast({
        title: "Error",
        description: "Failed to create business. Please try again.",
        variant: "destructive",
      })
      throw error
    }
  }

  const updateBusiness = (id: string, businessData: Partial<Business>) => {
    try {
      let updatedBusiness: Business | undefined

      setBusinesses((prev) => {
        const updated = prev.map((business) => {
          if (business.id === id) {
            updatedBusiness = {
              ...business,
              ...businessData,
              updatedAt: new Date().toISOString(),
            }
            return updatedBusiness
          }
          return business
        })
        return updated
      })

      if (updatedBusiness) {
        toast({
          title: "Success",
          description: `Business "${updatedBusiness.name}" has been updated.`,
        })
      }

      return updatedBusiness
    } catch (error) {
      console.error("Failed to update business:", error)
      toast({
        title: "Error",
        description: "Failed to update business. Please try again.",
        variant: "destructive",
      })
      return undefined
    }
  }

  const deleteBusiness = (id: string) => {
    try {
      const business = getBusiness(id)
      if (!business) return false

      setBusinesses((prev) => {
        const updated = prev.filter((b) => b.id !== id)
        return updated
      })
      // Its status page goes with it, so an old link cannot stay live.
      supabase()
        .from("macrum_shares")
        .delete()
        .eq("business_id", id)
        .then(({ error }) => {
          if (error) {
            console.error("Could not remove the status page:", error)
            toast({
              title: "Status page may still be live",
              description: "The company was deleted, but its shared link could not be turned off.",
              variant: "destructive",
            })
          }
        })

      toast({
        title: "Success",
        description: `Business "${business.name}" has been deleted.`,
      })

      return true
    } catch (error) {
      console.error("Failed to delete business:", error)
      toast({
        title: "Error",
        description: "Failed to delete business. Please try again.",
        variant: "destructive",
      })
      return false
    }
  }

  const incrementProjectCount = (businessId: string, active = true) => {
    setBusinesses((prev) => {
      const updated = prev.map((business) => {
        if (business.id === businessId) {
          return {
            ...business,
            projectCount: business.projectCount + 1,
            activeProjects: active ? business.activeProjects + 1 : business.activeProjects,
            updatedAt: new Date().toISOString(),
          }
        }
        return business
      })
      return updated
    })
  }

  const decrementProjectCount = (businessId: string, active = true) => {
    setBusinesses((prev) => {
      const updated = prev.map((business) => {
        if (business.id === businessId) {
          return {
            ...business,
            projectCount: Math.max(0, business.projectCount - 1),
            activeProjects: active ? Math.max(0, business.activeProjects - 1) : business.activeProjects,
            updatedAt: new Date().toISOString(),
          }
        }
        return business
      })
      return updated
    })
  }

  return (
    <BusinessContext.Provider
      value={{
        businesses,
        isLoading,
        getBusiness,
        addBusiness,
        updateBusiness,
        deleteBusiness,
        incrementProjectCount,
        decrementProjectCount,
      }}
    >
      {children}
    </BusinessContext.Provider>
  )
}

export function useBusinesses() {
  const context = useContext(BusinessContext)
  if (context === undefined) {
    throw new Error("useBusinesses must be used within a BusinessProvider")
  }
  return context
}
