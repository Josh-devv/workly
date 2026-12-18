"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { publishClientProjectUpdate } from "@/app/actions/video-workflow";

type ProjectOption = {
  id: string;
  name: string;
  clientName: string;
};

export function ProjectUpdateForm({
  projects,
}: {
  projects: ProjectOption[];
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [pending, setPending] = useState(false);

  async function publishUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError("");
    setSuccess("");
    setPending(true);

    try {
      await publishClientProjectUpdate(String(formData.get("projectId") ?? ""), {
        title: String(formData.get("title") ?? ""),
        body: String(formData.get("body") ?? ""),
      });
      form.reset();
      setSuccess("Update published in the client portal.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to publish update.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="rounded-[28px] border border-[#cfe1d8] bg-white/80 p-6">
      <h2 className="text-xl font-semibold text-slate-900">Publish a project update</h2>
      <p className="mt-2 text-sm text-slate-600">
        Only updates you publish here are shown to the client. Internal tasks and notes stay private.
      </p>
      <form onSubmit={publishUpdate} className="mt-5 grid gap-4 md:grid-cols-2">
        <label className="block space-y-2 text-sm font-medium text-slate-700">
          Project
          <select
            name="projectId"
            required
            defaultValue=""
            className="w-full rounded-2xl border border-[#cfe1d8] bg-[#f7faf8] px-4 py-3 font-normal"
          >
            <option value="" disabled>Select a project</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name} · {project.clientName}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-2 text-sm font-medium text-slate-700">
          Update title
          <input
            name="title"
            required
            maxLength={160}
            className="w-full rounded-2xl border border-[#cfe1d8] bg-[#f7faf8] px-4 py-3 font-normal"
          />
        </label>
        <label className="block space-y-2 text-sm font-medium text-slate-700 md:col-span-2">
          Message for the client
          <textarea
            name="body"
            required
            maxLength={4000}
            rows={4}
            className="w-full resize-y rounded-2xl border border-[#cfe1d8] bg-[#f7faf8] px-4 py-3 font-normal"
          />
        </label>
        {error ? <p role="alert" className="text-sm text-red-700 md:col-span-2">{error}</p> : null}
        {success ? <p role="status" className="text-sm text-[#0e5d53] md:col-span-2">{success}</p> : null}
        <button
          type="submit"
          disabled={pending || projects.length === 0}
          className="rounded-full bg-[#0e5d53] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50 md:col-span-2"
        >
          {pending ? "Publishing..." : "Publish update"}
        </button>
        {projects.length === 0 ? (
          <p className="text-sm text-amber-700 md:col-span-2">
            Create a project before publishing a client update.
          </p>
        ) : null}
      </form>
    </section>
  );
}
