import { apiClient } from './apiClient'

export type PortfolioLink = { label: string; url: string }

export type PortfolioSettings = {
  enabled: boolean
  tagline: string | null
  about: string | null
  links: PortfolioLink[]
  cvUrl: string | null
  featuredProjectIds: string[]
  showSkills: boolean
  showEmail: boolean
  openToWork: boolean
  contactEnabled: boolean
}

export type PortfolioState = {
  settings: PortfolioSettings
  premium: boolean
  locked: boolean
  handle: string | null
  publicPath: string | null
  live: boolean
  needsHandle: boolean
}

export const getPortfolio = () => apiClient<PortfolioState>('/api/learner/portfolio')

// Send only the fields that changed
export const savePortfolio = (changes: Partial<PortfolioSettings>) =>
  apiClient<PortfolioState>('/api/learner/portfolio', { method: 'PUT', body: JSON.stringify(changes) })