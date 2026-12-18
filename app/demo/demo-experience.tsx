"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Film,
  LockKeyhole,
  MessageSquareText,
  Users,
} from "lucide-react";

type DemoRole = "owner" | "admin" | "member" | "client";
type DemoView =
  | "overview"
  | "projects"
  | "tasks"
  | "production"
  | "time"
  | "portal"
  | "guide"
  | "access";

const personas: {
  id: DemoRole;
  name: string;
  title: string;
  initials: string;
  summary: string;
}[] = [
  {
    id: "owner",
    name: "Alex Morgan",
    title: "Agency owner",
    initials: "AM",
    summary: "Oversees the workspace, clients, projects, team, and delivery.",
  },
  {
    id: "admin",
    name: "Jordan Lee",
    title: "Production admin",
    initials: "JL",
    summary: "Coordinates production and publishes client-facing updates.",
  },
  {
    id: "member",
    name: "Maya Chen",
    title: "Editor · team member",
    initials: "MC",
    summary: "Works on assigned tasks and video deliverables.",
  },
  {
    id: "client",
    name: "Avery Brooks",
    title: "Client",
    initials: "AB",
    summary: "Checks published project updates and reviews shared video.",
  },
];

const projects = [
  {
    name: "Autumn brand launch",
    client: "Solstice Coffee",
    lead: "Alex Morgan",
    status: "In progress",
    progress: 68,
  },
  {
    name: "Social video series",
    client: "Riverstone Fitness",
    lead: "Jordan Lee",
    status: "In progress",
    progress: 42,
  },
  {
    name: "Website refresh",
    client: "Cedar & Finch",
    lead: "Alex Morgan",
    status: "Planning",
    progress: 18,
  },
];

const tasks = [
  {
    title: "Collect product footage",
    project: "Autumn brand launch",
    assignee: "Maya Chen",
    due: "Oct 21",
    status: "In progress",
  },
  {
    title: "Review first edit internally",
    project: "Autumn brand launch",
    assignee: "Jordan Lee",
    due: "Oct 22",
    status: "To do",
  },
  {
    title: "Prepare social captions",
    project: "Social video series",
    assignee: "Maya Chen",
    due: "Oct 24",
    status: "To do",
  },
  {
    title: "Confirm launch date",
    project: "Website refresh",
    assignee: "Alex Morgan",
    due: "Oct 25",
    status: "Completed",
  },
];

const deliverables = [
  {
    title: "Autumn launch film · 30 sec",
    project: "Autumn brand launch",
    editor: "Maya Chen",
    stage: "Internal review",
    due: "Oct 22",
    internalNote: "First cut is ready. Checking pacing and brand colors.",
  },
  {
    title: "Trainer introduction · 15 sec",
    project: "Social video series",
    editor: "Maya Chen",
    stage: "Approved",
    due: "Oct 24",
    internalNote: "Revision 2 was approved internally and is ready to be marked delivered.",
  },
];

const navigation: Record<DemoRole, { id: DemoView; label: string }[]> = {
  owner: [
    { id: "overview", label: "Dashboard" },
    { id: "projects", label: "Projects" },
    { id: "tasks", label: "Tasks" },
    { id: "production", label: "Production" },
    { id: "time", label: "Time tracking" },
    { id: "guide", label: "How it works" },
    { id: "access", label: "Access guide" },
  ],
  admin: [
    { id: "overview", label: "Dashboard" },
    { id: "tasks", label: "My tasks" },
    { id: "production", label: "Production" },
    { id: "time", label: "Time tracking" },
    { id: "guide", label: "How it works" },
    { id: "access", label: "Access guide" },
  ],
  member: [
    { id: "overview", label: "Dashboard" },
    { id: "tasks", label: "My tasks" },
    { id: "production", label: "My production work" },
    { id: "time", label: "Time tracking" },
    { id: "guide", label: "How it works" },
    { id: "access", label: "Access guide" },
  ],
  client: [
    { id: "portal", label: "Client portal" },
    { id: "guide", label: "How it works" },
    { id: "access", label: "Access guide" },
  ],
};

const workflowSteps = [
  {
    title: "Set up the client and project",
    description:
      "The owner adds a client, then creates a project to hold the work and connect it to that client.",
  },
  {
    title: "Assign team tasks",
    description:
      "Create smaller action items, add an owner and due date, and track their status on the Tasks page.",
  },
  {
    title: "Run video production",
    description:
      "Create a video deliverable under the project and assign an editor, deadline, and brief.",
  },
  {
    title: "Review internally",
    description:
      "The editor and managers use the Production pipeline and internal comments. This stays in Workly; it does not send an email or notify a separate reviewer.",
  },
  {
    title: "Deliver the approved cut",
    description:
      "An owner or admin marks the approved video delivered. Client video review is paused, so clients follow progress through published project updates.",
  },
  {
    title: "Publish a project update",
    description:
      "An owner or admin writes a separate update on the Production page. Only updates deliberately published there appear in the portal.",
  },
];

export default function DemoExperience() {
  const [role, setRole] = useState<DemoRole>("owner");
  const [view, setView] = useState<DemoView>("overview");
  const activePersona = personas.find((persona) => persona.id === role)!;

  function chooseRole(nextRole: DemoRole) {
    setRole(nextRole);
    setView(nextRole === "client" ? "portal" : "overview");
  }

  return (
    <main className="min-h-screen bg-[#f3f8f5] text-slate-900">
      <header className="border-b border-[#d8e6df] bg-white/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <Link href="/" className="flex items-center gap-3 font-semibold">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0e5d53] text-sm text-white">
              W
            </span>
            Workly <span className="font-normal text-slate-500">· Agency demo</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden rounded-full bg-[#e8f4ee] px-3 py-1.5 text-xs font-medium text-[#0e5d53] sm:inline-flex">
              Fictional sample · read-only
            </span>
            <Link href="/" className="text-sm font-medium text-slate-600 hover:text-slate-900">
              <span className="inline-flex items-center gap-1">
                <ArrowLeft className="h-4 w-4" /> Back
              </span>
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-12">
        <section className="rounded-[30px] border border-[#d5e5dc] bg-white p-6 shadow-sm sm:p-9">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0e5d53]">
            Interactive walkthrough
          </p>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-5">
            <div>
              <h1 className="text-3xl font-semibold tracking-[-0.06em] sm:text-4xl">
                See how an agency runs in Workly
              </h1>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600 sm:text-base">
                Follow a sample agency from client and project setup through team tasks,
                internal video review, and client updates. Switch personas to see what each role uses.
              </p>
            </div>
            <span className="rounded-full border border-[#d8e6df] bg-[#f7faf8] px-3 py-2 text-xs text-slate-600">
              No sign-in · no data saved · no messages sent
            </span>
          </div>

          <div className="mt-7">
            <p className="mb-3 text-sm font-semibold text-slate-700">Choose a demo persona</p>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {personas.map((persona) => (
                <button
                  key={persona.id}
                  type="button"
                  aria-pressed={role === persona.id}
                  onClick={() => chooseRole(persona.id)}
                  className={`rounded-2xl border p-4 text-left transition ${
                    role === persona.id
                      ? "border-[#0e5d53] bg-[#edf7f1] ring-2 ring-[#c6e4d4]"
                      : "border-[#dfeae4] bg-white hover:bg-[#f7faf8]"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#dff1e7] text-xs font-semibold text-[#0e5d53]">
                      {persona.initials}
                    </span>
                    <span>
                      <span className="block font-semibold">{persona.name}</span>
                      <span className="mt-0.5 block text-xs text-slate-500">{persona.title}</span>
                    </span>
                  </span>
                  <span className="mt-3 block text-xs leading-5 text-slate-600">
                    {persona.summary}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-6 overflow-hidden rounded-[30px] border border-[#d5e5dc] bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e4eee8] p-5 sm:px-7">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#dff1e7] text-sm font-semibold text-[#0e5d53]">
                {activePersona.initials}
              </span>
              <div>
                <p className="font-semibold">{activePersona.name}</p>
                <p className="text-xs text-slate-500">{activePersona.title} · Northstar Creative</p>
              </div>
            </div>
            <span className="rounded-full bg-[#f1faf5] px-3 py-1.5 text-xs font-medium text-[#0e5d53]">
              Sample workspace
            </span>
          </div>

          <nav aria-label="Demo pages" className="flex gap-2 overflow-x-auto border-b border-[#e4eee8] px-4 py-3 sm:px-7">
            {navigation[role].map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={view === item.id}
                onClick={() => setView(item.id)}
                className={`shrink-0 rounded-full px-3 py-2 text-sm font-medium transition ${
                  view === item.id
                    ? "bg-[#0e5d53] text-white"
                    : "text-slate-600 hover:bg-[#f1f7f3]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="min-h-[420px] p-5 sm:p-7">
            {view === "overview" ? <Overview role={role} persona={activePersona.name} /> : null}
            {view === "projects" ? <ProjectsView role={role} /> : null}
            {view === "tasks" ? <TasksView role={role} persona={activePersona.name} /> : null}
            {view === "production" ? <ProductionView role={role} /> : null}
            {view === "time" ? <TimeTrackingView /> : null}
            {view === "portal" ? <ClientPortalView /> : null}
            {view === "guide" ? <WorkflowGuide /> : null}
            {view === "access" ? <AccessGuide /> : null}
          </div>
        </section>
      </div>
    </main>
  );
}

function Overview({ role, persona }: { role: DemoRole; persona: string }) {
  const assignedTasks = tasks.filter((task) => task.assignee === persona);
  const assignedVideos = deliverables.filter((item) => item.editor === persona);
  const stats =
    role === "member"
      ? [
          { label: "My open tasks", value: String(assignedTasks.filter((task) => task.status !== "Completed").length) },
          { label: "My video edits", value: String(assignedVideos.length) },
          { label: "Due this week", value: "2" },
        ]
      : role === "client"
        ? [
            { label: "My projects", value: "1" },
            { label: "Published updates", value: "1" },
            { label: "Video to review", value: "1" },
          ]
        : [
            { label: "Active projects", value: String(projects.length) },
            { label: "Open tasks", value: "3" },
            { label: "Video deliverables", value: String(deliverables.length) },
          ];

  return (
    <div>
      <PageHeading
        eyebrow={role === "member" ? "My workspace" : "Agency overview"}
        title={role === "member" ? `Welcome, ${persona.split(" ")[0]}` : "A clear view of the work"}
        description={
          role === "member"
            ? "Your dashboard is the shared workspace, focused here on the tasks and edits assigned to you."
            : "Clients, projects, team actions, and video delivery stay connected to the same agency workspace."
        }
      />
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-[#e0ebe5] bg-[#f8fbf9] p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{stat.label}</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{stat.value}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#e0ebe5] p-5">
          <div className="flex items-center gap-2 font-semibold">
            <BriefcaseBusiness className="h-4 w-4 text-[#0e5d53]" /> One project, connected work
          </div>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            A project belongs to a client. Team tasks and production deliverables sit under that project,
            so everyone can see which client the work supports.
          </p>
        </div>
        <div className="rounded-2xl border border-[#e0ebe5] p-5">
          <div className="flex items-center gap-2 font-semibold">
            <Users className="h-4 w-4 text-[#0e5d53]" /> Shared workspace, role-based work
          </div>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Team members sign into the agency workspace. They don’t have a separate organization;
            tasks and production work are narrowed by assignment. Clients use a separate portal.
          </p>
        </div>
      </div>
      {role === "admin" ? (
        <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-900">
          Current access note: admins can manage projects, tasks, production, invites, and client
          updates, just like owners.
        </p>
      ) : null}
    </div>
  );
}

function ProjectsView({ role }: { role: DemoRole }) {
  if (role !== "owner" && role !== "admin") {
    return (
      <AccessNotice>
        In the current app, the Projects page is available to owners and admins. Team members work
        from the tasks and video deliverables assigned to them elsewhere in the workspace.
      </AccessNotice>
    );
  }

  return (
    <div>
      <PageHeading
        eyebrow="Projects"
        title="Client campaigns and delivery"
        description="Projects are the containers that connect a client to its tasks and production work."
      />
      <div className="mt-5 grid gap-3 lg:grid-cols-2">
        {projects.map((project) => (
          <article key={project.name} className="rounded-2xl border border-[#e0ebe5] bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">{project.name}</h3>
                <p className="mt-1 text-sm text-slate-500">{project.client} · Lead: {project.lead}</p>
              </div>
              <span className="rounded-full bg-[#edf7f1] px-3 py-1 text-xs font-medium text-[#0e5d53]">
                {project.status}
              </span>
            </div>
            <div className="mt-5 flex items-center justify-between text-xs text-slate-500">
              <span>Example progress</span><span>{project.progress}%</span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-[#e8f0ec]">
              <div className="h-full rounded-full bg-[#0e5d53]" style={{ width: `${project.progress}%` }} />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function TasksView({ role, persona }: { role: DemoRole; persona: string }) {
  const visibleTasks = role === "owner" ? tasks : tasks.filter((task) => task.assignee === persona);
  return (
    <div>
      <PageHeading
        eyebrow="Tasks"
        title={role === "owner" ? "Team task list" : "Tasks assigned to you"}
        description="Tasks are everyday actions with an owner, a due date, and a status—not the video review workflow."
      />
      <div className="mt-5 overflow-hidden rounded-2xl border border-[#e0ebe5]">
        {visibleTasks.length > 0 ? visibleTasks.map((task) => (
          <div key={task.title} className="grid gap-2 border-b border-[#e8f0ec] p-4 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_8rem_7rem] sm:items-center">
            <div>
              <p className="font-medium">{task.title}</p>
              <p className="mt-1 text-xs text-slate-500">{task.project} · {task.assignee}</p>
            </div>
            <span className="text-sm text-slate-600">{task.status}</span>
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <CalendarDays className="h-3.5 w-3.5" /> Due {task.due}
            </span>
          </div>
        )) : (
          <p className="p-5 text-sm text-slate-600">No sample tasks are assigned to this persona.</p>
        )}
      </div>
      <p className="mt-4 text-xs leading-5 text-slate-500">
        In the live app, owners and admins create and assign tasks; team members see their assigned tasks and update status.
      </p>
    </div>
  );
}

function ProductionView({ role }: { role: DemoRole }) {
  const visibleDeliverables =
    role === "member" ? deliverables.filter((item) => item.editor === "Maya Chen") : deliverables;
  return (
    <div>
      <PageHeading
        eyebrow="Production"
        title="Video delivery, review by review"
        description="Production is for video deliverables: editor, brief, revision history, internal review, and client approval."
      />
      <div className="mt-5 space-y-4">
        {visibleDeliverables.map((item) => (
          <article key={item.title} className="rounded-2xl border border-[#e0ebe5] p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-[#0e5d53]">{item.project}</p>
                <h3 className="mt-1 font-semibold">{item.title}</h3>
                <p className="mt-1 text-xs text-slate-500">Editor: {item.editor} · Due {item.due}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                item.stage === "Internal review" ? "bg-amber-50 text-amber-800" : "bg-[#edf7f1] text-[#0e5d53]"
              }`}>
                {item.stage}
              </span>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-6">
              {["Brief", "Editing", "Internal review", "Revisions", "Approved", "Delivered"].map((stage) => (
                <span key={stage} className={`rounded-lg px-2 py-2 text-center text-xs ${
                  stage === item.stage ? "bg-[#0e5d53] font-semibold text-white" : "bg-[#f4f8f5] text-slate-500"
                }`}>
                  {stage}
                </span>
              ))}
            </div>
            <p className="mt-4 rounded-xl bg-[#f8fbf9] p-3 text-sm text-slate-600">
              <MessageSquareText className="mr-1 inline h-4 w-4 text-[#0e5d53]" />
              {item.stage === "Internal review" ? "Internal note: " : "Production note: "}
              {item.internalNote}
            </p>
          </article>
        ))}
      </div>
      <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
        Internal review is a team status and internal discussion; it is not sent to a client. Owners and
        admins approve a cut or request changes. Client video review is paused, so clients follow progress
        through published project updates.
      </div>
    </div>
  );
}

function TimeTrackingView() {
  return (
    <div>
      <PageHeading
        eyebrow="Time tracking"
        title="What this page does today"
        description="The current screen at /dashboard/time-tracking is a task deadline and status board."
      />
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-[#e0ebe5] p-5">
          <h3 className="flex items-center gap-2 font-semibold">
            <Clock3 className="h-4 w-4 text-[#0e5d53]" /> Available now
          </h3>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Filter tasks by overdue, due soon, or completed; filter by assignee; switch between list and calendar views.
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <h3 className="font-semibold text-amber-950">Hour logging UI is not wired up yet</h3>
          <p className="mt-2 text-sm leading-6 text-amber-900">
            The backend has time-entry support, but this page does not currently let the team start a timer or enter hours.
            It should be treated as task tracking until that UI is added.
          </p>
        </div>
      </div>
    </div>
  );
}

function ClientPortalView() {
  return (
    <div>
      <PageHeading
        eyebrow="Client portal"
        title="A separate view for the client"
        description="Clients don’t join the agency workspace. They sign in to see project updates published by the agency. Client video review is paused."
      />
      <div className="mt-5 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <article className="rounded-2xl border border-[#e0ebe5] p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#0e5d53]">Autumn brand launch</p>
          <h3 className="mt-2 text-lg font-semibold">Project update · Week two</h3>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            The first edit is complete and is going through our team review. We’ll share it here for your feedback when it’s ready.
          </p>
          <p className="mt-3 text-xs text-slate-400">Sample update · published by Jordan Lee</p>
        </article>
        <article className="rounded-2xl border border-[#cfe1d8] bg-[#f8fbf9] p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#0e5d53]">
            <Film className="h-4 w-4" /> Client video review paused
          </div>
          <h3 className="mt-3 font-semibold">Approvals stay inside the agency</h3>
          <p className="mt-1 text-sm text-slate-500">Riverstone Fitness · Social video series</p>
          <div className="mt-4 rounded-xl bg-white p-4 text-sm text-slate-600">
            Owners and admins approve cuts internally. Clients follow progress through published project updates.
          </div>
        </article>
      </div>
      <p className="mt-4 rounded-xl bg-[#f1faf5] p-4 text-sm text-[#245b44]">
        Only this client’s published updates appear here. Internal tasks, notes, and video reviews stay private.
      </p>
    </div>
  );
}

function WorkflowGuide() {
  return (
    <div>
      <PageHeading
        eyebrow="Agency playbook"
        title="A typical project, step by step"
        description="Use each page for the kind of work it owns; the Production pipeline complements Projects and Tasks rather than replacing them."
      />
      <ol className="mt-5 space-y-3">
        {workflowSteps.map((step, index) => (
          <li key={step.title} className="flex gap-4 rounded-2xl border border-[#e0ebe5] p-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e4f2e9] text-sm font-semibold text-[#0e5d53]">
              {index + 1}
            </span>
            <div>
              <h3 className="font-semibold">{step.title}</h3>
              <p className="mt-1 text-sm leading-6 text-slate-600">{step.description}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs leading-5 text-slate-500">
        This is a read-only walkthrough. It does not create records, invite users, or send messages.
      </p>
    </div>
  );
}

function AccessGuide() {
  const access = [
    {
      role: "Owner",
      summary: "Full workspace access: clients, projects, task assignment, production, settings, and team management.",
    },
    {
      role: "Admin",
      summary: "Can manage projects, tasks, production, invites, and client updates, just like owners.",
    },
    {
      role: "Team member",
      summary: "Works on assigned tasks and assigned video deliverables; can update production progress and add internal comments.",
    },
    {
      role: "Client",
      summary: "Uses the separate portal to read published project updates. Client video review is paused.",
    },
  ];

  return (
    <div>
      <PageHeading
        eyebrow="Who can see what"
        title="Role and access guide"
        description="Team members use the agency workspace with role- and assignment-based access. Clients have a separate portal."
      />
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {access.map((item) => (
          <article key={item.role} className="rounded-2xl border border-[#e0ebe5] p-5">
            <h3 className="flex items-center gap-2 font-semibold">
              {item.role === "Client" ? <LockKeyhole className="h-4 w-4 text-[#0e5d53]" /> : <Users className="h-4 w-4 text-[#0e5d53]" />}
              {item.role}
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">{item.summary}</p>
          </article>
        ))}
      </div>
      <div className="mt-4 rounded-xl bg-[#f8fbf9] p-4 text-sm leading-6 text-slate-600">
        <CheckCircle2 className="mr-1 inline h-4 w-4 text-[#0e5d53]" />
        This demo uses fictional personas only. It creates no login accounts and does not expose real agency data.
      </div>
    </div>
  );
}

function PageHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <header>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0e5d53]">{eyebrow}</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-[-0.04em]">{title}</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">{description}</p>
    </header>
  );
}

function AccessNotice({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-950">
      <LockKeyhole className="mr-1 inline h-4 w-4" />
      {children}
    </div>
  );
}
