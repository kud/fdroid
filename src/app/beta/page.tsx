import type { Metadata } from "next";
import { RepoCatalog } from "@/components/RepoCatalog";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Beta channel",
  description:
    "Preview builds (-dev) and stable releases for Beans on Toast Android apps via a separate F-Droid repository.",
};

export default async function BetaPage() {
  return <RepoCatalog channel="beta" />;
}
