import type { Metadata } from "next";
import DemoExperience from "./demo-experience";

export const metadata: Metadata = {
  title: "Workly agency demo",
  description: "Explore a sample agency workflow in Workly.",
};

export default function DemoPage() {
  return <DemoExperience />;
}
