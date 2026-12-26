import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { currentUser } from "@/lib/auth";

export default async function LoginPage() {
  if (await currentUser()) redirect("/dashboard");
  return <div className="auth-wrap"><AuthForm mode="in" /></div>;
}
