import { Logger } from '@alienfast/logger'
import { ApolloLink } from '@apollo/client'
import { filterKeyDeep } from '../util/filterKeyDeep.ts'

const log = Logger.get('createOmitTypenameLink')

export function createOmitTypenameLink(): ApolloLink {
  return new ApolloLink((operation, forward) => {
    if (operation.variables) {
      operation.variables = filterKeyDeep(operation.variables, ['__typename'], false)
    }

    if (!forward) {
      const e = new Error('Expected forward to be not null')
      log.error(e)
      throw e
    }
    return forward(operation)
  })
}
