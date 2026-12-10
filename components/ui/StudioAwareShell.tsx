"use client"

import type {ReactNode} from "react"
import {usePathname} from "next/navigation"
import CartPanel from "@/components/music/CartPanel"
import PageTransition, {TransitionOverlay} from "@/components/ui/page-transition/PageTransition"
import styles from "@/app/layout.module.css"

type Props = {
  children: ReactNode
  navigation: ReactNode
  footer: ReactNode
  banner: ReactNode
  backgroundImageUrl: string
}

export default function StudioAwareShell({children, navigation, footer, banner, backgroundImageUrl}: Props) {
  const pathname = usePathname()
  if (pathname === "/studio" || pathname.startsWith("/studio/")) return <div className={styles.studioShell}>{children}</div>

  return <>
    <CartPanel products={[]} />
    {banner}
    <PageTransition>
      <div className={styles.pageWrapper} style={{backgroundImage: `url("${backgroundImageUrl}")`}}>
        <main className={styles.contentCard}>
          {navigation}
          <TransitionOverlay>{children}</TransitionOverlay>
          {footer}
        </main>
      </div>
    </PageTransition>
  </>
}
