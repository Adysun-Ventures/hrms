
import React from 'react';
import DocumentGeneratorFrame from '@/components/documents/DocumentGeneratorFrame';

export default function RelievingLetterV2Page() {
  return (
    <DocumentGeneratorFrame
      documentType="v2/relieving-letter"
      title="Relieving Letter"
      description="Generate and customize relieving letters with selectable text"
      backPath="/dashboard/documents"
      backLabel="Back"
      breadcrumbItems={[
        { label: 'Dashboard', href: '/dashboard' },
        { label: 'Documents', href: '/dashboard/documents' },
        { label: 'Relieving Letter', isCurrent: true }
      ]}
    />
  );
} 