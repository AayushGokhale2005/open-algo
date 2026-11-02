'use client';
import { Button } from '@/components/ui/button';
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="empty-state" role="alert">
      <h1>This page couldn’t load</h1>
      <p>Your local preferences are still on this device. Try loading the page again.</p>
      <Button onClick={reset}>Try again</Button>
      <a href="/">Return to discoveries</a>
    </div>
  );
}
