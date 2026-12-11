export type Status =
  | 'verified'
  | 'team-confirmed'
  | 'pending'
  | 'needs-changes'
  | 'self-reported'
  | 'draft'

  export type Activity = {
  id: string
  kind: 'verified' | 'confirmed' | 'needs-changes' | 'draft' | 'info'
  text: string
  time: string
  action?: string
}

export type ProjectActions = {
  edit: boolean
  delete: boolean
}

export type Project = {
  id: string
  title: string
  summary: string
  status: Status
  meta: string
  actions: ProjectActions
}

export type Teammate = { name: string; email: string; role: string }

export type NewProject = {
  title: string
  summary: string
  role: string
  track: string
  startDate: string
  endDate: string
  link: string
  teammates: Teammate[]
  status: 'self-reported' | 'draft'
  details?: DetailValues
}


export type OnboardingData = {
  headline: string
  location: string
  skills: string[]
}

export type LearnerProfile = {
  headline?: string
  location?: string
  bio?: string
  handle?: string
  skills?: string[]
}

export type ProjectDetail = Project & {
  role: string
  track: string
  projectType: string
  startDate: string
  endDate: string
  proofLink: string
  techStack: string[]
  teammates: Teammate[]
  details: Record<string, string>
}

export type DashboardStat = { total: number; verified: number }

export type Dashboard = {
  stats: {
    projects: DashboardStat
    certifications: DashboardStat
    skills: DashboardStat
    achievements: DashboardStat
  }

  drafts: number
  activity: Activity[]
}


export type DetailValues = Partial<Record<string, string>>

export type ShareSettings = {
  isPublic: boolean
  showPendingAndSelfReported: boolean
  showEmail: boolean
}

export type PublicItem = {
  id: string
  title: string
  summary: string
  status: Status
  role?: string
  timeline?: string
  tools?: string[]
  proofLink?: string
  coverUrl?: string
  problem?: string
  built?: string
  results?: string
  screenshots?: string[]
  evidence?: { label: string; url: string }[]
  teammates?: { name: string; role: string }[]
  featured?: boolean
}

export type PublicProfile = {
  fullName: string
  handle: string
  headline: string
  location: string
  bio: string
  tagline?: string
  email: string
  plan?: 'free' | 'premium'
  joinedAt?: string
  openToWork?: boolean
  links?: { label: string; url: string }[]
  cvUrl?: string
  contactEnabled?: boolean
  projects: PublicItem[]
  certifications: PublicItem[]
  achievements: PublicItem[]
  skills: { name: string; verified: boolean; tested?: string; score?: number; percent?: number; credentialUrl?: string }[]
  stats: { verified: number; total: number }
  avatarUrl?: string | null
}

export type SkillItem = { name: string; verified: boolean }

export type LearnerItem = {
  id: string
  title: string
  issuer: string
  date: string
  link: string
  status: Status
  actions: ProjectActions
}

export type NewLearnerItem = {
  title: string
  issuer: string
  date: string
  link: string
}
