import { RepoCatalog } from "@/components/RepoCatalog";

export const dynamic = "force-static";

export default async function HomePage() {
  return <RepoCatalog channel="stable" />;
}
