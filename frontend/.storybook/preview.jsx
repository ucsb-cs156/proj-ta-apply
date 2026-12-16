import { useState } from "react";
import "bootstrap/dist/css/bootstrap.css";
// The app's own CSS, after Bootstrap as main.tsx loads it, so stories and Chromatic show it too.
import "../src/index.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { setupWorker } from "msw/browser";
import { mswLoader } from "msw-storybook-addon/csf3";
import MockDate from "mockdate";

// Issue #596: every story runs at this moment, noon Pacific on Monday, December 14, 2026. Some
// components show today's date or count from it (a deadline five days out, the quarter after
// today's, the years in a course picker); on the real clock their stories changed from one day to
// the next, and Chromatic reported a change that no code made. The moment is fixed with mockdate
// in beforeEach, as the Storybook documentation shows, so no component needs to change; a story
// that wants another moment calls MockDate.set in its own beforeEach, which runs after this one.
const STORY_NOW = "2026-12-14T12:00:00-08:00";

const preview = {
  beforeEach() {
    MockDate.set(STORY_NOW);
    return () => MockDate.reset();
  },
  // msw-storybook-addon 3: the loader creates and starts the MSW worker itself; stories keep
  // supplying their handlers via `parameters.msw`.
  // The address of the service worker is relative, because on GitHub Pages the Storybook is in
  // a subfolder of the site. By default it is loaded from the root of the site, and then no
  // story works there.
  loaders: [
    mswLoader(async () => {
      const worker = setupWorker();
      await worker.start({
        onUnhandledRequest: "bypass",
        serviceWorker: { url: "./mockServiceWorker.js" },
      });
      return worker;
    }),
  ],
  parameters: {
    layout: "fullscreen",
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/,
      },
    },
  },
  decorators: [
    // A story for a page that reads route params (useParams()) can't just nest a second
    // MemoryRouter with its own initialEntries — react-router throws on nested Routers. Instead
    // it sets `parameters: { reactRouter: { initialEntries: [...] } }` and this shared decorator
    // threads that through to the one MemoryRouter every story already renders inside.
    (Story, context) => {
      // A fresh QueryClient per story, not one shared for the whole Storybook session (issue
      // #116): Storybook doesn't reload the page when you navigate between stories via the
      // sidebar, so a single shared client's cache persisted across that navigation. Stories
      // that share query keys (e.g. BibTexEntryShowPage's Default/Loading/EntryNotFound, which
      // all intentionally point at the same entry/route to represent different fetch states of
      // it) would then show a previous story's cached data instead of their own, until a full
      // page refresh cleared it.
      const [queryClient] = useState(() => new QueryClient());
      return (
        <QueryClientProvider client={queryClient}>
          <MemoryRouter
            initialEntries={
              context.parameters.reactRouter?.initialEntries ?? ["/"]
            }
          >
            <Story />
          </MemoryRouter>
        </QueryClientProvider>
      );
    },
  ],
};

export default preview;
