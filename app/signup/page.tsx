import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { currentUser } from "@/lib/auth";

export default async function SignupPage() {
  if (await currentUser()) redirect("/dashboard");
  return <div className="auth-wrap"><AuthForm mode="up" /></div>;
}
