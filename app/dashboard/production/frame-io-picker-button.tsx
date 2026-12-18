"use client";

import { useState } from "react";
import {
  getFrameIoChildren,
  getFrameIoProjects,
} from "@/app/actions/video-workflow";
import type {
  FrameIoChild,
  FrameIoProject,
} from "@/app/lib/api/video-workflow";

type FolderPath = { id: string; name: string };

export function FrameIoPickerButton({
  organizationId,
  onSelect,
}: {
  organizationId: string;
  onSelect: (file: { id: string; name: string; url: string }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [projects, setProjects] = useState<FrameIoProject[]>([]);
  const [children, setChildren] = useState<FrameIoChild[]>([]);
  const [path, setPath] = useState<FolderPath[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function openBrowser() {
    setOpen(true);
    setPending(true);
    setError("");
    try {
      setProjects(await getFrameIoProjects(organizationId));
      setChildren([]);
      setPath([]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load Frame.io projects.");
    } finally {
      setPending(false);
    }
  }

  async function openFolder(folder: FolderPath) {
    setPending(true);
    setError("");
    try {
      const folderChildren = await getFrameIoChildren(organizationId, folder.id);
      setChildren(folderChildren);
      setPath((current) => [...current, folder]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load this Frame.io folder.");
    } finally {
      setPending(false);
    }
  }

  async function navigateTo(index: number) {
    if (index < 0) {
      setPath([]);
      setChildren([]);
      return;
    }

    const nextPath = path.slice(0, index + 1);
    const folder = nextPath[nextPath.length - 1];
    setPending(true);
    setError("");
    try {
      const folderChildren = await getFrameIoChildren(organizationId, folder.id);
      setPath(nextPath);
      setChildren(folderChildren);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load this Frame.io folder.");
    } finally {
      setPending(false);
    }
  }

  function chooseFile(file: FrameIoChild) {
    if (!file.viewUrl) {
      setError("Frame.io did not provide a review URL for this file.");
      return;
    }
    onSelect({ id: file.id, name: file.name, url: file.viewUrl });
    setOpen(false);
  }

  return (
    <div>
      <button
        type="button"
        onClick={openBrowser}
        disabled={pending}
        className="rounded-xl border border-[#b8d7cd] bg-[#f1faf7] px-3 py-2 text-sm font-medium text-[#0e5d53] disabled:opacity-50"
      >
        {pending ? "Loading Frame.io..." : "Browse Frame.io"}
      </button>
      {open ? (
        <div className="mt-3 rounded-xl border border-[#cfe1d8] bg-white p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-800">Frame.io media</p>
            <button type="button" onClick={() => setOpen(false)} className="text-xs text-slate-500 underline">Close</button>
          </div>
          <nav aria-label="Frame.io folder path" className="mt-2 flex flex-wrap gap-1 text-xs">
            <button type="button" onClick={() => navigateTo(-1)} className="text-[#0e5d53] underline">Projects</button>
            {path.map((folder, index) => (
              <span key={folder.id} className="flex gap-1">
                <span className="text-slate-400">/</span>
                <button type="button" onClick={() => navigateTo(index)} className="text-[#0e5d53] underline">{folder.name}</button>
              </span>
            ))}
          </nav>
          {pending ? <p className="mt-3 text-sm text-slate-500">Loading…</p> : null}
          {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
          {!path.length ? (
            <div className="mt-3 max-h-56 space-y-1 overflow-y-auto">
              {projects.map((project) => (
                <button key={project.id} type="button" onClick={() => openFolder({ id: project.rootFolderId, name: project.name })} className="block w-full rounded-lg px-2 py-2 text-left text-sm text-slate-700 hover:bg-[#f1faf7]">
                  {project.name}
                </button>
              ))}
              {!pending && projects.length === 0 && !error ? <p className="px-2 py-2 text-sm text-slate-500">No Frame.io projects found.</p> : null}
            </div>
          ) : (
            <div className="mt-3 max-h-56 space-y-1 overflow-y-auto">
              {children.map((child) => {
                const isFolder = child.type === "folder";
                const isVideo = child.type === "file" && (
                  child.mediaType?.toLowerCase().startsWith("video") ||
                  /\.(mp4|mov|m4v|mkv|webm|avi|mxf)$/i.test(child.name)
                );
                if (!isFolder && !isVideo) {
                  return null;
                }
                return (
                  <button
                    key={child.id}
                    type="button"
                    disabled={pending}
                    onClick={() => isFolder
                      ? openFolder({ id: child.id, name: child.name })
                      : chooseFile(child)}
                    className="block w-full rounded-lg px-2 py-2 text-left text-sm text-slate-700 hover:bg-[#f1faf7] disabled:opacity-50"
                  >
                    {isFolder ? "Folder · " : "Video · "}{child.name}
                  </button>
                );
              })}
              {!pending && children.length === 0 && !error ? <p className="px-2 py-2 text-sm text-slate-500">This folder is empty.</p> : null}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
