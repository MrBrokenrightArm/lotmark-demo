import { redirect } from "next/navigation";

export default function Home() {
  // Point of care is the hero flow; land there for the demo.
  redirect("/point-of-care");
}
