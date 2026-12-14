import { pinyinMatchAny } from "./pinyin.ts";
import type { Task } from "./types.ts";

export function filterTasks(
  tasks: Task[],
  names: ReadonlyMap<string, string>,
  status: string,
  source: string,
  search: string,
) {
  return tasks.filter((task) => {
    if (status && task.status !== status) return false;
    if (source && source !== `project:${task.project_id}` && source !== `work:${task.department_work_id}`) return false;
    return pinyinMatchAny(
      [task.title, names.get(task.owner_id), ...task.collaborator_ids.map((id) => names.get(id))],
      search,
    );
  });
}

// The default endpoint excludes terminal tasks and limits each query to 500 rows.
export function taskQuery(status: string, source: string, activeCount: number) {
  const capped = activeCount >= 500;
  if (!capped && status !== "done" && status !== "cancelled") return "";
  if (!source && !status) return "";
  const params = new URLSearchParams({ time_scope: "all" });
  if (status) params.set("status", status);
  if (source.startsWith("project:")) params.set("project_id", source.slice(8));
  if (source.startsWith("work:")) params.set("department_work_id", source.slice(5));
  return params.toString();
}
