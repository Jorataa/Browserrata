'use client';

import React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { SessionWorkspace } from '../../../components/SessionWorkspace';

export default function SessionPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = Array.isArray(params?.id) ? params.id[0] : (params?.id as string);

  return (
    <SessionWorkspace
      sessionId={sessionId}
      onExit={() => {
        router.push('/');
      }}
    />
  );
}
