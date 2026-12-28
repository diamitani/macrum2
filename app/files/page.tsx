import { redirect } from "next/navigation"

/** Old bookmarks pointed here. Files now live on each company, project, and task. */
export default function FilesRedirectPage() {
  redirect("/")
}
