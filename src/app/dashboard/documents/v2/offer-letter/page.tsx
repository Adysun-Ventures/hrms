
import React from 'react';
import DocumentGeneratorFrame from '@/components/documents/DocumentGeneratorFrame';

export default function OfferLetterV2Page() {
  return (
    <DocumentGeneratorFrame
      documentType="v2/offer-letter"
      title="Offer Letter"
      description="Generate and customize offer letters with selectable text"
      backPath="/dashboard/documents"
      backLabel="Back"
      breadcrumbItems={[
        { label: 'Dashboard', href: '/dashboard' },
        { label: 'Documents', href: '/dashboard/documents' },
        { label: 'Offer Letter', isCurrent: true }
      ]}
    />
  );
} 