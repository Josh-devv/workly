"use client";

import { useState } from "react";
import { getGooglePickerSession } from "@/app/actions/video-workflow";

type PickerResponse = {
  [key: string]: unknown;
};

type PickerBuilder = {
  addView: (view: string) => PickerBuilder;
  setOAuthToken: (token: string) => PickerBuilder;
  setDeveloperKey: (key: string) => PickerBuilder;
  setAppId: (projectNumber: string) => PickerBuilder;
  setCallback: (callback: (response: PickerResponse) => void) => PickerBuilder;
  build: () => { setVisible: (visible: boolean) => void };
};

declare global {
  interface Window {
    gapi?: {
      load: (library: string, callback: () => void) => void;
    };
    google?: {
      picker: {
        PickerBuilder: new () => PickerBuilder;
        ViewId: { VIDEOS: string };
        Action: { PICKED: string };
        Response: { ACTION: string; DOCUMENTS: string };
        Document: { ID: string; NAME: string; URL: string };
      };
    };
  }
}

function loadScript(id: string, src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.getElementById(id) as HTMLScriptElement | null;
    if (existing?.dataset.loaded === "true") {
      resolve();
      return;
    }

    const script = existing ?? document.createElement("script");
    script.id = id;
    script.src = src;
    script.async = true;
    script.defer = true;
    script.addEventListener(
      "load",
      () => {
        script.dataset.loaded = "true";
        resolve();
      },
      { once: true },
    );
    script.addEventListener(
      "error",
      () => reject(new Error("Google Drive Picker failed to load.")),
      { once: true },
    );
    if (!existing) {
      document.head.appendChild(script);
    }
  });
}

export function GoogleDrivePickerButton({
  organizationId,
  onSelect,
}: {
  organizationId: string;
  onSelect: (file: { id: string; name: string; url: string }) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function openPicker() {
    setPending(true);
    setError("");

    try {
      const session = await getGooglePickerSession(organizationId);
      await loadScript("google-api-loader", "https://apis.google.com/js/api.js");
      if (!window.gapi) {
        throw new Error("Google API Loader did not initialize.");
      }

      await new Promise<void>((resolve) => {
        window.gapi?.load("picker", resolve);
      });

      const picker = window.google?.picker;
      if (!picker) {
        throw new Error("Google Drive Picker did not initialize.");
      }

      const dialog = new picker.PickerBuilder()
        .addView(picker.ViewId.VIDEOS)
        .setOAuthToken(session.accessToken)
        .setDeveloperKey(session.developerKey)
        .setAppId(session.projectNumber)
        .setCallback((response) => {
          if (response[picker.Response.ACTION] !== picker.Action.PICKED) {
            return;
          }

          const documents = response[picker.Response.DOCUMENTS];
          if (!Array.isArray(documents) || documents.length === 0) {
            setError("Google Picker returned no file.");
            return;
          }
          const document = documents[0];
          if (!document || typeof document !== "object") {
            setError("Google Picker returned an invalid file.");
            return;
          }

          const selected = document as Record<string, unknown>;
          const id = selected[picker.Document.ID];
          const name = selected[picker.Document.NAME];
          const url = selected[picker.Document.URL];
          if (typeof id !== "string" || typeof name !== "string" || typeof url !== "string") {
            setError("Google Picker returned incomplete file details.");
            return;
          }

          onSelect({ id, name, url });
        })
        .build();
      dialog.setVisible(true);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to open Google Drive Picker.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={openPicker}
        disabled={pending}
        className="rounded-xl border border-[#b8d7cd] bg-[#f1faf7] px-3 py-2 text-sm font-medium text-[#0e5d53] disabled:opacity-50"
      >
        {pending ? "Opening Drive..." : "Choose from Google Drive"}
      </button>
      {error ? <p role="alert" className="mt-2 text-xs text-red-700">{error}</p> : null}
    </div>
  );
}
