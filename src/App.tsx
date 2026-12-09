import { Suspense, lazy } from "react";
import { Routes, Route } from "react-router-dom";
import { LocaleSync } from "@/i18n/LocaleSync";
import { FirebaseRouteAnalytics } from "@/components/FirebaseRouteAnalytics";
import { RouteBoundary } from "@/components/RouteBoundary";

/**
 * One chunk per route, fetched when that route is opened.
 *
 * These pages have little in common and some heavy things of their own: the
 * plan viewer carries the Pali script converter and device detection, the
 * series pages a date picker, the event view a YouTube player. Imported
 * together they were one bundle, so opening a shared event link downloaded
 * the whole site before the ceremony could appear.
 */
// Lazy like the rest, and for the same reason twice over: it renders the
// plan viewer itself, so importing it eagerly pulled that whole page — the
// markdown renderer, the Pali script converter, the accordions — into the
// entry chunk and undid the split below.
const PlanIdRedirect = lazy(() =>
  import("@/pages/plan-view/PlanIdRedirect").then((m) => ({
    default: m.PlanIdRedirect,
  })),
);
const Homepage = lazy(() => import("@/pages/home-page/Homepage"));
const PlanListing = lazy(() => import("@/pages/plan-listing/PlanListing"));
const SeriesView = lazy(() => import("./pages/series-view/SeriesView"));
const SeriesListing = lazy(() => import("./pages/series-listing/SeriesListing"));
const PlanDayView = lazy(() => import("./pages/plan-day-view/PlanDayView"));
const PlanViewer = lazy(() =>
  import("./pages/plan-view/PlanViewer").then((m) => ({ default: m.PlanViewer })),
);
const EventView = lazy(() => import("./pages/event-view/EventView"));
const EventsListing = lazy(() => import("./pages/events-listing/EventsListing"));

function App() {
  return (
    <div className="bg-background text-foreground">
      <LocaleSync />
      <FirebaseRouteAnalytics />
      {/* Nothing in the fallback: every one of these pages opens on its own
          loading state a moment later, and a spinner that shows for one
          frame before being replaced by another reads as a flicker. */}
      <RouteBoundary>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<Homepage />} />
            <Route path="/:planId" element={<PlanIdRedirect />} />
            <Route path="/plan/:planId" element={<PlanViewer />} />
            <Route path="/events" element={<EventsListing />} />
            <Route path="/event/:eventId" element={<EventView />} />
            <Route path="/series" element={<SeriesListing />} />
            <Route path="/series/plans" element={<PlanListing />} />
            <Route path="/series/:seriesId" element={<SeriesView />} />
            <Route path="/series/:seriesId/plan-day" element={<PlanDayView />} />
          </Routes>
        </Suspense>
      </RouteBoundary>
    </div>
  );
}

export default App;
