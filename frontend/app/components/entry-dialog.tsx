"use client";

import {
  createContext, useContext, useId, useLayoutEffect, useRef, useState,
  type FormEvent, type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  IconAlertCircle, IconBuildingCommunity, IconCheck, IconChevronDown,
  IconClipboardCheck, IconFolder, IconLoader2, IconNotebook, IconX,
} from "@tabler/icons-react";

const icons = {
  project: IconFolder,
  task: IconClipboardCheck,
  record: IconNotebook,
  department: IconBuildingCommunity,
};
const Changed = createContext(() => {});
export const useEntryChange = () => useContext(Changed);

function validationIssue(form: HTMLFormElement) {
  for (const field of form.elements) {
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement ||
      field instanceof HTMLSelectElement) || !field.willValidate) continue;
    if (field.validity.valid && (!field.required || field.value.trim())) continue;
    const box = field.closest(".field");
    const label = box?.querySelector("span")?.textContent?.replace("*", "").trim() || "此项";
    let message = field.validationMessage;
    if (field.validity.badInput) message = "请补全日期";
    else if (!field.value.trim()) {
      message = (field instanceof HTMLSelectElement ? "请选择" : "请填写") + label;
    } else if (field.type === "url") message = "请输入完整链接，包含 https:// 或 http://";
    else if (field.name === "planned_end_date") message = "结束日期不能早于开始日期";
    return { field, box, message };
  }
  return null;
}

export function EntryDialog({
  title, kind, children, onSubmit, onClose, pending, error, action, disabled, compact,
}: {
  title: string;
  kind: keyof typeof icons;
  children: ReactNode;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
  pending: boolean;
  error: string;
  action: string;
  disabled?: boolean;
  compact?: boolean;
}) {
  const Icon = icons[kind];
  const dialog = useRef<HTMLDialogElement>(null);
  const resume = useRef<HTMLButtonElement>(null);
  const lastField = useRef<HTMLElement | null>(null);
  const [dirty, setDirty] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [issue, setIssue] = useState<ReturnType<typeof validationIssue>>(null);
  const id = useId();
  const errorId = useId();

  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    node.querySelector<HTMLElement>(":is(input,textarea,select):not(:disabled,[type=hidden])")?.focus();
    return () => node.close();
  }, []);

  useLayoutEffect(() => {
    if (confirm) resume.current?.focus();
    else lastField.current?.focus();
  }, [confirm]);

  useLayoutEffect(() => {
    if (!issue) return;
    const { field } = issue;
    field.setAttribute("aria-invalid", "true");
    field.setAttribute("aria-describedby", errorId);
    field.focus({ preventScroll: true });
    field.scrollIntoView({ block: "nearest" });
    return () => {
      field.removeAttribute("aria-invalid");
      field.removeAttribute("aria-describedby");
    };
  }, [issue, errorId]);

  function requestClose() {
    if (pending) return;
    if (confirm) return setConfirm(false);
    if (!dirty) return onClose();
    setConfirm(true);
  }

  function changed() {
    setDirty(true);
    setIssue(null);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || confirm || disabled) return;
    const first = validationIssue(event.currentTarget);
    setIssue(first);
    if (!first) onSubmit(event);
  }

  const warning = issue && (
    <small className="entry-warning" id={errorId} role="alert">
      <IconAlertCircle size={15} /> {issue.message}
    </small>
  );

  return (
    <dialog
      className={`entry-dialog entry-${kind}${compact ? " entry-compact" : ""}`}
      aria-labelledby={id}
      ref={dialog}
      onCancel={(event) => { event.preventDefault(); requestClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) requestClose(); }}
    >
      <form
        noValidate
        onSubmit={submit}
        onChangeCapture={(event) => {
          if (!(event.target instanceof HTMLInputElement && event.target.type === "search")) changed();
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing || event.key !== "Enter") return;
          if (event.ctrlKey || event.metaKey) {
            event.preventDefault();
            event.currentTarget.requestSubmit();
          } else if ((event.target as HTMLInputElement).type === "search") event.preventDefault();
        }}
      >
        <header className="entry-head">
          <span className="entry-symbol"><Icon size={21} stroke={1.8} /></span>
          <h2 id={id}>{title}</h2>
          {dirty && !pending && <small className="entry-dirty">未保存</small>}
          <button type="button" className="entry-close" aria-label="关闭" disabled={pending} onClick={requestClose}>
            <IconX size={19} />
          </button>
        </header>
        <div
          className="entry-body"
          inert={confirm || pending}
          onFocusCapture={(event) => { lastField.current = event.target; }}
        >
          <Changed.Provider value={changed}>{children}</Changed.Provider>
          {issue?.box && createPortal(warning, issue.box)}
        </div>
        <footer className="entry-foot">
          {confirm ? (
            <div className="entry-actions entry-confirm" role="alert">
              <strong>放弃未保存的内容？</strong>
              <button type="button" ref={resume} className="secondary-button" onClick={() => setConfirm(false)}>继续填写</button>
              <button type="button" className="primary-button" onClick={onClose}>放弃修改</button>
            </div>
          ) : (
            <>
              {issue ? !issue.box && warning : error && (
                <div className="entry-warning" role="alert"><IconAlertCircle size={16} />{error}</div>
              )}
              <div className="entry-actions">
                <small><kbd>Ctrl</kbd> + <kbd>Enter</kbd> 提交</small>
                <button type="button" className="secondary-button" onClick={requestClose} disabled={pending}>取消</button>
                <button className="primary-button" disabled={pending || disabled}>
                  {pending ? <><IconLoader2 size={17} />保存中…</> : <><IconCheck size={17} />{action}</>}
                </button>
              </div>
            </>
          )}
        </footer>
      </form>
    </dialog>
  );
}

export function EntryMore({ title, children, open = false }: {
  title: string;
  children: ReactNode;
  open?: boolean;
}) {
  const [expanded, setExpanded] = useState(open);
  const id = useId();
  return (
    <div className="entry-more field-span-two">
      <button type="button" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>
        <IconChevronDown size={16} />{title}
      </button>
      <div className="entry-fold" id={id} inert={!expanded}>
        <div><div className="form-grid">{children}</div></div>
      </div>
    </div>
  );
}
