const PAGE = 1000

/**
 * Supabase answers with at most 1000 rows and does not say that there were more, so a total would quietly be wrong.
 * This asks again until everything is there. `make` builds the query anew each time; give it a fixed order.
 */
export async function fetchAll(make) {
  const all = []
  for (;;) {
    const { data, error } = await make().range(all.length, all.length + PAGE - 1)
    if (error) throw error
    all.push(...data)
    if (data.length < PAGE) return all
  }
}
