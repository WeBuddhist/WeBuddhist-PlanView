import { useEffect } from "react"
import { useLocation } from "react-router-dom"
import { track } from "@/lib/track"

export function FirebaseRouteAnalytics() {
  const location = useLocation()

  // Through `track`, like every other event: a page view that cannot be sent
  // (Analytics blocked or not configured) must not break the page.
  useEffect(() => {
    track("page_view", {
      page_path: location.pathname + location.search,
      page_location: window.location.href,
      page_title: document.title,
    })
  }, [location])

  return null
}
