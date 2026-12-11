import { SiteHeader } from '@/components/site-header';

/** Log in and sign up: no Log out, so these pages make no session request. */
export default function AuthLayout({ children }: LayoutProps<'/'>) {
  return (
    <>
      <SiteHeader />
      {children}
    </>
  );
}
