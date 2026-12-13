"use client";

import Link from "next/link";
import { useState } from "react";
import { AccountField, ComingSoon, accountButtonClass } from "@/components/account-field";
import { SignIn, fieldErrors } from "@/lib/accounts";

/**
 * Sign In form. Checks what's typed, then says accounts are coming soon.
 * Nothing is sent anywhere and the page doesn't change.
 */
export function SignInForm() {
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);

  function update(key: keyof typeof values, value: string) {
    setValues({ ...values, [key]: value });
    setErrors({ ...errors, [key]: "" });
    setDone(false);
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = SignIn.safeParse(values);
    setErrors(parsed.success ? {} : fieldErrors(parsed.error));
    setDone(parsed.success);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <AccountField id="email" label="Email id" type="email" autoComplete="email"
        placeholder="e.g. asha.k@gmail.com" value={values.email}
        onChange={(v) => update("email", v)} error={errors.email} />
      <AccountField id="password" label="Password" type="password" autoComplete="current-password"
        value={values.password} onChange={(v) => update("password", v)} error={errors.password} />
      <button type="submit" className={accountButtonClass}>Sign In</button>
      {done && (
        <ComingSoon>
          ✅ Looks good! Sign-in isn&apos;t switched on yet: accounts are coming soon.
        </ComingSoon>
      )}
      <p className="text-center text-sm text-slate-600">
        New here?{" "}
        <Link href="/signup" className="font-medium text-orange-700 underline">Create Account</Link>
      </p>
    </form>
  );
}
