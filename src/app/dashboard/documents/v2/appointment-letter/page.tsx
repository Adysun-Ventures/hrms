
import React from 'react';
import DocumentGeneratorFrame from '@/components/documents/DocumentGeneratorFrame';

export default function AppointmentLetterV2Page() {
  return (
    <DocumentGeneratorFrame
      documentType="v2/appointment-letter"
      title="Appointment Letter"
      description="Generate and customize appointment letters with selectable text"
      backPath="/dashboard/documents"
      backLabel="Back"
    />
  );
} 