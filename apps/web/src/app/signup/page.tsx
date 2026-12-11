'use client';

import { AuthForm } from '@/components/auth-form';
import { Field } from '@/components/field';
import { authClient } from '@/lib/auth-client';

export default function SignupPage() {
  async function signUp(fields: FormData) {
    const { error } = await authClient.signUp.email({
      name: String(fields.get('name')),
      email: String(fields.get('email')),
      password: String(fields.get('password')),
    });
    return error ? (error.message ?? 'Sign up failed. Try again.') : null;
  }

  return (
    <AuthForm
      title="Sign up"
      submitLabel="Sign up"
      onSubmit={signUp}
      footer={{ text: 'Already signed up?', linkLabel: 'Log in', href: '/login' }}
    >
      <Field label="Name" name="name" autoComplete="name" />
      <Field label="Email" name="email" type="email" autoComplete="email" />
      <Field label="Password" name="password" type="password" autoComplete="new-password" />
    </AuthForm>
  );
}
