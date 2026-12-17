import { mergeWith as mergeWithLodash } from 'lodash-es'

export type MergeWithCustomizer = {
  bivariantHack(value: any, srcValue: any, key: string, object: any, source: any): any
}['bivariantHack']

/**
 * _.mergeWith(object, sources, nonNullMerger)
 */
export function nonNullMerger<T>(
  objValue: T,
  srcValue: T /*, key: string, object: any, source: any, stack: any */,
): any {
  // if (log.isDebugEnabled()) {
  //   log.debug('nonNullMerger', { objValue, srcValue, key, object, source, stack })
  // }
  if (!srcValue) {
    return objValue
  }
}

/**
 * e.g. mergeWith([ schema.default(), contact ], nonNullMerger)
 *
 * @param sources - two or more objects to merge (e.g. default <- specialization <- instance)
 * @param customizer
 */
export function mergeWith(sources: any[], customizer: MergeWithCustomizer) {
  return (mergeWithLodash as any)(...sources, customizer)
}
