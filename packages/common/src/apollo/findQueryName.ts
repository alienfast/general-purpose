import { type DocumentNode, Kind, type OperationDefinitionNode } from 'graphql'

export function findQueryName(doc: DocumentNode): string | null {
  for (const op of doc.definitions) {
    if (op.kind === Kind.OPERATION_DEFINITION) {
      // TypeScript now knows this is an OperationDefinitionNode
      const operationDef = op as OperationDefinitionNode
      if (operationDef.name?.value) {
        return operationDef.name.value
      }
    }
  }
  return null
}
