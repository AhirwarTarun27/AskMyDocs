'use client';

import { AuthForm } from '@/components/auth-form';
import { Field } from '@/components/field';
import { authClient } from '@/lib/auth-client';

export default function LoginPage() {
  async function logIn(fields: FormData) {
    const { error } = await authClient.signIn.email({
      email: String(fields.get('email')),
      password: String(fields.get('password')),
    });
    return error ? (error.message ?? 'Log in failed. Check your email and password.') : null;
  }

  return (
    <AuthForm
      title="Log in"
      submitLabel="Log in"
      onSubmit={logIn}
      footer={{ text: 'New here?', linkLabel: 'Sign up', href: '/signup' }}
    >
      <Field label="Email" name="email" type="email" autoComplete="email" />
      <Field label="Password" name="password" type="password" autoComplete="current-password" />
    </AuthForm>
  );
}
