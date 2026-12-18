export function canViewPrivateFinancials(role: string): boolean {
  return role === "owner" || role === "admin";
}
