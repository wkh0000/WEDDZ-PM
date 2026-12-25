import Button from '@/components/ui/Button'
import { useTitle } from '@/hooks/usePage'

export default function NotFoundPage({ title = 'There is no page here', children = 'The address may have a typing mistake, or the page was moved.', to = '/', label = 'Go to the first page' }) {
  useTitle(title)
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="wide text-xl font-semibold">{title}</h1>
      <p className="mt-2 text-soft">{children}</p>
      <Button to={to} variant="subtle" className="mt-6">{label}</Button>
    </div>
  )
}
