import { redirect } from "next/navigation"

/** Old address. Your own companies now live under Portfolio. */
export default function BusinessesPage() {
  redirect("/portfolio")
}
