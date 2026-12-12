import { Award } from 'lucide-react'
import ItemsPage from './ItemsPage'
import type { ItemsCopy } from './ItemsPage'

const copy: ItemsCopy = {
  kind: 'certifications',
  title: 'Certifications',
  subtitle: 'Certificates from courses and training you have completed.',
  noun: 'certification',
  icon: Award,
  issuerLabel: 'Issued by',
  issuerPlaceholder: 'e.g. Amazon Web Services',
  dateLabel: 'Issue date',
  emptyTitle: 'No certifications yet',
  emptyMessage: 'Add a certificate from a course or training you completed.',
}

export default function CertificationsPage() {
  return <ItemsPage copy={copy} />
}
