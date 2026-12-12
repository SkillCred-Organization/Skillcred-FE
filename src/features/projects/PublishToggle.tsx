import { useState } from 'react'
import Button from '../../components/ui/Button'
import { useToast } from '../../components/ui/toastContext'
import { getProject, publishProject, unpublishProject } from '../../lib/api'
import { errorText } from '../../lib/errors'
import type { ProjectDetail } from '../../types'

export default function PublishToggle({ project, onUpdated }: { project: ProjectDetail; onUpdated: (p: ProjectDetail) => void }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const isDraft = project.status === 'draft'

  async function toggle() {
    setBusy(true)
    try {
      if (isDraft) await publishProject(project.id)
      else await unpublishProject(project.id)
      onUpdated(await getProject(project.id))
      toast.success(isDraft ? 'Project is now on your profile.' : 'Project moved back to a private draft.')
    } catch (err) {
      toast.error(errorText(err, isDraft ? "Couldn't publish this project." : "Couldn't unpublish this project."))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button variant={isDraft ? 'primary' : 'outline'} loading={busy} onClick={toggle}>
      {isDraft ? 'Publish' : 'Unpublish'}
    </Button>
  )
}