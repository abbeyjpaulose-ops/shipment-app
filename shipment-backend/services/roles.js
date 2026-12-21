// Roles a company admin may assign to users in their own company.
// `super-admin` is platform-wide and must never be assignable from company routes;
// it is only created by the super-admin company setup flow.
export const COMPANY_ASSIGNABLE_ROLES = Object.freeze(['user', 'admin']);

export function isCompanyAssignableRole(role) {
  return COMPANY_ASSIGNABLE_ROLES.includes(String(role || '').trim().toLowerCase());
}
