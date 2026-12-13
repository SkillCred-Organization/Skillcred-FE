import Badge from './components/ui/Badge'

export default function BadgePreview() {
  return (
    <div className="flex flex-wrap gap-3 bg-page p-8">
      <Badge status="self-reported" />
      <Badge status="draft" />
    </div>
  )
}