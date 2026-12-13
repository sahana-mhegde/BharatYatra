import { AccountPage } from "@/components/account-page";
import { CreateAccountForm } from "@/components/create-account-form";

export const metadata = { title: "Create Account · India Trip Planner" };

export default function SignupPage() {
  return (
    <AccountPage icon="✨" title="Create Account" intro="Plan and keep your Bharat trips. Accounts are coming soon.">
      <CreateAccountForm />
    </AccountPage>
  );
}
