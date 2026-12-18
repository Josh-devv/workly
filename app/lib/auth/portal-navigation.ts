export function getWorkspaceLessLandingPath(
  hasClientPortalAccess: boolean,
): "/portal" | "/dashboard/setup" {
  return hasClientPortalAccess ? "/portal" : "/dashboard/setup";
}
