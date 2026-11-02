import { OpenAlgo } from '@/components/open-algo';
import { Suspense } from 'react';
export default function Page() {
  return (
    <Suspense fallback={<div className="boot">Loading Open Algo…</div>}>
      <OpenAlgo />
    </Suspense>
  );
}
