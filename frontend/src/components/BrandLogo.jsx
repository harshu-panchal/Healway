import { useBranding } from '../contexts/BrandingContext'

/** The app logo (admin managed, falls back to the bundled logo). Accepts normal <img> props. */
export const BrandLogo = ({ alt, ...props }) => {
  const { logoSrc, appName } = useBranding()
  return <img src={logoSrc} alt={alt || appName} {...props} />
}

/** The app name as text. */
export const BrandName = () => {
  const { appName } = useBranding()
  return <>{appName}</>
}

/** The app tagline as text. */
export const BrandTagline = () => {
  const { tagline } = useBranding()
  return <>{tagline}</>
}

export default BrandLogo
