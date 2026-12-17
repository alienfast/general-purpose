import { findQueryName } from '@alienfast/common/apollo/findQueryName'
import { isAbortError } from '@alienfast/common/apollo/isAbortError'
import { isStoreResetting } from '@alienfast/common/apollo/storeResetWindow'
import type {
  ApolloClient,
  InternalRefetchQueriesInclude,
  MaybeMasked,
  ObservableQuery,
  OnQueryUpdated,
  OperationVariables,
  RefetchQueriesInclude,
  WatchQueryFetchPolicy,
} from '@apollo/client'
import { equal } from '@wry/equality'

import { clearStaleCache, markStaleCache } from './staleCache.ts'

/**
 * The one way to re-read a page after a write. With queryDeduplication on, Apollo's default refresh — a watcher's
 * `refetch()`, or `refetchQueries` without `onQueryUpdated` — joins any identical request already in flight and receives
 * that request's pre-write answer, so a second write's refresh can land the first write's stale page. Deduplication can
 * stay on client-wide for reads that rely on it; each refresh opts out.
 * Outside a mutation's own `refetchQueries`, `refetchAfterWrite` repaints what an include names, and
 * `refetchWatcherAfterWrite` re-reads one watcher for a caller that reads the answer or holds a control until it lands.
 *
 * Every watcher a refresh reaches is superseded: reobserved with deduplication off, which sends its own request and cancels
 * the watcher's in-flight main request, while a failure still surfaces on the watching `useQuery` (its banner, the 401
 * handler). A request with no page watching it has nobody to surface a failure, so a failure marks
 * its query stale for the next mount instead; so does a failure a watcher keeps on screen beside the pre-write data (`useQuery`'s `keepDataOnError`, which
 * registers its query here), since a remount would read that cache and send nothing. A watcher that reports the failure itself (`throwError: false`) leaves it
 * unmarked. A separate read would only race the watcher's request for the cache. Co-mounted
 * watchers of one document and variables each send their own request: superseding every one is what guarantees none keeps
 * a stale in-flight request. A `cache-first` page that mounted while a request was out was not among the watchers it superseded and
 * may show the pre-write answer from the cache, so when that request fails the page is read again once; a page whose policy reads
 * the network on mount has fetched for itself and is left alone. A `cache-first` page that missed the cache fetched for itself too,
 * but nothing in its policy shows that, so it is read again as well.
 *
 * The request policy is `cache-and-network`, so the fetch reads the mutation's own cache write before the answer lands (under
 * `network-only` the page would show pre-write data until the refresh landed); `no-cache` stays `no-cache`. A `network-only`
 * watcher with nothing on screen yet stays `network-only`: it chose the network over a cache that may hold what its answer is
 * about to replace (a paged list's grown slot), and `cache-and-network` would paint that slot and then collapse it. A `standby`
 * watcher is a skipped query that a fetching policy would un-skip for good, and a `cache-only` one never fetches by design, so
 * neither is ever reobserved; a `{ query, variables }` entry naming one refreshes the cache it reads through a co-mounted twin
 * that can fetch, or else through the entry's throwaway. Apollo applies `nextFetchPolicy` once the request is dispatched, and
 * the one below hands the watcher's own `context`, `fetchPolicy` and `nextFetchPolicy` back there, so only that one request
 * skips deduplication and a later `refetch()` on the watcher joins an identical in-flight request again.
 *
 * The request outlives the page: while the watcher is observed, a held subscription stops the last page observer leaving
 * from tearing it down, so the answer still reaches the cache for the next mount. What a supersede does not cancel: a
 * `refetch()` already in flight on the same watcher (so one stray `refetch()` reopens the race — every post-write refresh
 * must come through here), and a poll, which is disposable and never becomes the watcher's main request, so an in-flight
 * poll can land its pre-write answer after the fresh one until the next poll replaces it.
 */

type Supersession = Promise<unknown> | undefined
type Request = Promise<ApolloClient.QueryResult<unknown>>
type Sent = [ObservableQuery, Request]

// The latest superseding request per query, so a caller reading an answer can follow an aborted request to its replacement.
const latestRequest = new WeakMap<ObservableQuery, Request>()

// Whether `error` is an abort a later supersession of the same query caused: its replacement carries the answer, so nothing was left unread. Any other abort (a
// variables change, a reobserve from elsewhere, a teardown) left the query unread.
const replacedByLaterRead = (
  error: unknown,
  observable: ObservableQuery,
  request: Request,
): boolean => isAbortError(error) && latestRequest.get(observable) !== request

// Showing the write's own cache result before the answer only helps a watcher that already shows data. A `network-only` one with nothing on screen is still
// waiting for its first answer, which it chose over the cache because the cache may hold what the answer will replace (a paged list's grown slot), so the
// re-read waits for the network too.
const supersedingPolicy = (
  observable: ObservableQuery,
  policy: WatchQueryFetchPolicy,
): WatchQueryFetchPolicy => {
  if (policy === 'no-cache') return 'no-cache'
  if (policy === 'network-only' && observable.getCurrentResult().data === undefined) {
    return 'network-only'
  }
  return 'cache-and-network'
}

// `policy` is separate from the query's own because a throwaway is built `network-only` whatever its watcher's policy is.
const supersedingOptions = (
  observable: ObservableQuery,
  policy: WatchQueryFetchPolicy,
): Partial<ObservableQuery.Options> => {
  const { context, fetchPolicy, nextFetchPolicy } = observable.options
  return {
    context: { ...context, queryDeduplication: false },
    fetchPolicy: supersedingPolicy(observable, policy),
    nextFetchPolicy: (_current, { options }) => {
      options.context = context
      options.nextFetchPolicy = nextFetchPolicy
      return fetchPolicy
    },
  }
}

// A standby watcher is a skipped query: reobserving it with a fetching policy would un-skip it for good.
const refetchable = (observable: ObservableQuery): boolean =>
  observable.options.fetchPolicy !== 'cache-only' && observable.options.fetchPolicy !== 'standby'

const includes = (
  include: InternalRefetchQueriesInclude | undefined,
  observable: ObservableQuery,
): boolean => {
  if (include === undefined) return false
  if (include === 'all' || include === 'active') return true
  return include.some((entry) => {
    if (typeof entry === 'string') return observable.queryName === entry
    // A `{ query, variables }` entry never names a registered watcher: it reaches its watchers through its throwaway.
    return !('query' in entry) && observable.queryName === findQueryName(entry)
  })
}

type Hold = { unsubscribe: () => void }

// Watchers whose page keeps a failed re-read beside its data. Only `dispatch` consults it, so a poll or a Reload `refetch()` failure never marks.
const keepingFailures = new WeakSet<object>()

/** Registers the watcher behind a `keepDataOnError` page and returns the call that withdraws it. */
export const registerKeepDataOnErrorWatcher = <TData, TVariables extends OperationVariables>(
  observable: ObservableQuery<TData, TVariables>,
): (() => void) => {
  keepingFailures.add(observable)
  return () => {
    keepingFailures.delete(observable)
  }
}

// Numbers every dispatch so "dispatched since that one started" is a comparison.
let dispatches = 0
const lastDispatch = new WeakMap<ObservableQuery, number>()

// A request failing with no page watching its query has nobody to report it, and the next cache-first mount would show whatever the cache held before the
// request as current, so the query is marked stale. A watcher that keeps the failure beside its data leaves that same cache behind, so it marks too, and so
// does a watcher that has moved to other variables, since no page reads the ones this request was for. An abort a later re-read of the query caused is a
// replacement, never a failed read: the replacement carries the answer. Any other abort left the query unread and marks like a failure, but starts no late
// read; a store reset rejects with another error and marks, harmlessly, since it emptied the cache the mark guards. An answer without error clears the mark,
// except a `no-cache` one, which never wrote the cache.
// `hold` is released first on either outcome: it keeps the request alive for a page that has left, so it is no page.
// `rereadLate` is off for a late read itself, so a failing late read starts no other.
const dispatch = (
  client: ApolloClient,
  observable: ObservableQuery,
  policy: WatchQueryFetchPolicy,
  hold: Hold | undefined,
  rereadLate: boolean,
): Request => {
  const { variables } = observable
  const query = observable.options.query
  const started = ++dispatches
  const watchingAtStart = rereadLate
    ? new Set(watchersOf(client, observable.queryName, variables))
    : undefined
  lastDispatch.set(observable, started)
  const request = observable.reobserve(supersedingOptions(observable, policy))
  latestRequest.set(observable, request)
  const release = (decide: () => void) => {
    try {
      hold?.unsubscribe()
    } finally {
      decide()
    }
  }
  request
    .then(
      (result) =>
        release(() => {
          if (policy !== 'no-cache' && !result.error) clearStaleCache(client, query, variables)
        }),
      (error: unknown) =>
        release(() => {
          if (replacedByLaterRead(error, observable, request)) return
          if (
            !observable.hasObservers() ||
            keepingFailures.has(observable) ||
            !equal(observable.variables, variables)
          ) {
            markStaleCache(client, query, variables)
          }
          if (isAbortError(error)) return
          if (watchingAtStart && !isStoreResetting()) {
            rereadLateWatchers(client, observable, watchingAtStart, started)
          }
        }),
    )
    .catch(() => undefined)
  return request
}

// Reads once each `cache-first` watcher that mounted while `failed` was out and that no dispatch has re-read since: it may have answered from the pre-write
// cache and sent nothing, so it never saw the failure. A policy that reads the network on mount fetched for itself; a `cache-first` watcher that missed the
// cache fetched too, but its policy cannot show that, so it is read again. A read that cannot start leaves the page on the
// cache's answer, so it marks the query stale and carries on with the rest. A store reset rejects every request in flight and the cache it emptied has nothing
// to re-read, so none starts.
const rereadLateWatchers = (
  client: ApolloClient,
  failed: ObservableQuery,
  watchingAtStart: Set<ObservableQuery>,
  started: number,
): void => {
  for (const watcher of watchersOf(client, failed.queryName, failed.variables)) {
    if (
      watchingAtStart.has(watcher) ||
      !watcher.hasObservers() ||
      watcher.options.initialFetchPolicy !== 'cache-first' ||
      (lastDispatch.get(watcher) ?? 0) > started
    ) {
      continue
    }
    let hold: Hold | undefined
    try {
      hold = watcher.subscribe({})
      dispatch(client, watcher, watcher.options.fetchPolicy, hold, false)
    } catch {
      markStaleCache(client, failed.options.query, failed.variables)
      try {
        hold?.unsubscribe()
      } catch {
        // The watcher is already unreadable; the mark is what the next mount needs.
      }
    }
  }
}

// The held observer is what keeps the request alive once the page's last observer leaves — teardown would otherwise
// unsubscribe it and leave the cache on the pre-write answer. An unobserved query is not held: subscribing would itself
// start a fetch, and it is not torn down until its request settles.
const supersede = (
  client: ApolloClient,
  superseded: Set<ObservableQuery>,
  observable: ObservableQuery,
): Request => {
  superseded.add(observable)
  const hold = observable.hasObservers() ? observable.subscribe({}) : undefined
  return dispatch(client, observable, observable.options.fetchPolicy, hold, true)
}

/**
 * The active watchers a re-read of `queryName` under `variables` supersedes: refetchable, same operation, same variables (none is `{}`). Variables compare as
 * Apollo's own do, where a key set to `undefined` is absent.
 */
export const watchersOf = (
  client: ApolloClient,
  queryName: string | undefined,
  variables: OperationVariables,
): ObservableQuery[] =>
  [...client.getObservableQueries('active')].filter(
    (watcher) =>
      refetchable(watcher) &&
      watcher.queryName === queryName &&
      equal(watcher.variables, variables),
  )

// A throwaway is the ObservableQuery Apollo builds for a `{ query, variables }` entry: it stands for every active watcher of
// that document and those variables. `policy` decides only the throwaway's own request. Returns each request sent, paired with
// the query that sent it.
const supersedeThroughThrowaway = (
  client: ApolloClient,
  superseded: Set<ObservableQuery>,
  throwaway: ObservableQuery,
  policy: WatchQueryFetchPolicy,
): Sent[] => {
  const matching = watchersOf(client, throwaway.queryName, throwaway.variables)
  if (matching.length > 0) {
    return matching
      .filter((watcher) => !superseded.has(watcher))
      .map((watcher) => [watcher, supersede(client, superseded, watcher)])
  }
  // Nothing is watching (the page unmounted), so the throwaway's own fetch refreshes the cache for the next mount, unless
  // `policy` is `no-cache`. It registers with the client while in flight, so a later write's refresh finds and supersedes it
  // like a watcher — not `retain()`ed, which would keep the superseded request alive to land its stale answer afterwards.
  return [[throwaway, dispatch(client, throwaway, policy, undefined, true)]]
}

const requestsOf = (sent: Sent[]): Request[] => sent.map(([, request]) => request)

// Returning undefined, never false: false would also suppress the watcher's cache broadcast. Awaited, any abort counts as settled and any other failure
// rejects.
const settle = (requests: Promise<unknown>[], awaited: boolean): Supersession => {
  const settled = Promise.all(
    requests.map((request) =>
      request.catch((error: unknown) => {
        if (isAbortError(error)) return undefined
        throw error
      }),
    ),
  )
  if (awaited) return settled
  settled.catch(() => {
    // A watcher reports the failure itself, and `dispatch` marked the query stale when no page watches it or the watching page keeps the failure on screen.
  })
  return undefined
}

// Whether every request sent was answered by the network. A request replaced by a later supersession of the same query resolves false; any other abort left the
// query unread, so it rejects like a failure.
const answered = (sent: Sent[]): Promise<boolean> =>
  Promise.all(
    sent.map(([observable, request]) =>
      request.then(
        () => true,
        (error: unknown) => {
          if (replacedByLaterRead(error, observable, request)) return false
          throw error
        },
      ),
    ),
  ).then((flags) => flags.every(Boolean))

/**
 * Builds one write's `onQueryUpdated`. Apollo hands it every included watcher, a throwaway ObservableQuery per
 * `{ query, variables }` entry, and — on a mutation — every watcher the mutation's cache write touched, whether listed or
 * not. `include` is read at call time so a mutation's function-form `refetchQueries` can report what it resolved to.
 */
const supersedingOnQueryUpdated = (
  client: ApolloClient,
  include: () => InternalRefetchQueriesInclude | undefined,
  settleSent: (sent: Sent[]) => Supersession,
): OnQueryUpdated<Supersession> => {
  const superseded = new Set<ObservableQuery>()
  return (observable) => {
    // A throwaway is built fresh for its descriptor and never registered with the client before this call.
    if (client.getObservableQueries('all').has(observable)) {
      if (!refetchable(observable)) return undefined
      if (!includes(include(), observable)) return undefined
      return settleSent([[observable, supersede(client, superseded, observable)]])
    }
    const sent = supersedeThroughThrowaway(
      client,
      superseded,
      observable,
      observable.options.fetchPolicy,
    )
    return settleSent(sent)
  }
}

// Follows a request aborted by a later supersession of the same query to the request that replaced it.
const answerOf = (observable: ObservableQuery, request: Request): Request =>
  request.catch((error: unknown) => {
    const later = latestRequest.get(observable)
    if (!isAbortError(error) || later === undefined || later === request) throw error
    return answerOf(observable, later)
  })

// One write's mutation channel. Awaited, it never rejects: a rejection would replace the committed write's own result, so the write would read as failed. A
// re-read that failed, or was aborted by anything other than a later re-read of its query, is recorded instead, and `dispatch` and the watching `useQuery`
// report it where its data shows. Every call the write's `onQueryUpdated` makes returns a promise Apollo waits on, so the first such failure releases all of
// them: a re-read still out then cannot hold a write whose outcome is already known. `release` does the same for a re-read that neither answers nor fails, once
// the write's own response has landed: Apollo calls `onQueryUpdated` only from `markMutationResult`, after the response is written, and never for an optimistic
// one, so the first awaited call marks the landing.
const writeChannel = (awaited: boolean, landingBoundMs: number | undefined) => {
  let failed = false
  let landed = false
  let disposed = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let failFirst = () => {}
  const firstFailure = new Promise<undefined>((resolve) => {
    failFirst = () => resolve(undefined)
  })
  const release = (): boolean => {
    if (!awaited || !landed || disposed) return false
    failed = true
    failFirst()
    return true
  }
  const settleSent = (sent: Sent[]): Supersession => {
    if (!awaited) return settle(requestsOf(sent), false)
    landed = true
    if (landingBoundMs !== undefined && timer === undefined && !disposed) {
      timer = setTimeout(release, landingBoundMs)
    }
    const answered = Promise.all(
      sent.map(([observable, request]) =>
        request.then(undefined, (error: unknown) => {
          if (replacedByLaterRead(error, observable, request)) return
          failed = true
          failFirst()
        }),
      ),
    ).then(() => undefined)
    return Promise.race([answered, firstFailure])
  }
  const dispose = () => {
    disposed = true
    clearTimeout(timer)
    timer = undefined
  }
  return { dispose, refreshFailed: () => failed, release, settleSent }
}

type MutationRefetchQueries<TResult> =
  | ((result: TResult) => InternalRefetchQueriesInclude)
  | InternalRefetchQueriesInclude

/**
 * The `refetchQueries`/`onQueryUpdated` pair to pass for a mutation that did not bring its own
 * `onQueryUpdated`. Build one per mutation call: the superseded set, the failure record and the landing timer are per write. `refreshFailed()` is read once the
 * mutation has resolved: true when the write awaited its re-reads and one failed, was aborted by anything other than a later re-read of its query, or was
 * released while still out. An awaited write resolves as soon as every re-read has settled or one has failed, so a hung re-read cannot hold a committed
 * write beyond what releases it: `release()`, which the caller calls when the call's ceiling lapses, or `landingBoundMs` after the write's own response landed
 * when given (a call with no ceiling). `release()` returns true when it released a landed, awaited, undisposed write, and false otherwise (an un-awaited
 * write, one whose response has not landed, a disposed one), in which case the ceiling stands. The release never aborts the hung request, so it still reports
 * where its data shows. A re-read a later write replaced before the release never sets the flag, and the write that replaced it does not wait for that earlier
 * write, so a replacement that then fails flags only itself. An un-awaited write's re-reads are still out at that point, so it is false and arms no timer. Call
 * `dispose` once the write is done, so no timer outlives it and a response landing afterwards releases nothing.
 */
export const supersedeMutationRefetch = <TResult>(
  client: ApolloClient,
  refetchQueries: MutationRefetchQueries<TResult>,
  awaited: boolean,
  landingBoundMs: number | undefined,
): {
  dispose: () => void
  onQueryUpdated: OnQueryUpdated<Supersession>
  refetchQueries: MutationRefetchQueries<TResult>
  refreshFailed: () => boolean
  release: () => boolean
} => {
  const { dispose, refreshFailed, release, settleSent } = writeChannel(awaited, landingBoundMs)
  if (typeof refetchQueries !== 'function') {
    return {
      dispose,
      onQueryUpdated: supersedingOnQueryUpdated(client, () => refetchQueries, settleSent),
      refetchQueries,
      refreshFailed,
      release,
    }
  }
  let resolved: InternalRefetchQueriesInclude | undefined
  return {
    dispose,
    onQueryUpdated: supersedingOnQueryUpdated(client, () => resolved, settleSent),
    refetchQueries: (result) => {
      resolved = refetchQueries(result)
      return resolved
    },
    refreshFailed,
    release,
  }
}

/**
 * Re-reads `include` after a write that ran outside a mutation's own `refetchQueries` — a lost response, a denial, a
 * write through some other channel. The promise settles when every superseding request does, resolving over a later
 * write's supersession and rejecting on a genuine failure. Apollo attaches its own `catch` to it, so a caller that does not
 * await it raises no unhandled rejection.
 */
export const refetchAfterWrite = (
  client: ApolloClient,
  include: InternalRefetchQueriesInclude,
): Promise<unknown> =>
  client.refetchQueries({
    // The public type omits the `{ query, variables }` descriptors the query manager accepts and this handler supersedes.
    include: include as RefetchQueriesInclude,
    onQueryUpdated: supersedingOnQueryUpdated(
      client,
      () => include,
      (sent) => settle(requestsOf(sent), true),
    ),
  })

/**
 * `refetchAfterWrite` for a caller that must know whether the query was actually read. Resolves true once the network answered every request sent, and
 * false when a later supersession of the same query replaced one (the replacement carries the answer). It rejects on a genuine failure and also on an
 * abort nothing in this module explains — a variables change, a reobserve from elsewhere — which `refetchAfterWrite` counts as settled. A failure to
 * start the re-read rejects too, never throws.
 */
export const refetchUntilAnswered = async (
  client: ApolloClient,
  include: InternalRefetchQueriesInclude,
): Promise<boolean> => {
  const results = await client.refetchQueries({
    include: include as RefetchQueriesInclude,
    onQueryUpdated: supersedingOnQueryUpdated(client, () => include, answered),
  })
  return results.length > 0 && results.every((result) => result === true)
}

/**
 * Re-reads one page's watcher after a write and resolves with its answer — for a caller that READS the re-read's result in
 * place of awaiting the watcher's own `refetch()`, or that holds a control until an answer lands, since `refetchAfterWrite`
 * settles as soon as a later write supersedes it. A caller that only needs the page repainted uses `refetchAfterWrite`.
 *
 * Refreshes exactly what `refetchAfterWrite` would for a `{ query, variables }` entry naming the watcher's document and
 * variables, except that a `no-cache` watcher's throwaway stays `no-cache`. It answers with the watcher's own request while
 * the watcher is mounted; an unmounted watcher, or a `standby` or `cache-only` one (never reobserved), is answered by a
 * co-mounted twin's request, or else by the entry's throwaway. A later supersession of the watcher resolves this with the later
 * request's answer; any other reobserve that replaces the request rejects it with the AbortError. A genuine failure rejects and
 * still lands on the watching `useQuery`. Never call it while the query is skipped with `skipToken`: its variables are then
 * unknown, and the re-read is sent without them.
 */
export const refetchWatcherAfterWrite = <TData, TVariables extends OperationVariables>(
  client: ApolloClient,
  observable: ObservableQuery<TData, TVariables>,
): Promise<ApolloClient.QueryResult<MaybeMasked<TData>>> => {
  const include: InternalRefetchQueriesInclude = [
    { query: observable.options.query, variables: observable.variables },
  ]
  const superseded = new Set<ObservableQuery>()
  let answer: Request | undefined
  client.refetchQueries({
    include: include as RefetchQueriesInclude,
    onQueryUpdated: (throwaway) => {
      const sent = supersedeThroughThrowaway(
        client,
        superseded,
        throwaway,
        observable.options.fetchPolicy,
      )
      // The watcher answers for itself when it was superseded; otherwise whichever query refreshed in its place does.
      const answering = sent.find(([query]) => query === observable) ?? sent[0]
      if (answering) answer = answerOf(...answering)
      return undefined
    },
  })
  if (answer === undefined) {
    return Promise.reject(
      new Error('refetchWatcherAfterWrite: Apollo did not hand over the watcher’s throwaway'),
    )
  }
  // The answering query shares the watcher's operation name and variables, and codegen refuses two operations sharing a name,
  // so its data is the watcher's TData.
  return answer as Promise<ApolloClient.QueryResult<MaybeMasked<TData>>>
}
