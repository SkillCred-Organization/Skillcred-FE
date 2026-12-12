import { apiClient } from './apiClient'

export function trackPortfolioEvent(handle: string, type: 'contact_click' | 'cv_download') {
  void apiClient<void>(`/api/public/portfolios/${encodeURIComponent(handle)}/events`, {
    auth: false, method: 'POST', body: JSON.stringify({ type }), keepalive: true,
  }).catch(() => { /* Analytics must never prevent opening a CV or contacting its owner. */ })
}
export type ContactMessage = { name: string; email: string; message: string; website: string; captchaToken: string }
export async function sendPortfolioMessage(handle: string, message: ContactMessage, key: string) {
  const response = await apiClient<{ accepted: boolean }>(`/api/public/portfolios/${encodeURIComponent(handle)}/messages`, {
    auth: false, method: 'POST', headers: { 'Idempotency-Key': key }, body: JSON.stringify(message),
  })
  if (response.accepted !== true) throw new Error('We could not confirm your message. Please try again.')
}
