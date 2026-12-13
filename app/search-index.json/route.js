import { buildSearchIndex } from '../components/search/buildIndex'

// Written once at build time as /search-index.json. The search box downloads it the
// first time it is opened, so pages that never search never load it.
export const dynamic = 'force-static'

export function GET() {
  return Response.json(buildSearchIndex())
}
