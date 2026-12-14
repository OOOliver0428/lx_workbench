"use client";

import {
  createContext, useCallback, useContext, useEffect, useId, useLayoutEffect,
  useRef, useState,
} from "react";
import { IconAlertTriangle, IconArrowRight, IconTrash } from "@tabler/icons-react";

type Confirmation = {
  title: string;
  detail: string;
  action: string;
  destructive?: boolean;
  reason?: "optional" | "required";
};

type Answer = { reason: string | null } | null;
type Ask = (options: Confirmation) => Promise<Answer>;
export const ConfirmationContext = createContext<Ask | null>(null);

export function useConfirmation() {
  const ask = useContext(ConfirmationContext);
  if (!ask) throw new Error("Confirmation requires AppShell");
  return ask;
}

export function useConfirmationHost() {
  const [options, setOptions] = useState<Confirmation | null>(null);
  const pending = useRef<((answer: Answer) => void) | null>(null);
  useEffect(() => () => {
    pending.current?.(null);
    pending.current = null;
  }, []);

  const ask: Ask = useCallback((next: Confirmation) => {
    if (pending.current) return Promise.resolve(null);
    return new Promise<Answer>((resolve) => {
      pending.current = resolve;
      setOptions(next);
    });
  }, []);

  function finish(result: Answer) {
    const resolve = pending.current;
    pending.current = null;
    setOptions(null);
    resolve?.(result);
  }

  const confirmation = options && (
    <ConfirmDialog {...options} onCancel={() => finish(null)} onConfirm={(reason) => finish({ reason })} />
  );
  return { ask, confirmation };
}

export function ConfirmDialog({
  title, detail, action, destructive, reason, onCancel, onConfirm, error, busy,
}: Confirmation & {
  onCancel: () => void;
  onConfirm: (reason: string | null) => void;
  error?: string;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const [invalid, setInvalid] = useState(false);
  const id = useId();
  const required = reason === "required";

  useLayoutEffect(() => {
    const node = ref.current!;
    node.showModal();
    if (!required) node.querySelector<HTMLButtonElement>('[type="button"]')?.focus();
    return () => node.close();
  }, [required]);

  return (
    <dialog
      ref={ref}
      className={`decision-panel${destructive ? " destructive" : ""}`}
      role="alertdialog"
      aria-labelledby={id}
      aria-describedby={id + "-detail"}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <form noValidate onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        const value = input.current?.value.trim() || null;
        if (required && !value) {
          setInvalid(true);
          input.current?.focus();
          return;
        }
        onConfirm(value);
      }}>
        <header>
          <span aria-hidden="true">{destructive ? <IconAlertTriangle size={21} /> : <IconArrowRight size={20} />}</span>
          <h2 id={id}>{title}</h2>
        </header>
        <p id={id + "-detail"}>{detail}</p>
        {reason && (
          <label className="field">
            <span>删除原因{required ? " *" : "（可选）"}</span>
            <textarea
              ref={input}
              name="reason"
              rows={2}
              required={required}
              disabled={busy}
              aria-invalid={invalid}
              placeholder={required ? "代删他人记录必须填写原因" : "补充说明，便于追溯"}
              onChange={() => setInvalid(false)}
            />
          </label>
        )}
        {(invalid || error) && <div className="entry-warning" role="alert">{invalid ? "请填写代删原因" : error}</div>}
        <footer>
          <button className="secondary-button" type="button" disabled={busy} onClick={onCancel}>取消</button>
          <button type="submit" className="primary-button" disabled={busy}>
            {reason && destructive && <IconTrash size={16} />}
            {busy ? "处理中…" : action}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
