import { addMethod, Schema } from 'yup'

/**
 * Declare the sibling fields this field's own rules read, so its validator re-runs when one of them changes.
 *
 * `.when()` needs no declaration — yup records its siblings in `deps` and `Validators.createFieldValidator` reads
 * those too. This exists for a custom `.test()` reaching into `this.parent`: nothing about that closure is
 * introspectable, so without a declaration the field stays memoized on its own value alone and a sibling edit
 * never re-triggers it. Declaring a dependency is what opts a field into that extra work.
 */

declare module 'yup' {
  interface Schema {
    dependsOn(...fieldNames: string[]): this
  }
}

addMethod(Schema, 'dependsOn', function (this: Schema, ...fieldNames: string[]) {
  const existing = (this.spec.meta as { dependsOn?: string[] } | undefined)?.dependsOn ?? []
  return this.meta({ dependsOn: [...existing, ...fieldNames] })
})
