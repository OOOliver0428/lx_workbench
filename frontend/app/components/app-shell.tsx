"use client";

import { ConfirmationContext, useConfirmation, useConfirmationHost } from "./confirmation";

import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { api, ApiClientError } from "../api";
import type {
  AIChatResult,
  AIStatus,
  AuthContext,
  ChangelogLatest,
  PermissionKey,
  WeeklyReport,
} from "../types";
import { createClientMessageId } from "../client-id";
import {
  CHANGELOG_SEEN_EVENT,
  isChangelogUnread,
  readLastSeen,
} from "../changelog-unread";
import { createWeeklyPreviewState, weeklyPreviewReducer } from "../weekly-preview";
import { InlineNotice } from "./ui";
import {
  IconTarget, IconStack2, IconUsers, IconCheckbox, IconFileDescription,
  IconCalendarWeek, IconSettings, IconShield, IconHistory,
} from "@tabler/icons-react";
import { AvatarImage } from "./avatar";
import {
  ChevronLeft,
  ChevronRight,
  Close,
  Logout,
  Sparkle,
} from "./icons";

export type WorkspaceView =
  | "dashboard"
  | "projects"
  | "department-works"
  | "tasks"
  | "records"
  | "reports"
  | "changelog"
  | "profile"
  | "admin";

const navigationIcons = {
  dashboard: IconTarget,
  projects: IconStack2,
  "department-works": IconUsers,
  tasks: IconCheckbox,
  records: IconFileDescription,
  reports: IconCalendarWeek,
  profile: IconSettings,
  admin: IconShield,
  changelog: IconHistory,
};

const navigation: Array<{
  id: WorkspaceView;
  label: string;
  description: string;
}> = [
  { id: "dashboard", label: "作战台", description: "进展、产出与节奏" },
  { id: "projects", label: "项目", description: "主数据与协作" },
  {
    id: "department-works",
    label: "部门工作",
    description: "部门事项与协作",
  },
  { id: "tasks", label: "任务", description: "推进与交付" },
  { id: "records", label: "工作记录", description: "个人工作沉淀" },
  { id: "reports", label: "周报", description: "生成、提交与审阅" },
  {
    id: "profile",
    label: "个人设置",
    description: "头像与密码",
  },
  {
    id: "admin",
    label: "系统设置",
    description: "用户、标签与模型",
  },
  {
    id: "changelog",
    label: "更新日志",
    description: "产品变更与优化",
  },
];

const dashboardPermissions: PermissionKey[] = [
  "dashboard.opportunity.view",
  "dashboard.work.view",
  "dashboard.overview.view",
];

const settingsPermissions: PermissionKey[] = [
  "departments.view",
  "departments.manage",
  "settings.users.manage",
  "settings.tags.manage",
  "settings.ai.manage",
  "settings.audit.view",
];

export function canAccessWorkspaceView(
  context: AuthContext,
  view: WorkspaceView,
) {
  const permissions = context.permissions ?? [];
  const has = (permission: PermissionKey) =>
    permissions.includes(permission);
  if (view === "profile") return true;
  if (view === "dashboard") return dashboardPermissions.some(has);
  if (view === "projects") return has("projects.view");
  if (view === "department-works") return has("department_works.view");
  if (view === "tasks") return has("tasks.view");
  if (view === "records") return has("work_records.view");
  if (view === "reports") return has("weekly_reports.view");
  if (view === "changelog") return true;
  return (
    ["system_admin", "super_admin"].includes(context.user.role) ||
    settingsPermissions.some(has)
  );
}

export function defaultWorkspaceView(context: AuthContext): WorkspaceView {
  return (
    navigation.find((item) => canAccessWorkspaceView(context, item.id))?.id ??
    "profile"
  );
}

export function AppShell({
  context,
  activeView,
  onViewChange,
  onLogout,
  logoutError,
  logoutPending,
  children,
}: {
  context: AuthContext;
  activeView: WorkspaceView;
  onViewChange: (view: WorkspaceView) => void;
  onLogout: () => void;
  logoutError: string;
  logoutPending: boolean;
  children: ReactNode;
}) {
  const { ask, confirmation } = useConfirmationHost();
  const [aiOpen, setAiOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [changelogUnread, setChangelogUnread] = useState(false);
  const changelogLatestRef = useRef<ChangelogLatest | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const [navGlider, setNavGlider] = useState<{
    top: number;
    height: number;
  } | null>(null);
  const permissions = context.permissions ?? [];
  const canUseAi = permissions.includes("ai.use");
  const canManageWeeklyReports = permissions.includes(
    "weekly_reports.manage",
  );
  const visibleNavigation = navigation.filter((item) =>
    canAccessWorkspaceView(context, item.id),
  );

  useEffect(() => {
    const userId = context.user.id;
    let cancelled = false;
    const recompute = () => {
      setChangelogUnread(
        isChangelogUnread(changelogLatestRef.current, readLastSeen(userId)),
      );
    };
    const refresh = () => {
      api.changelog
        .latest()
        .then((latest) => {
          if (cancelled) return;
          changelogLatestRef.current = latest;
          recompute();
        })
        .catch(() => {});
    };
    changelogLatestRef.current = null;
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener(CHANGELOG_SEEN_EVENT, recompute);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", refresh);
      window.removeEventListener(CHANGELOG_SEEN_EVENT, recompute);
    };
  }, [context.user.id]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== "w" && event.key !== "W" && event.code !== "KeyW") return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) {
        return;
      }
      if (document.querySelector('dialog[open], [aria-modal="true"]')) return;
      if (!canAccessWorkspaceView(context, "records")) return;
      event.preventDefault();
      onViewChange("records");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [context, onViewChange]);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const measure = () => {
      const activeButton = nav.querySelector<HTMLElement>("button.active");
      if (!activeButton) {
        setNavGlider(null);
        return;
      }
      setNavGlider({
        top: activeButton.offsetTop,
        height: activeButton.offsetHeight,
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [activeView, sidebarCollapsed, visibleNavigation.length]);

  async function confirmLogout() {
    if (await ask({
      title: "退出当前账号？",
      detail: `将退出「${context.user.display_name}」的工作台。未保存的内容将丢失。`,
      action: "退出登录",
    })) {
      onLogout();
    }
  }

  return (
    <ConfirmationContext.Provider value={ask}>
    <div className={`app-frame${sidebarCollapsed ? " sidebar-collapsed" : ""}`}>
      <aside className="sidebar">
        <div className="sidebar-head">
          <div className="brand-lockup">
            <span className="brand-symbol">
              <i />
              <i />
              <i />
            </span>
            <span>
              <strong>协作工作台</strong>
              <small>赋能协作·工作留痕</small>
            </span>
          </div>
          <button
            type="button"
            className="sidebar-toggle"
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
            aria-label={sidebarCollapsed ? "展开左侧导航栏" : "收起左侧导航栏"}
            aria-pressed={sidebarCollapsed}
            title={sidebarCollapsed ? "展开导航栏" : "收起导航栏"}
          >
            <span aria-hidden="true">
              {sidebarCollapsed ? (
                <ChevronRight size={15} />
              ) : (
                <ChevronLeft size={15} />
              )}
            </span>
          </button>
        </div>
        <nav className="primary-nav" aria-label="主导航" ref={navRef}>
          {navGlider ? (
            <span
              className="nav-glider"
              aria-hidden="true"
              style={{
                height: navGlider.height,
                transform: `translateY(${navGlider.top}px)`,
              }}
            />
          ) : null}
          {visibleNavigation.map((item) => {
            const Icon = navigationIcons[item.id];
            return (
              <button
                type="button"
                key={item.id}
                className={activeView === item.id ? "active" : ""}
                onClick={() => onViewChange(item.id)}
                aria-current={activeView === item.id ? "page" : undefined}
                aria-label={
                  item.id === "changelog" && changelogUnread
                    ? `${item.label}，有新更新`
                    : item.label
                }
                title={`${item.label} · ${item.description}${item.id === "records" ? " · 快捷键 Alt+W" : ""}`}
              >
                <Icon size={20} stroke={1.7} aria-hidden="true" />
                <span>
                  <strong>{item.label}</strong>
                </span>
                {item.id === "changelog" && changelogUnread ? (
                  <i className="nav-dot" aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          {canUseAi || canManageWeeklyReports ? (
            <button
              type="button"
              className="ai-entry"
              onClick={() => setAiOpen(true)}
              aria-label="打开 AI 助手"
              title="打开 AI 助手"
            >
              <span className="ai-orbit" aria-hidden="true">
                <Sparkle size={20} />
              </span>
              <span>
                <strong>AI 助手</strong>
              </span>
            </button>
          ) : null}
          <div className="account-summary">
            <button
              type="button"
              className="account-profile-button"
              onClick={() => onViewChange("profile")}
              aria-label="打开个人设置"
              title="个人设置"
            >
              <AvatarImage
                avatarKey={context.user.avatar_key}
                displayName={context.user.display_name}
                decorative
              />
              <span>
                <strong>{context.user.display_name}</strong>
                <small>{roleLabel(context.user.role)}</small>
              </span>
            </button>
            <button
              className="account-logout-button"
              onClick={confirmLogout}
              disabled={logoutPending}
              aria-busy={logoutPending}
              aria-label="退出登录"
              title="退出登录"
            >
              <Logout size={15} />
            </button>
          </div>
        </div>
      </aside>
      <div className="workspace-main" key={activeView}>
        {logoutError ? (
          <div className="workspace-alert">
            <InlineNotice tone="error">{logoutError}</InlineNotice>
          </div>
        ) : null}
        {children}
      </div>
      {aiOpen ? (
        <AIDrawer
          canUseAi={canUseAi}
          canManageWeeklyReports={canManageWeeklyReports}
          onClose={() => setAiOpen(false)}
        />
      ) : null}
      {confirmation}
    </div>
    </ConfirmationContext.Provider>
  );
}

function roleLabel(role: string) {
  return (
    {
      member: "团队成员",
      team_leader: "团队负责人",
      system_admin: "系统管理员",
      super_admin: "系统维护",
    }[role] ?? role
  );
}

function AIDrawer({
  canUseAi,
  canManageWeeklyReports,
  onClose,
}: {
  canUseAi: boolean;
  canManageWeeklyReports: boolean;
  onClose: () => void;
}) {
  const ask = useConfirmation();
  const [status, setStatus] = useState<AIStatus | null>(null);
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<
    Array<{
      id: string;
      role: "user" | "assistant";
      content: string;
      model?: string;
      totalTokens?: number;
    }>
  >([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [weekStart, setWeekStart] = useState("");
  const [weekEnd, setWeekEnd] = useState("");
  const [weeklyReport, setWeeklyReport] = useState<WeeklyReport | null>(null);
  const [previewState, dispatchPreview] = useReducer(
    weeklyPreviewReducer, undefined, () => createWeeklyPreviewState(),
  );
  const { content: reportContent, versions: previewVersions, activeVersionId: activePreviewId } = previewState;
  const [reportBusy, setReportBusy] = useState(false);
  const [reportMessage, setReportMessage] = useState("");
  const [reportGuidance, setReportGuidance] = useState("");
  const [guidanceOpen, setGuidanceOpen] = useState(false);
  const conversationEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    Promise.all([
      api.ai.status(),
      canManageWeeklyReports
        ? api.weeklyReports.current()
        : Promise.resolve(null),
    ])
      .then(([serviceStatus, current]) => {
        setStatus(serviceStatus);
        if (current) {
          setWeekStart(current.week_start);
          setWeekEnd(current.week_end);
          setWeeklyReport(current.report);
          dispatchPreview({ type: "load", content: current.report?.content ?? "" });
        }
      })
      .catch(() => setError("无法读取 AI 服务或本周周报状态"));
  }, [canManageWeeklyReports]);

  useEffect(() => {
    if (!canUseAi) return;
    api.ai
      .history()
      .then((history) => {
        setMessages(
          history.messages.map((message, index) => ({
            id: `history-${index}`,
            role: message.role,
            content: message.content,
          })),
        );
      })
      .catch(() => setError("无法恢复历史对话"));
  }, [canUseAi]);

  useEffect(() => {
    conversationEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, submitting]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const question = prompt.trim();
    if (!question || submitting) return;
    const questionId = createClientMessageId();
    setPrompt("");
    setMessages((current) => [
      ...current,
      {
        id: questionId,
        role: "user",
        content: question,
      },
    ]);
    setSubmitting(true);
    setError("");
    try {
      const result: AIChatResult = await api.ai.chat(question, questionId);
      setMessages((current) => [
        ...current,
        {
          id: `${questionId}-answer`,
          role: "assistant",
          content: result.answer,
          model: result.model,
          totalTokens: result.usage.total_tokens,
        },
      ]);
    } catch (caught) {
      setError(
        caught instanceof ApiClientError ? caught.message : "AI 服务暂时不可用",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function clearConversation() {
    if (
      !(await ask({
        title: "清空对话记录？", detail: "服务器上的对话记录也会被删除，清空后无法恢复。",
        action: "清空记录", destructive: true,
      }))
    ) {
      return;
    }
    setClearing(true);
    setError("");
    try {
      await api.ai.clearHistory();
      setMessages([]);
      setPrompt("");
    } catch (caught) {
      setError(
        caught instanceof ApiClientError ? caught.message : "清空对话失败",
      );
    } finally {
      setClearing(false);
    }
  }

  function versionStamp() {
    return {
      id: createClientMessageId(),
      createdAt: new Date().toLocaleTimeString("zh-CN", {
        hour: "2-digit", minute: "2-digit", second: "2-digit",
      }),
    };
  }

  async function generateWeeklyReport() {
    if (reportBusy) return;
    setReportBusy(true);
    setReportMessage("");
    setError("");
    try {
      const guidance = reportGuidance.trim();
      const preview = await api.weeklyReports.generatePreview(guidance || undefined);
      dispatchPreview({
        type: "generated", ...versionStamp(), content: preview.content, guidance,
      });
      setReportMessage(
        "已生成新版本，本次会话的历史草稿均可回退。点击「保存草稿」后才会保存到周报。",
      );
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "本周周报生成失败，当前草稿和历史版本已保留",
      );
    } finally {
      setReportBusy(false);
    }
  }

  function restorePreviewVersion(versionId: string) {
    if (reportBusy) return;
    dispatchPreview({ type: "restore", versionId, ...versionStamp() });
    setReportMessage("已切换草稿版本；本次会话中的其他版本和编辑内容仍可回退。");
  }

  async function saveWeeklyDraft() {
    const content = reportContent.trim();
    if (!content) return weeklyReport;
    if (weeklyReport) {
      const saved = await api.weeklyReports.saveDraft(
        weeklyReport.id,
        weeklyReport.revision,
        content,
      );
      setWeeklyReport(saved);
      dispatchPreview({ type: "saved", content: saved.content });
      setReportMessage("草稿已保存，Leader 暂时不可见。");
      return saved;
    }
    const created = await api.weeklyReports.createCurrentDraft(content);
    setWeeklyReport(created);
    dispatchPreview({ type: "saved", content: created.content });
    setReportMessage("草稿已保存，Leader 暂时不可见。");
    return created;
  }

  async function handleSaveWeeklyDraft() {
    setReportBusy(true);
    setReportMessage("");
    setError("");
    try {
      await saveWeeklyDraft();
    } catch (caught) {
      setError(
        caught instanceof ApiClientError ? caught.message : "周报草稿保存失败",
      );
    } finally {
      setReportBusy(false);
    }
  }

  async function submitWeeklyReport() {
    if (!weeklyReport || !reportContent.trim()) return;
    const isOverwrite = Boolean(weeklyReport.submitted_content);
    if (
      isOverwrite &&
      !(await ask({
        title: "更新已提交的周报？", detail: "本次提交会替换负责人当前看到的版本。", action: "更新周报",
      }))
    ) {
      return;
    }
    setReportBusy(true);
    setReportMessage("");
    setError("");
    try {
      let reportToSubmit: WeeklyReport | null = weeklyReport;
      if (reportContent !== weeklyReport.content) {
        reportToSubmit = await saveWeeklyDraft();
      }
      if (!reportToSubmit) return;
      const submittedReport = await api.weeklyReports.submit(
        reportToSubmit.id,
        reportToSubmit.revision,
        isOverwrite,
      );
      setWeeklyReport(submittedReport);
      dispatchPreview({ type: "saved", content: submittedReport.content });
      setReportMessage(
        isOverwrite
          ? "本周周报已重新提交，Leader 看到的版本已更新。"
          : "本周周报已提交给直属 Leader。",
      );
    } catch (caught) {
      setError(
        caught instanceof ApiClientError ? caught.message : "周报提交失败",
      );
    } finally {
      setReportBusy(false);
    }
  }

  return (
    <div className="drawer-backdrop" onMouseDown={onClose}>
      <aside
        className="ai-drawer"
        onMouseDown={(event) => event.stopPropagation()}
        aria-label="团队 AI 助手"
      >
        <header>
          <div className="ai-title-mark">
            <Sparkle size={16} />
          </div>
          <div>
            <p className="eyebrow">AI COPILOT</p>
            <h2>团队 AI 助手</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="关闭">
            <Close size={16} />
          </button>
        </header>
        <div className="ai-service-status">
          <i className={status?.configured ? "online" : ""} />
          <span>
            {status
              ? `${status.provider} · ${status.model}`
              : "正在检查服务状态…"}
          </span>
        </div>
        <div className="ai-conversation">
          {canUseAi && messages.length === 0 ? (
            <div className="ai-welcome">
              <span>
                <Sparkle size={26} />
              </span>
              <h3>从一个具体问题开始</h3>
              <p>
                可以让我梳理项目目标、拆解下一步，或把工作记录整理成清晰表述。
                对话记录会保留，重新打开窗口可继续，也可随时清空。
              </p>
              <div className="suggestion-list">
                {[
                  "如何判断两个项目是否应该合并？",
                  "帮我把一段工作描述改得更清晰",
                  "新项目启动时最先确认哪些信息？",
                ].map((text) => (
                  <button key={text} onClick={() => setPrompt(text)}>
                    {text}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {canManageWeeklyReports ? (
          <section className="weekly-report-card">
            <header>
              <div>
                <span className="answer-label">WEEKLY REPORT</span>
                <h3>本周周报</h3>
                <p>
                  {weekStart && weekEnd
                    ? `${weekStart} 至 ${weekEnd}（周一至周日）`
                    : "按自然周生成"}
                </p>
              </div>
              {weeklyReport?.submitted_at ? (
                <span className="weekly-status submitted">
                  已提交 V{weeklyReport.submission_version}
                </span>
              ) : weeklyReport ? (
                <span className="weekly-status">草稿</span>
              ) : null}
            </header>
            <div className="weekly-guidance-block">
              <button
                type="button"
                className="text-button"
                onClick={() => setGuidanceOpen((open) => !open)}
                aria-expanded={guidanceOpen}
              >
                {guidanceOpen ? "收起生成引导" : "添加生成引导（可选）"}
              </button>
              {guidanceOpen ? (
                <textarea
                  className="weekly-guidance-input"
                  maxLength={4000}
                  value={reportGuidance}
                  onChange={(event) => setReportGuidance(event.target.value)}
                  disabled={reportBusy}
                  rows={3}
                  placeholder="例如：突出售前方案风险；下周计划写得具体一点；语气更精炼"
                  aria-label="生成引导提示词"
                />
              ) : null}
            </div>
            {weeklyReport || reportContent || previewVersions.length ? (
              <>
                <textarea
                  className="weekly-report-editor"
                  value={reportContent}
                  onChange={(event) => {
                    dispatchPreview({ type: "edit", content: event.target.value });
                    setReportMessage("");
                  }}
                  disabled={reportBusy}
                  rows={16}
                  aria-label={weeklyReport ? "本周周报草稿" : "本周周报预览"}
                />
                {previewVersions.length ? (
                  <div className="weekly-preview-versions" aria-label="本次会话草稿版本">
                    <header>
                      <span>本次会话草稿版本</span>
                      <small>生成版本和编辑快照均可回退，关闭助手后清除</small>
                    </header>
                    <ul>
                      {previewVersions.map((version) => (
                        <li key={version.id}>
                          <button
                            type="button"
                            disabled={reportBusy}
                            className={
                              activePreviewId === version.id && reportContent === version.content
                                ? "active" : ""
                            }
                            onClick={() => restorePreviewVersion(version.id)}
                          >
                            {version.kind === "generated"
                              ? `V${version.generation}`
                              : version.kind === "saved" ? "打开时草稿" : "编辑快照"}
                            <span>{version.createdAt}</span>
                            <small>
                              {version.guidance
                                ? `引导：${version.guidance.slice(0, 24)}${version.guidance.length > 24 ? "…" : ""}`
                                : "无引导"}
                            </small>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {weeklyReport?.submitted_content &&
                reportContent !== weeklyReport.submitted_content ? (
                  <InlineNotice tone="warning">
                    当前草稿与已提交版本不同；保存草稿不会影响 Leader，重新提交后才会覆盖。
                  </InlineNotice>
                ) : null}
                {reportMessage ? <InlineNotice>{reportMessage}</InlineNotice> : null}
                <div className="weekly-report-actions">
                  <button
                    type="button"
                    className="secondary-button compact"
                    disabled={reportBusy || !reportContent.trim() || reportContent === weeklyReport?.content}
                    onClick={handleSaveWeeklyDraft}
                  >
                    保存草稿
                  </button>
                  <button
                    type="button"
                    className="secondary-button compact"
                    disabled={reportBusy || !status?.configured}
                    onClick={generateWeeklyReport}
                  >
                    {reportBusy ? "正在处理…" : "重新生成"}
                  </button>
                  {weeklyReport ? (
                    <button
                      type="button"
                      className="primary-button compact"
                      disabled={reportBusy || !reportContent.trim()}
                      onClick={submitWeeklyReport}
                    >
                      {weeklyReport.submitted_at ? "重新提交" : "提交给 Leader"}
                    </button>
                  ) : null}
                </div>
              </>
            ) : (
              <>
                <p className="weekly-report-explainer">
                  AI 只读取你本周的工作记录；没有本周工作记录的项目不会进入生成上下文。
                  生成结果仅预览，点击「保存草稿」才会写入周报模块。
                </p>
                <button
                  type="button"
                  className="weekly-generate-button"
                  disabled={reportBusy || !status?.configured}
                  onClick={generateWeeklyReport}
                >
                  {reportBusy ? "正在生成…" : <><Sparkle size={14} /> 生成本周周报</>}
                </button>
              </>
            )}
          </section>
          ) : null}
          {canUseAi && messages.length ? (
            <div className="ai-thread-actions">
              <button
                type="button"
                className="secondary-button compact"
                disabled={clearing || submitting}
                onClick={clearConversation}
              >
                {clearing ? "正在清空…" : "清空对话"}
              </button>
            </div>
          ) : null}
          {canUseAi && messages.length ? (
            <section
              className="ai-chat-thread"
              aria-label="本次 AI 对话"
              aria-live="polite"
            >
              {messages.map((message) => (
                <article
                  className={`ai-chat-row ai-chat-${message.role}`}
                  key={message.id}
                >
                  {message.role === "assistant" ? (
                    <span className="ai-message-avatar" aria-hidden="true">
                      <Sparkle size={14} />
                    </span>
                  ) : null}
                  <div className="ai-chat-bubble">
                    <span>
                      {message.role === "user" ? "你" : "AI 助手"}
                    </span>
                    <p>{message.content}</p>
                    {message.role === "assistant" ? (
                      <small>
                        {message.model} · 本次 {message.totalTokens} tokens
                      </small>
                    ) : null}
                  </div>
                </article>
              ))}
              {submitting ? (
                <article className="ai-chat-row ai-chat-assistant">
                  <span className="ai-message-avatar" aria-hidden="true">
                    <Sparkle size={14} />
                  </span>
                  <div
                    className="ai-chat-bubble ai-chat-thinking"
                    aria-label="AI 正在思考"
                  >
                    <i />
                    <i />
                    <i />
                  </div>
                </article>
              ) : null}
            </section>
          ) : null}
          {error ? <InlineNotice tone="error">{error}</InlineNotice> : null}
          <div ref={conversationEndRef} />
        </div>
        {canUseAi ? <form className="ai-composer" onSubmit={submit}>
          <textarea
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="输入你的问题…"
            rows={4}
            aria-label="输入 AI 问题"
          />
          <div>
            <small>
              Enter 发送，Shift + Enter 换行；对话记录会保留，可随时清空
            </small>
            <button
              type="submit"
              className="primary-button compact"
              disabled={submitting || !status?.configured}
            >
              {submitting ? "思考中…" : "发送"}
            </button>
          </div>
        </form> : null}
      </aside>
    </div>
  );
}
