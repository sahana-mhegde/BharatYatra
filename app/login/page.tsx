import { AccountPage } from "@/components/account-page";
import { SignInForm } from "@/components/sign-in-form";

export const metadata = { title: "Sign In · India Trip Planner" };

export default function LoginPage() {
  return (
    <AccountPage icon="🔑" title="Sign In" intro="Welcome back! Accounts are coming soon.">
      <SignInForm />
    </AccountPage>
  );
}
