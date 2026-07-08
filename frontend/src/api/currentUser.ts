export type CurrentUser = { id: string; name: string; email: string; role: string };

export function getCurrentUser(): CurrentUser | null {
  const raw = localStorage.getItem('user');
  return raw ? JSON.parse(raw) : null;
}

// Mirrors the backend RolesGuard override: Admin/Manager can do lead-gated actions too.
export function canCreateSprintOrEpicOrTask(role?: string): boolean {
  return ['DEV_LEAD', 'TEST_LEAD', 'MANAGER', 'ADMIN'].includes(role || '');
}

export function canLogDeployment(role?: string): boolean {
  return ['DEV_LEAD', 'MANAGER', 'ADMIN'].includes(role || '');
}
