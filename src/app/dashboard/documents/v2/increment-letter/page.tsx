
import React from 'react';
import DocumentGeneratorFrame from '@/components/documents/DocumentGeneratorFrame';

export default function IncrementLetterV2Page() {
  return (
    <DocumentGeneratorFrame
      documentType="v2/increment-letter"
      title="Increment Letter"
      description="Generate and customize increment letters with selectable text"
      backPath="/dashboard/documents"
      backLabel="Back"
      breadcrumbItems={[
        { label: 'Dashboard', href: '/dashboard' },
        { label: 'Documents', href: '/dashboard/documents' },
        { label: 'Increment Letter', isCurrent: true }
      ]}
    />
  );
}
