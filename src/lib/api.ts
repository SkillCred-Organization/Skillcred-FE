import { apiClient } from "./apiClient";
import { timeAgo } from "./format";
import type {
  LearnerProfile,
  NewProject,
  OnboardingData,
  Project,
  Status,
  ProjectDetail,
  Activity,
  Dashboard,
  DashboardStat,
  ShareSettings,
  SkillItem,
  LearnerItem,
  NewLearnerItem,
} from "../types";
import { buildDetails } from "./projectFields";


// ---------- Profile and onboarding ----------

// The only keys PATCH /api/learner/profile accepts. Any extra key returns a 400.
type ProfilePayload = {
  headline?: string;
  location?: string;
  skills?: string[];
};

export function buildProfilePayload(data: OnboardingData): ProfilePayload {
  const payload: ProfilePayload = {};
  if (data.headline.trim()) payload.headline = data.headline.trim();
  if (data.location.trim()) payload.location = data.location.trim();
  if (data.skills.length) payload.skills = data.skills;

  return payload;
}

export async function saveOnboarding(data: OnboardingData): Promise<void> {
  const payload = buildProfilePayload(data);
  if (Object.keys(payload).length === 0) return; // the learner skipped everything, so there's nothing to send
  await apiClient("/api/learner/profile", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

// GET /api/learner/profile gives { profile: {...} }, or { profile: null } for a learner with no profile yet
export function getProfile() {
  return apiClient<{ profile: LearnerProfile | null }>("/api/learner/profile");
}

// ---------- Projects ----------

type ApiProject = {
  id?: string;
  _id?: string;
  title: string;
  summary?: string;
  status: string;
  role?: string;
  track?: string;
  startDate?: string;
  endDate?: string;
  proofLink?: string;
  details?: Record<string, unknown>;
  teammates?: { name?: string; email?: string; role?: string }[];
  actions?: {
    edit?: boolean;
    delete?: boolean;
  };
  createdAt?: string;
  updatedAt?: string;
};

const knownStatuses: Status[] = [
  "self-reported",
  "draft",
];

// One short line under each project, built from what the backend sends
function projectMeta(p: ApiProject, status: Status) {
  if (status === "draft") return "Draft · only you can see it";
  const when = timeAgo(p.updatedAt ?? p.createdAt);
  const kind = p.teammates?.length ? "Team project" : "Personal project";
  return when ? `${kind} · ${when}` : kind;
}

// This is the only place that knows the backend's shape. If a field name differs, fix it here.
function toProject(p: ApiProject): Project {
  const status = knownStatuses.includes(p.status as Status)
    ? (p.status as Status)
    : "self-reported";
  return {
    id: String(p.id ?? p._id ?? ""),
    title: p.title,
    summary: p.summary ?? "",
    status,
    meta: projectMeta(p, status),
    actions: {
      edit: p.actions?.edit ?? false,
      delete: p.actions?.delete ?? false,
    },
  };
}

// Empty values are left out: the backend rejects unknown fields and invalid empty ones.
function clean(object: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(object).filter(
      ([, value]) => value !== "" && value !== undefined,
    ),
  );
}

function buildProjectFields(
  input: Omit<NewProject, "status">,
  isDraft = false,
) {
  // Fields from later steps don't exist yet when a draft is saved early, so read every text safely
  const text = (value?: string) => (value ?? "").trim();
  const details = buildDetails(input.track ?? "", input.details);
  return clean({
    title: text(input.title) || (isDraft ? "Untitled project" : ""),
    summary: text(input.summary),
    role: text(input.role),
    track: input.track || undefined,
    startDate: input.startDate || undefined,
    endDate: input.endDate || undefined,
    proofLink: text(input.link),
    teammates: input.teammates?.length
      ? input.teammates.map((t) =>
          clean({ email: t.email, name: t.name, role: t.role }),
        )
      : undefined,
    details: Object.keys(details).length ? details : undefined,
  });
}

export function buildProjectPayload(input: NewProject) {
  const isDraft = input.status === "draft";
  return {
    ...buildProjectFields(input, isDraft),
    ...(isDraft ? { draft: true } : {}),
  };
}

export async function getProjects(): Promise<Project[]> {
  const data = await apiClient<{ items: ApiProject[] }>(
    "/api/learner/projects",
  );
  return data.items.map(toProject);
}

export async function addProject(input: NewProject): Promise<Project> {
  const data = await apiClient<{ item: ApiProject }>("/api/learner/projects", {
    method: "POST",
    body: JSON.stringify(buildProjectPayload(input)),
  });
  return toProject(data.item);
}

export async function updateProject(
  id: string,
  input: Omit<NewProject, "status">,
  publish = false,
): Promise<Project> {
  const body = {
    ...buildProjectFields(input),
    ...(publish ? { draft: false } : {}),
  };
  const data = await apiClient<{ item: ApiProject }>(
    `/api/learner/projects/${id}`,
    {
      method: "PATCH",
      body: JSON.stringify(body),
    },
  );
  return toProject(data.item);
}

export async function deleteProject(id: string): Promise<void> {
  await apiClient(`/api/learner/projects/${id}`, {
    method: "DELETE",
  });
}

function detailText(value: unknown): string {
  if (Array.isArray(value))
    return value.filter((v): v is string => typeof v === "string").join(", ");
  return typeof value === "string" ? value : "";
}

function detailsToText(
  details?: Record<string, unknown>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(details ?? {})) {
    const text = detailText(value);
    if (text) out[key] = text;
  }
  return out;
}

function toProjectDetail(p: ApiProject): ProjectDetail {
  const rawStack = p.details?.techStack;
  return {
    ...toProject(p),
    role: p.role ?? "",
    track: p.track ?? "",
    projectType: detailText(p.details?.projectType),
    startDate: p.startDate ?? "",
    endDate: p.endDate ?? "",
    proofLink: p.proofLink ?? "",
    techStack: Array.isArray(rawStack)
      ? rawStack.filter((t): t is string => typeof t === "string")
      : [],
    details: detailsToText(p.details),
    teammates: (p.teammates ?? []).map((t) => ({
      name: t.name ?? "",
      email: t.email ?? "",
      role: t.role ?? "",
    })),
  };
}

export async function getProject(id: string): Promise<ProjectDetail> {
  const data = await apiClient<{ item: ApiProject }>(
    `/api/learner/projects/${id}`,
  );
  return toProjectDetail(data.item);
}

// ---------- Dashboard ----------

type ApiStat = { total?: number; verified?: number };
type ApiActivity = {
  claimId?: string;
  claimTitle?: string;
  action?: string;
  label?: string;
  at?: string;
};
type ApiDashboard = {
  stats?: {
    projects?: ApiStat;
    certifications?: ApiStat;
    skills?: ApiStat;
    achievements?: ApiStat;
    drafts?: number;
  };
  recentActivity?: ApiActivity[];
};

function toStat(s?: ApiStat): DashboardStat {
  return { total: s?.total ?? 0, verified: s?.verified ?? 0 };
}

function activityKind(action = ""): Activity["kind"] {
  const a = action.toLowerCase().replace(/[_-]/g, " ");
  if (/draft|unpublish/.test(a)) return "draft";
  return "info";
}

export async function getDashboard(): Promise<Dashboard> {
  const data = await apiClient<ApiDashboard>("/api/learner/dashboard");
  return {
    stats: {
      projects: toStat(data.stats?.projects),
      certifications: toStat(data.stats?.certifications),
      skills: toStat(data.stats?.skills),
      achievements: toStat(data.stats?.achievements),
    },
    drafts: data.stats?.drafts ?? 0,
    activity: (data.recentActivity ?? []).map((a, i) => ({
      id: `${a.claimId ?? "event"}-${i}`,
      kind: activityKind(a.action),
      text:
        a.claimTitle && a.label
          ? `${a.claimTitle}: ${a.label}`
          : (a.label ?? a.claimTitle ?? "Activity on your profile"),
      time: timeAgo(a.at),
    })),
  };
}

// ---------- Sharing and public profile ----------

type ApiShare = { isPublic?: boolean; showEmail?: boolean }

export async function getShareSettings(): Promise<ShareSettings> {
  const raw = await apiClient<ApiShare & { settings?: ApiShare }>('/api/learner/share-settings')
  const s = raw.settings ?? raw
  return {
    isPublic: Boolean(s.isPublic),
    showEmail: Boolean(s.showEmail),
  }
}

export async function saveShareSettings(change: Partial<ShareSettings>): Promise<void> {
  await apiClient('/api/learner/share-settings', { method: 'PATCH', body: JSON.stringify(change) })
}

export async function isHandleAvailable(handle: string): Promise<boolean> {
  const data = await apiClient<{ available?: boolean }>(
    `/api/learner/handle-available?handle=${encodeURIComponent(handle)}`,
  )
  return Boolean(data.available)
}

export async function saveHandle(handle: string): Promise<void> {
  await apiClient('/api/learner/profile', { method: 'PATCH', body: JSON.stringify({ handle }) })
}

export { getPublicProfile } from './publicProfile'

// ---------- Skills ----------

type ApiDashSkills = { skills?: (string | { name?: string; verified?: boolean })[] }

// The names come from the profile; which ones are verified comes from the dashboard.
export async function getSkills(): Promise<SkillItem[]> {
  const [{ profile }, dash] = await Promise.all([
    getProfile(),
    apiClient<ApiDashSkills>('/api/learner/dashboard').catch((): ApiDashSkills => ({})),
  ])
  const verified = new Set(
    (dash.skills ?? [])
      .map((s) => (typeof s === 'string' ? null : s))
      .filter((s): s is { name?: string; verified?: boolean } => s !== null && Boolean(s.verified))
      .map((s) => (s.name ?? '').toLowerCase()),
  )
  const raw: unknown[] = profile?.skills ?? []
  const names = raw
    .map((s) => (typeof s === 'string' ? s : ((s as { name?: string }).name ?? '')))
    .filter(Boolean)
  return names.map((name) => ({ name, verified: verified.has(name.toLowerCase()) }))
}

// Replaces the whole list, so always pass every skill the learner should have.
export async function saveSkills(skills: string[]): Promise<void> {
  await apiClient('/api/learner/profile', { method: 'PATCH', body: JSON.stringify({ skills }) })
}

// ---------- Certifications and achievements (same calls as projects, different path) ----------

export type ItemKind = 'certifications' | 'achievements'

function toItem(p: ApiProject): LearnerItem {
  const status = knownStatuses.includes(p.status as Status) ? (p.status as Status) : 'self-reported'
  return {
    id: String(p.id ?? p._id ?? ''),
    title: p.title,
    issuer: p.summary ?? '',
    date: p.startDate ?? '',
    link: p.proofLink ?? '',
    status,
    actions: {
      edit: p.actions?.edit ?? false,
      delete: p.actions?.delete ?? false,
    },
  }
}

function itemBody(input: NewLearnerItem) {
  return clean({
    title: input.title.trim(),
    summary: input.issuer.trim(),
    startDate: input.date || undefined,
    proofLink: input.link.trim(),
  })
}

const itemPath = (kind: ItemKind) => `/api/learner/${kind}`

export async function getItems(kind: ItemKind): Promise<LearnerItem[]> {
  const data = await apiClient<{ items: ApiProject[] }>(itemPath(kind))
  return data.items.map(toItem)
}

export async function addItem(kind: ItemKind, input: NewLearnerItem): Promise<LearnerItem> {
  const data = await apiClient<{ item: ApiProject }>(itemPath(kind), { method: 'POST', body: JSON.stringify(itemBody(input)) })
  return toItem(data.item)
}

export async function updateItem(kind: ItemKind, id: string, input: NewLearnerItem): Promise<LearnerItem> {
  const data = await apiClient<{ item: ApiProject }>(`${itemPath(kind)}/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(itemBody(input)),
  })
  return toItem(data.item)
}

export async function deleteItem(kind: ItemKind, id: string): Promise<void> {
  await apiClient(`${itemPath(kind)}/${id}`, { method: 'DELETE' })
}

// Adds skills to the learner's profile without losing the ones already there.
export async function addSkillsToProfile(names: string[]): Promise<void> {
  const { profile } = await getProfile()
  const raw: unknown[] = profile?.skills ?? []
  const existing = raw
    .map((s) => (typeof s === 'string' ? s : ((s as { name?: string }).name ?? '')))
    .filter(Boolean)
  const have = new Set(existing.map((s) => s.toLowerCase()))
  const extra = names.filter((n) => n.length <= 40 && !have.has(n.toLowerCase()))
  if (extra.length === 0) return
  await saveSkills([...existing, ...extra].slice(0, 20))
}

// Moves a draft onto the profile, or back to a private draft
export async function publishProject(id: string): Promise<void> {
  await apiClient(`/api/learner/projects/${encodeURIComponent(id)}/publish`, { method: 'POST', body: JSON.stringify({}) })
}

export async function unpublishProject(id: string): Promise<void> {
  await apiClient(`/api/learner/projects/${encodeURIComponent(id)}/unpublish`, { method: 'POST', body: JSON.stringify({}) })
}

export async function publishItem(kind: ItemKind, id: string): Promise<void> {
  await apiClient(`${itemPath(kind)}/${encodeURIComponent(id)}/publish`, { method: 'POST', body: JSON.stringify({}) })
}

export async function unpublishItem(kind: ItemKind, id: string): Promise<void> {
  await apiClient(`${itemPath(kind)}/${encodeURIComponent(id)}/unpublish`, { method: 'POST', body: JSON.stringify({}) })
}
