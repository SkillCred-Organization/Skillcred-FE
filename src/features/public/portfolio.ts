// Keep public links safe even when profile content is supplied by another user.
export function publicUrl(value?: string): string | undefined {
  if (!value) return undefined
  try {
    const url = new URL(value)
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : undefined
  } catch { return undefined }
}

export function publicEmail(value: string): string | undefined {
  const email = value.trim()
  return /^[^\s@?,;]+@[^\s@?,;]+\.[^\s@?,;]+$/.test(email) ? email : undefined
}

export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()
