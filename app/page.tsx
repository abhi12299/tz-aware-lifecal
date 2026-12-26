import { getSkyData } from "@/lib/astronomy/sky-data";
import { Home } from "./components/home";

/** Rebuilt in the background at most once an hour, to pick up new sky lists. */
export const revalidate = 3600;

export default async function Page() {
  return <Home sky={await getSkyData()} />;
}
