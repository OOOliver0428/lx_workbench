"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { IconInbox, IconSearchOff, IconX } from "@tabler/icons-react";
import { Close } from "./icons";

export function Modal({
  title,
  eyebrow,
  children,
  onClose,
  wide = false,
  layered = false,
}: {
  title: string;
  eyebrow?: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
  layered?: boolean;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const node = modal.current;
    if (!node) return;
    node.showModal();
    return () => node.close();
  }, [layered]);
  const classes = `modal-panel${wide ? " modal-panel-wide" : ""}`;
  const content = (
      <>
        <header className="modal-header">
          <div>
            {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
            <h2>{title}</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="关闭">
            <Close size={16} />
          </button>
        </header>
        {children}
      </>
  );

  // A second dialog opened over a native drawer must share the top layer.
  if (layered) return (
    <dialog ref={modal} className={classes} aria-label={title}
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      {content}
    </dialog>
  );
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className={classes} role="dialog" aria-modal="true" aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}>
        {content}
      </section>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const labels: Record<string, string> = {
    pending: "待确认",
    active: "进行中",
    paused: "已暂停",
    completed: "已完成",
    archived: "已归档",
    rejected: "已驳回",
    merged: "已合并",
    todo: "待开始",
    in_progress: "处理中",
    blocked: "阻塞",
    done: "已完成",
    cancelled: "已取消",
  };
  return (
    <span className={`status-badge status-${status}`}>
      <i aria-hidden="true" />
      {labels[status] ?? status}
    </span>
  );
}

export function EmptyState({
  title, description, filtered, action,
}: {
  title: string;
  description: string;
  filtered?: boolean;
  action?: { label: string; onClick: () => void };
}) {
  const Icon = filtered ? IconSearchOff : IconInbox;
  return (
    <div className="empty-state">
      <span className="empty-icon" aria-hidden="true"><Icon size={26} stroke={1.55} /></span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action && (
        <button className="secondary-button" type="button" onClick={action.onClick}>{action.label}</button>
      )}
    </div>
  );
}

export function ListLoading({ label, stacked = false }: { label: string; stacked?: boolean }) {
  return (
    <div className={`list-skeleton${stacked ? " stacked" : ""}`} role="status" aria-label={label}>
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} aria-hidden="true"><i /><i /><i /><i /></div>
      ))}
    </div>
  );
}

export function ActiveFilters({ filters, reset }: {
  filters: { label: string; clear: () => void }[];
  reset: () => void;
}) {
  const active = filters.filter((filter) => filter.label);
  if (!active.length) return null;
  return (
    <div className="applied-filters" role="group" aria-label="已应用筛选">
      {active.map(({ label, clear }, index) => (
        <button key={index} className="filter-chip" type="button" title={label}
          aria-label={`移除筛选 ${label}`} onClick={clear}>
          <span>{label}</span><IconX size={14} />
        </button>
      ))}
      {active.length > 1 && <button type="button" className="text-button" onClick={reset}>全部清除</button>}
    </div>
  );
}

export function DetailDrawer({ title, children, onClose, wide = false, busy = false }: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
  busy?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closing = useRef(false);
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  function dismiss() {
    const element = dialog.current;
    if (!element || closing.current || busy) return;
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
    exit.onfinish = () => { if (element.open) onClose(); };
  }

  return (
    <dialog ref={dialog} className={`workspace-drawer${wide ? " drawer-wide" : ""}`} aria-label={title}
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        dismiss();
      }}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget && event.clientX < event.currentTarget.getBoundingClientRect().left) dismiss();
      }}
    >
      <header>
        {title}
        <button type="button" disabled={busy} className="icon-button" onClick={dismiss} aria-label={`关闭${title}`}>
          <IconX size={19} stroke={1.6} />
        </button>
      </header>
      {children}
    </dialog>
  );
}

export function InlineNotice({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "info" | "success" | "warning" | "error";
}) {
  return <div role={tone === "error" ? "alert" : "status"} className={`inline-notice notice-${tone}`}>{children}</div>;
}
