import type { ApolloClient, DocumentNode, OperationVariables } from '@apollo/client'
import { equal } from '@wry/equality'
import { Kind, valueFromASTUntyped } from 'graphql'

/**
 * Remembers which query reads a post-write re-read left on pre-write cache. When a re-read is rejected and no page is watching the query (a save whose response
 * was lost, or any refresh sent while the page was away), nothing is in the cache to say so, and a later cache-first mount would show the pre-write values as
 * current with no warning. The mark lets the next mount of that query read past the cache instead. A mark rather than an eviction: evicting a field makes every
 * other query reading it refetch, with the network already failing, and loses the values the mount can still show beside the failure.
 *
 * Keyed per client, document and variables, so a mount under other variables does not clear the variant the write touched. Variables compare as Apollo's own do,
 * where a key set to `undefined` is absent, and after the operation's declared variable defaults are merged in as Apollo merges them: a writer holding an
 * ObservableQuery sees the merged variables while a `useQuery` caller passes only what it wrote, and both must reach the same mark.
 */

const stale = new WeakMap<ApolloClient, Map<DocumentNode, OperationVariables[]>>()

// Apollo's own merge (`{ ...defaults, ...variables }`): an explicit key, even one set to `undefined`, replaces its default. Apollo exports its default reader
// only from `utilities/internal`.
const normalized = (
  query: DocumentNode,
  variables: OperationVariables | undefined,
): OperationVariables => {
  const defaults: OperationVariables = {}
  for (const definition of query.definitions) {
    if (definition.kind !== Kind.OPERATION_DEFINITION) continue
    for (const { defaultValue, variable } of definition.variableDefinitions ?? []) {
      if (defaultValue) defaults[variable.name.value] = valueFromASTUntyped(defaultValue)
    }
  }
  return { ...defaults, ...variables }
}

/** Whether the cache holds `query` under `variables` from before a write whose re-read was rejected with no page watching it. */
export const isCacheStale = (
  client: ApolloClient,
  query: DocumentNode,
  variables?: OperationVariables,
): boolean =>
  stale
    .get(client)
    ?.get(query)
    ?.some((marked) => equal(marked, normalized(query, variables))) ?? false

/** Marks the cache for `query` under `variables` stale; marking it again adds nothing. */
export const markStaleCache = (
  client: ApolloClient,
  query: DocumentNode,
  variables?: OperationVariables,
): void => {
  if (isCacheStale(client, query, variables)) return
  const documents = stale.get(client) ?? new Map<DocumentNode, OperationVariables[]>()
  documents.set(query, [...(documents.get(query) ?? []), normalized(query, variables)])
  stale.set(client, documents)
}

/** Drops the mark for `query` under `variables`, and the map entries it leaves empty. */
export const clearStaleCache = (
  client: ApolloClient,
  query: DocumentNode,
  variables?: OperationVariables,
): void => {
  const documents = stale.get(client)
  const marked = documents?.get(query)
  if (!documents || !marked) return
  const remaining = marked.filter((entry) => !equal(entry, normalized(query, variables)))
  if (remaining.length > 0) documents.set(query, remaining)
  else documents.delete(query)
  if (documents.size === 0) stale.delete(client)
}
