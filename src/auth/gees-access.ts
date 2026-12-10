export type GeesRole = 'ceo' | 'coo' | 'staff' | 'student' | 'agent' | 'university_rep';
export type GeesPermission = 'dashboard.view' | 'users.view' | 'users.manage' | 'roles.manage' | 'university.view' | 'university.edit' | 'university.publish' | 'partnerships.view' | 'partnerships.manage' | 'outreach.manage' | 'students.view_assigned' | 'students.manage_assigned' | 'applications.view_assigned' | 'applications.manage_assigned' | 'finance.view' | 'finance.manage' | 'reports.view' | 'settings.manage' | 'audit.view';
export interface GeesAccess { userId: string; role: GeesRole; permissions: GeesPermission[]; status: 'active' | 'suspended'; }
export function hasPermission(access: GeesAccess | null, permission: GeesPermission): boolean {
  return Boolean(access && access.status === 'active' && access.permissions.includes(permission));
}
export function isInternalRole(role: GeesRole | null | undefined): boolean {
  return role === 'ceo' || role === 'coo' || role === 'staff';
}
