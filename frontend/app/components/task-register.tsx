"use client";

import {
  IconBan, IconCircleCheck, IconCircleDashed, IconCircleHalf2,
  IconCircleX, IconDots, IconFlag,
} from "@tabler/icons-react";
import type { Task, TaskStatus, UserCandidate } from "../types";
import { AvatarImage } from "./avatar";

const statuses = {
  todo: [IconCircleDashed, "待开始"],
  in_progress: [IconCircleHalf2, "处理中"],
  blocked: [IconBan, "阻塞"],
  done: [IconCircleCheck, "已完成"],
  cancelled: [IconCircleX, "已取消"],
} as const;

export function RegisterStatus({ status }: { status: TaskStatus }) {
  const [Icon, label] = statuses[status];
  return (
    <span className="register-status" data-status={status}>
      <Icon size={18} stroke={1.7} aria-hidden="true" />{label}
    </span>
  );
}

export function TaskRow({ task, owner, source, onOpen }: {
  task: Task;
  owner?: UserCandidate;
  source: string;
  onOpen: () => void;
}) {
  return (
    <button type="button" className="register-row" onClick={onOpen} aria-haspopup="dialog">
      <span className="register-name">
        <strong>{task.level > 0 && <small>子任务 </small>}{task.title}</strong>
        {task.status === "blocked" && task.blocker_reason && (
          <span className="register-reason">{task.blocker_reason}</span>
        )}
      </span>
      <span className="register-source">{source}</span>
      <span className="register-owner">
        <AvatarImage avatarKey={owner?.avatar_key ?? null} displayName={owner?.display_name ?? "未知用户"} decorative />
        <span title={owner?.display_name}>{owner?.display_name ?? "未知用户"}</span>
      </span>
      <span className="register-priority">
        <IconFlag size={17} stroke={1.5} aria-hidden="true" />{task.priority.toUpperCase()}
      </span>
      <span className="register-date">{task.due_date ?? "未设置"}</span>
      <RegisterStatus status={task.status} />
      <IconDots className="register-more" size={18} aria-hidden="true" />
    </button>
  );
}
