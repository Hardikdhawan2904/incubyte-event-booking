// Mirrors check_password_strength in backend/app/auth/schemas.py; the API is the real gate.
export const PASSWORD_RULES = [
  { label: 'At least 8 characters', met: (p: string) => [...p].length >= 8 },
  { label: 'A letter', met: (p: string) => /\p{L}/u.test(p) },
  { label: 'A number', met: (p: string) => /\p{Nd}/u.test(p) },
  { label: 'A special character', met: (p: string) => /[^\p{L}\p{N}]/u.test(p) },
]

export function unmetPasswordRules(password: string): string[] {
  return PASSWORD_RULES.filter((rule) => !rule.met(password)).map((rule) => rule.label)
}

/** The first reason not to send this new password, or null if it's fine. */
export function passwordProblem(password: string, confirm: string): string | null {
  const unmet = unmetPasswordRules(password)
  if (unmet.length) return `Password needs: ${unmet.map((r) => r.toLowerCase()).join(', ')}.`
  if (password !== confirm) return "Passwords don't match."
  return null
}
