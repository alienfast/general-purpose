import { Fragment, type ReactNode, useState } from 'react'

/**
 * Reproduces a revisit of the same view: a click on Remount remounts the children under the one provider around the story, so what that provider holds
 * carries over where a new story render would reset it. The `<button>` is unstyled scaffolding, clicked by a play and never captured.
 */
export const Remountable = ({ children }: { children: ReactNode }) => {
  const [generation, setGeneration] = useState(0)
  return (
    <div>
      <button type="button" onClick={() => setGeneration((g: number) => g + 1)}>
        Remount
      </button>
      <Fragment key={generation}>{children}</Fragment>
    </div>
  )
}
