import type { Metadata } from "next";
import { Studio } from "@/components/studio/Studio";

export const metadata: Metadata = {
  title: "Studio",
  robots: { index: false },
};

export default function EditorPage() {
  return <Studio />;
}
