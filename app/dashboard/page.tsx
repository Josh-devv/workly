import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowUpRight,
  Briefcase,
  CheckSquare,
  DollarSign,
  FolderKanban,
  Zap,
} from "lucide-react";

import { createClient } from "@/app/lib/supabase/server";
import { getCurrentOrganization } from "@/app/lib/supabase/organization";
import { getClientsForOrganization, type Client } from "@/app/lib/api/client";
import { getProjectsForOrganization } from "@/app/lib/api/projects";
import { getClientPortalAccess } from "@/app/lib/api/video-workflow";
import { getWorkspaceLessLandingPath } from "@/app/lib/auth/portal-navigation";

import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";



export default async function DashboardPage() {
  const supabase = await createClient();

  //check if user is logged in
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();


  //if the user is not logged in, redirect to login page
  if (userError || !user) {
    return (
      <main className="flex min-h-[50vh] items-center justify-center">
        <div className="rounded-[28px] border border-[#cfe1d8] bg-white p-8 text-center shadow-[0_20px_50px_rgba(15,23,42,0.04)]">
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-[#0e5d53]">
            Session expired
          </p>
          <h1 className="mt-3 text-3xl font-semibold text-slate-900">
            Please sign in again
          </h1>
          <Link
            href="/login"
            className="mt-6 inline-flex rounded-full bg-[#0e5d53] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0a4d47]"
          >
            Go to login
          </Link>
        </div>
      </main>
    );
  }



  const organization = await getCurrentOrganization(user.id);

  if (!organization) {
    const hasClientPortalAccess = await getClientPortalAccess();
    redirect(getWorkspaceLessLandingPath(hasClientPortalAccess));
  }


//fetch the 4 most recent clients for the current organization
  let clients: Client[] = [];
  let clientError: string | null = null;
  try {
    clients = (await getClientsForOrganization(organization.id)).slice(0, 4);
  } catch (error) {
    clientError =
      error instanceof Error ? error.message : "Unable to load recent clients.";
  }

  const clientCount = clients?.length ?? 0;


//fetch the 4 most recent clients for the current organization
  let projectCount = 0;
  try {
    const projects = await getProjectsForOrganization(organization.id);
    projects.sort((first, second) =>
      second.created_at.localeCompare(first.created_at),
    );
    projectCount = projects.slice(0, 4).length;
  } catch (error) {
    console.error(
      "Dashboard projects API error:",
      error instanceof Error ? error.message : "Unable to load projects.",
    );
  }

  const summary = [
  { label: "Total clients", value: clientCount.toString(), tone: "default" },
  { label: "Active projects", value: projectCount.toString(), tone: "info" },
  { label: "Pending tasks", value: "0", tone: "warning" },
  { label: "Outstanding invoices", value: "$0.00", tone: "danger" },
];

  const firstName = user.user_metadata?.name?.split(" ")[0] ?? "there";



  return (
    <main className="space-y-8">

      <header className="flex flex-col gap-6 rounded-[28px] border border-[#cfe1d8] bg-gradient-to-br from-white/70 to-[#f1faf7]/70 p-6 shadow-[0_22px_60px_rgba(15,23,42,0.04)] sm:p-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-[#0e5d53]">
            Overview
          </p>

          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.06em] text-slate-900 sm:text-5xl">
            Good evening, {firstName}
          </h1>

          <p className="mt-3 max-w-xl text-sm text-slate-600 sm:text-base">
            Here’s a quick view of your client work, delivery health, and what
            still needs attention.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            className="border border-[#cfe1d8] bg-[#f1faf7] text-[#0e5d53] hover:text-slate-900"
          >
            View reports
          </Button>

          <Button asChild>
            <Link href="/dashboard/clients">Add client</Link>
          </Button>
        </div>
      </header>

 

      <section className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-4">
        {summary.map((item, index) => {
          const icons = [
            Briefcase,
            FolderKanban,
            CheckSquare,
            DollarSign,
          ];

          const Icon = icons[index];

          return (
            <div
              key={item.label}
              className="rounded-[20px] border border-[#cfe1d8] bg-gradient-to-br from-white/70 to-[#f1faf7]/65 p-3.5 shadow-[0_18px_40px_rgba(15,23,42,0.03)] sm:rounded-[24px] sm:p-5"
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="max-w-[7rem] truncate text-xs text-[#0e5d53] sm:text-sm">
                  {item.label}
                </span>

                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#e5f3ef] text-[#0e5d53] sm:h-9 sm:w-9 sm:rounded-xl">
                  <Icon className="h-4 w-4" />
                </div>
              </div>

              <div className="text-2xl font-semibold tracking-[-0.05em] text-slate-900 sm:text-3xl">
                {item.value}
                
              </div>

              <div className="mt-2 flex items-center gap-2 text-[11px] text-[#0e5d53] sm:mt-3 sm:text-xs">
                <span className="inline-flex h-2 w-2 rounded-full bg-[#0e5d53]" />
                Updated today
              </div>
            </div>
          );
        })}
      </section>



      <section className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
    

        <div className="rounded-[28px] border border-[#cfe1d8] bg-gradient-to-br from-white/70 to-[#f1faf7]/70 p-5 shadow-[0_18px_40px_rgba(15,23,42,0.03)] sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                Recent clients
              </h2>

              <p className="mt-1 text-sm text-slate-600">
                Clients in {organization.name}
              </p>
            </div>

            <Link
              href="/dashboard/clients"
              className="inline-flex items-center gap-1 text-sm font-medium text-[#0e5d53]"
            >
              View all
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Client loading/error state */}

          {clientError ? (
            <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {clientError}
            </div>
          ) : clientCount === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-[#cfe1d8] bg-[#e5f3f0] p-8 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#e5f3ef] text-[#0e5d53]">
                <Briefcase className="h-5 w-5" />
              </div>

              <h3 className="text-lg font-semibold text-slate-900">
                No clients yet
              </h3>

              <p className="mt-2 text-sm text-slate-600">
                Add your first client to start building your pipeline.
              </p>

              <Button asChild className="mt-5">
                <Link href="/dashboard/clients">
                  Add your first client
                </Link>
              </Button>
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              {clients?.map((client) => (
                <div
                  key={client.id}
                  className="flex flex-col gap-2 rounded-2xl border border-[#cfe1d8] bg-[#e5f3f0] px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">
                      {client.name}
                    </p>

                    <p className="truncate text-sm text-[#0e5d53]">
                      {client.company || "Independent"}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 text-xs text-[#0e5d53] sm:block sm:text-right sm:text-sm">
                    <p className="truncate">{client.email || "No email"}</p>

                    <p className="mt-1">
                      {client.created_at
                        ? new Date(client.created_at).toLocaleDateString()
                        : "No date"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

   

        <div className="rounded-[28px] border border-[#cfe1d8] bg-gradient-to-br from-white/70 to-[#f1faf7]/70 p-5 shadow-[0_18px_40px_rgba(15,23,42,0.03)] sm:p-6">
          <h2 className="text-xl font-semibold text-slate-900">
            Quick actions
          </h2>

          <div className="mt-5 space-y-3">
            {[
              { label: "Create project", tone: "default" },
              { label: "Add task", tone: "info" },
              { label: "Send invoice", tone: "warning" },
            ].map((item) => (
              <button
                key={item.label}
                className="flex w-full items-center justify-between rounded-2xl border border-[#cfe1d8] bg-[#e5f3f0] px-4 py-3 text-left transition-colors hover:border-[#bfddd2]"
              >
                <span className="font-medium text-slate-900">
                  {item.label}
                </span>

                <Badge
                  variant={
                    item.tone as "default" | "info" | "warning"
                  }
                >
                  {item.tone === "default"
                    ? "New"
                    : item.tone === "info"
                      ? "Now"
                      : "Draft"}
                </Badge>
              </button>
            ))}
          </div>

          {/* Momentum */}

          <div className="mt-6 rounded-2xl border border-[#bfddd2] bg-[#f1faf7] p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-[#0e5d53]">
              <Zap className="h-4 w-4" />
              Momentum
            </div>

            <p className="mt-2 text-sm text-slate-600">
              Your team is tracking steadily. Two tasks are due this week.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}