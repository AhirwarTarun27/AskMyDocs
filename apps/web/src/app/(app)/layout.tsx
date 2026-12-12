import { LogOutButton } from '@/components/log-out-button';
import { SiteHeader } from '@/components/site-header';

/** Pages for a signed-in User: the header adds Log out. */
export default function AppLayout({ children }: LayoutProps<'/'>) {
  return (
    <>
      <SiteHeader>
        <LogOutButton />
      </SiteHeader>
      {children}
    </>
  );
}
