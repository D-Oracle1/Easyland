import { Suspense } from 'react';
import { DpAuthForm } from '@/components/dp/dp-auth-form';

export default function Page() {
  return (
    <Suspense>
      <DpAuthForm mode="forgot" />
    </Suspense>
  );
}
