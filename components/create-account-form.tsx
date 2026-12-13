"use client";

import Link from "next/link";
import { useState } from "react";
import { AccountField, ComingSoon, accountButtonClass } from "@/components/account-field";
import { CreateAccount, NAME_MAX, PASSWORD_MIN, fieldErrors } from "@/lib/accounts";

const EMPTY = { firstName: "", lastName: "", email: "", password: "", confirmPassword: "" };

/**
 * Create Account form. Checks what's typed, then says accounts are coming
 * soon. Nothing is sent anywhere or saved, and the page doesn't change.
 */
export function CreateAccountForm() {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);

  function update(key: keyof typeof EMPTY, value: string) {
    setValues({ ...values, [key]: value });
    setErrors({ ...errors, [key]: "" });
    setDone(false);
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = CreateAccount.safeParse(values);
    setErrors(parsed.success ? {} : fieldErrors(parsed.error));
    setDone(parsed.success);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <AccountField id="firstName" label={`First Name (max ${NAME_MAX})`} autoComplete="given-name"
          maxLength={NAME_MAX} placeholder="e.g. Asha" value={values.firstName}
          onChange={(v) => update("firstName", v)} error={errors.firstName} />
        <AccountField id="lastName" label={`Last Name (max ${NAME_MAX})`} autoComplete="family-name"
          maxLength={NAME_MAX} placeholder="e.g. D'Souza" value={values.lastName}
          onChange={(v) => update("lastName", v)} error={errors.lastName} />
      </div>
      <AccountField id="email" label="Email ID" type="email" autoComplete="email"
        placeholder="e.g. asha.k@gmail.com" value={values.email}
        onChange={(v) => update("email", v)} error={errors.email} />
      <AccountField id="password" label="Password" type="password" autoComplete="new-password"
        value={values.password} onChange={(v) => update("password", v)} error={errors.password} />
      <p className="-mt-2 text-xs text-slate-500">
        At least {PASSWORD_MIN} characters, with a letter and a number. Symbols ! @ # $ % ^ &amp; * _ - . are allowed.
      </p>
      <AccountField id="confirmPassword" label="Re-enter Password" type="password" autoComplete="new-password"
        value={values.confirmPassword} onChange={(v) => update("confirmPassword", v)}
        error={errors.confirmPassword} />
      <button type="submit" className={accountButtonClass}>Create Account</button>
      {done && (
        <ComingSoon>
          ✅ Looks good! Account creation is coming soon. Your details weren&apos;t saved.
        </ComingSoon>
      )}
      <p className="text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-orange-700 underline">Sign In</Link>
      </p>
    </form>
  );
}
