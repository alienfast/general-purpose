import { Logger } from '@alienfast/logger'
import { EVENTS } from '@alienfast/storybook-addon-form'

import { FormSpy } from 'react-final-form'
import { addons } from 'storybook/preview-api'

const channel = addons.getChannel()

const log = Logger.get('StorybookFormSpy')

// Works in development.  If storybook environment, we want to grab addons so we can emit values to it.
// Requires:
//    new webpack.EnvironmentPlugin({
//      STORYBOOK: true,
//    }),

/**
 * Emit errors and values to the Storybook addon for easier debugging in development.
 */
function StorybookFormSpy(props: { id?: string }) {
  const { id } = props
  return (
    // always provide subscription to minimize rerenders
    <FormSpy subscription={{ values: true }}>
      {({ form }) => {
        //
        const results = { id, state: form.getState() }
        log.debug('emitting', results)
        // send the notes to the channel.

        channel.emit(EVENTS.RESULT, results)
        return null
      }}
    </FormSpy>
  )
}

export default StorybookFormSpy
