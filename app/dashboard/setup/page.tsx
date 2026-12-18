import { redirect } from "next/navigation";
import { createClient } from "@/app/lib/supabase/server";
import { getClientPortalAccess } from "@/app/lib/api/video-workflow";
import { getCurrentMembership } from "@/app/lib/supabase/organization";
import { getWorkspaceLessLandingPath } from "@/app/lib/auth/portal-navigation";
import OrganizationSetupForm from "./organization-setup";

export default async function OrganizationSetupPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const membership = await getCurrentMembership(user.id);
  if (!membership) {
    const hasClientPortalAccess = await getClientPortalAccess();
    const landingPath = getWorkspaceLessLandingPath(hasClientPortalAccess);
    if (landingPath === "/portal") {
      redirect(landingPath);
    }
  }

  return <OrganizationSetupForm />;
}
