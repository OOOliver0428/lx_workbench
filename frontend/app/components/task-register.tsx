"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import {
  IconBan, IconCircleCheck, IconCircleDashed, IconCircleHalf2,
  IconCircleX, IconDots, IconFlag, IconX,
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

export function TaskDrawer({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closing = useRef(false);

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  function dismiss() {
    const element = dialog.current;
    if (!element || closing.current) return;
    if (!element.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onClose();
      return;
    }
    closing.current = true;
    element.classList.add("leaving");
    const exit = element.animate(
      [{ transform: "translateX(0)" }, { transform: "translateX(100%)" }],
      { duration: 150, easing: "ease-in", fill: "forwards" },
    );
    exit.onfinish = () => {
      if (element.open) onClose();
    };
  }

  return (
    <dialog ref={dialog} className="task-drawer" aria-label="任务详情"
      onCancel={(event) => { event.preventDefault(); dismiss(); }}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget && event.clientX < event.currentTarget.getBoundingClientRect().left) dismiss();
      }}
    >
      <header>
        任务详情
        <button type="button" className="icon-button" onClick={dismiss} aria-label="关闭任务详情">
          <IconX size={19} stroke={1.6} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
