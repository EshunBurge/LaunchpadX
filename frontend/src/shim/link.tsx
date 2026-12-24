// Stands in for next/link so the components stayed as they were.
import type { AnchorHTMLAttributes } from 'react'
import { Link } from 'react-router-dom'

export default function NextLink({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return href.startsWith('#') ? <a href={href} {...rest} /> : <Link to={href} {...rest} />
}
