import { getAdminProjects, getClients } from "@/features/projects/queries";

/** Client and project pickers for income entries. */
export async function getEntryOptions() {
  const [clientsResult, projectsResult] = await Promise.all([getClients(), getAdminProjects()]);

  return {
    clients: clientsResult.data.map((client) => ({ id: client.id, name: client.name })).sort((a, b) => a.name.localeCompare(b.name)),
    projects: projectsResult.data
      .filter((project) => project.status !== "archived" || project.archiveReason === "completed")
      .map((project) => ({ id: project.id, name: project.name, clientId: project.clientId ?? null })),
    allProjects: projectsResult.data
  };
}
