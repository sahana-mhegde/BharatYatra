import { z } from "zod";

/**
 * Rules for the Sign In and Create Account forms.
 * Accounts aren't real yet: these only check what's typed; nothing is
 * sent to the server or stored.
 */

export const NAME_MAX = 20;
export const PASSWORD_MIN = 8;

export const Email = z
  .string()
  .trim()
  .min(1, "Enter your email id.")
  .regex(/^[A-Za-z0-9@._+-]+$/, "Use only letters, numbers and @ . _ - +.")
  .regex(/^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/, "Enter an email like name@example.com.");

export const Password = z
  .string()
  .min(1, "Enter your password.")
  .regex(/^[A-Za-z0-9!@#$%^&*_.-]+$/, "Use only letters, numbers and ! @ # $ % ^ & * _ - .")
  .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`)
  .regex(/[A-Za-z]/, "Include at least one letter.")
  .regex(/[0-9]/, "Include at least one number.");

function name(label: string) {
  return z
    .string()
    .trim()
    .min(1, `Enter your ${label}.`)
    .max(NAME_MAX, `Keep it to ${NAME_MAX} characters or fewer.`)
    .regex(/^[A-Za-z][A-Za-z '-]*$/, "Use letters, spaces, hyphens and apostrophes only.");
}

export const SignIn = z.object({ email: Email, password: Password });
export type SignIn = z.infer<typeof SignIn>;

export const CreateAccount = z
  .object({
    firstName: name("first name"),
    lastName: name("last name"),
    email: Email,
    password: Password,
    confirmPassword: z.string().min(1, "Re-enter your password."),
  })
  .refine((v) => v.confirmPassword === v.password, {
    path: ["confirmPassword"],
    message: "Passwords don't match.",
  });
export type CreateAccount = z.infer<typeof CreateAccount>;

/** First error message per field, for showing under each box. */
export function fieldErrors(error: z.ZodError) {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0]);
    errors[key] ??= issue.message;
  }
  return errors;
}
