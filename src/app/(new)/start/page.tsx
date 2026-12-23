import { redirect } from "next/navigation";
import { nextQuestion } from "@/lib/server/way-in";
import { paths } from "@/new/routes";

// First run, from wherever they left it, on any phone (docs/PLAN-front-door.md part 2): the first of its questions not answered yet, or Home
// when they all are. The answers are the account's own (its name, its shows, its couches), so nothing is kept to know it.
export default async function StartIndex() {
  const at = await nextQuestion();
  redirect(at ? paths.start(at) : paths.home);
}
