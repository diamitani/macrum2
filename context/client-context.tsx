"use client"

import React, { createContext, useContext, useMemo, useState, ReactNode } from "react"
import { useCloudList } from "@/context/cloud-context"
import { Client } from "@/types"

interface ClientContextType {
  clients: Client[]
  isLoading: boolean
  error: string | null
  addClient: (client: Omit<Client, 'id' | 'createdAt' | 'updatedAt'>) => Client
  updateClient: (id: string, updates: Partial<Client>) => void
  deleteClient: (id: string) => void
  getClientById: (id: string) => Client | undefined
}

const ClientContext = createContext<ClientContextType | undefined>(undefined)

export function ClientProvider({ children }: { children: ReactNode }) {
  const [saved, setClients, isLoading] = useCloudList<Client>("person")
  const [error, setError] = useState<string | null>(null)
  // Dates are stored as text.
  const clients = useMemo(
    () => saved.map((client) => ({ ...client, createdAt: new Date(client.createdAt), updatedAt: new Date(client.updatedAt) })),
    [saved],
  )

  const addClient = (clientData: Omit<Client, 'id' | 'createdAt' | 'updatedAt'>) => {
    try {
      const newClient: Client = {
        ...clientData,
        id: crypto.randomUUID(),
        createdAt: new Date(),
        updatedAt: new Date(),
      }
      setClients(prev => [...prev, newClient])
      setError(null)
      return newClient
    } catch (err) {
      setError("Failed to add client")
      console.error("Error adding client:", err)
      throw err
    }
  }

  const updateClient = (id: string, updates: Partial<Client>) => {
    try {
      setClients(prev =>
        prev.map(client =>
          client.id === id
            ? { ...client, ...updates, updatedAt: new Date() }
            : client
        )
      )
      setError(null)
    } catch (err) {
      setError("Failed to update client")
      console.error("Error updating client:", err)
    }
  }

  const deleteClient = (id: string) => {
    try {
      setClients(prev => prev.filter(client => client.id !== id))
      setError(null)
    } catch (err) {
      setError("Failed to delete client")
      console.error("Error deleting client:", err)
    }
  }

  const getClientById = (id: string) => {
    return clients.find(client => client.id === id)
  }

  const value: ClientContextType = {
    clients,
    isLoading,
    error,
    addClient,
    updateClient,
    deleteClient,
    getClientById,
  }

  return (
    <ClientContext.Provider value={value}>
      {children}
    </ClientContext.Provider>
  )
}

export function useClientContext() {
  const context = useContext(ClientContext)
  if (context === undefined) {
    throw new Error("useClientContext must be used within a ClientProvider")
  }
  return context
}