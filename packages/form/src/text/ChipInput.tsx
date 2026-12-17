import { Logger } from '@alienfast/logger'
import { Chip, TextField } from '@mui/material'

import { useState } from 'react'

import type { TextBaseProps } from '../internal/TextBase.tsx'
import type { SetValue } from '../mutators.ts'
import { Spy } from '../Spy.tsx'
import { useMutators } from '../useMutators.tsx'

const log = Logger.get('ChipInput')

// text: {
//   mt: 10,
// },

export interface ChipInputProps extends TextBaseProps {
  allowDuplicates?: boolean
  delimiter?: string // TODO: this shoud be more restrictive
}

export const ChipInput = (props: ChipInputProps) => {
  log.debug('render', props)
  const { setValue } = useMutators()
  const { allowDuplicates, delimiter, slotProps, name, ...rest } = props
  const [chips, setChips] = useState<string[]>([])
  const [currentValue, setCurrentValue] = useState<string>('')
  // this will let us know if onChange should update our value. Typically, it should be true. It should be false when we changed
  // the value due to backspace, space, or the given delimiter. Once onChange has passed through with 'false' for changeValue, set it
  // back to be true
  const [changeValue, setChangeValue] = useState<boolean>(true)

  const handleChange = (event: any, setValue: SetValue) => {
    if (changeValue) {
      const value = event.target.value
      setCurrentValue(value)
      const chipsClone = chips.slice(0)
      chipsClone.push(value)
      setValue(name, chipsClone)
    } else {
      setChangeValue(true)
    }
  }

  // backspace with chips means we populate text field with last chip and remove it from array
  // space is the default delimiter to chip our value
  const handleKeyDown = (event: any /* KeyboardEvent<any> */, setValue: SetValue) => {
    const key = event.key
    // important key codes with special actions
    const isBackspace = event.keyCode === 8
    const isSpace = event.keyCode === 32

    if (isBackspace && currentValue === '' && chips.length > 0) {
      const value = chips.pop()
      if (value) {
        setChangeValue(false)
        setCurrentValue(value)
        // ensure the value in the text field is sent as well
        const chipsClone = chips.slice(0)
        chipsClone.push(value)
        setValue(name, chipsClone)
      }
    } else if (delimiter ? key === delimiter : isSpace) {
      // clear the text field and add the value to our array of chips, then set hidden field value. do nothing if field is blank
      if (currentValue && currentValue.replace(/\s/g, '').length > 0) {
        setChipValue()
        setValue(name, chips)
      }
    }
  }

  // after setting chip value, reset current value to empty string to blank the text field
  const setChipValue = () => {
    if (currentValue) {
      if (chips) {
        // duplicate chip check
        if (!chips.includes(currentValue) || allowDuplicates) {
          chips.push(currentValue)
          setChips(chips)
        }
      } else if (currentValue) {
        setChips([currentValue])
      }
      // after we add a chip, reset the text field display to be empty
      setChangeValue(false)
      setCurrentValue('')
    }
  }

  const handleDelete = (chipToDelete: string, setValue: SetValue, values: any) => () => {
    const newChips = chips.filter((chip) => chip !== chipToDelete)
    const newValues = values.filter((value: string) => value !== chipToDelete)
    setChips(newChips)
    setValue(name, newValues)
  }

  return (
    <Spy name={name}>
      {({ value: values }) => {
        return (
          <span style={{ width: '100%' }}>
            <TextField
              {...rest}
              id={name}
              sx={{ width: '100%' }}
              multiline
              slotProps={{
                htmlInput: {
                  ...(slotProps?.htmlInput as object),
                  onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
                    handleChange(e, setValue as SetValue),
                  onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) =>
                    handleKeyDown(e, setValue as SetValue),
                  value: currentValue,
                },
                input: {
                  ...(slotProps?.input as object),
                  startAdornment: (
                    <>
                      {chips.map((chip) => (
                        <Chip
                          key={`${chip}`}
                          label={chip}
                          onDelete={handleDelete(chip, setValue, values)}
                          variant="outlined"
                        />
                      ))}
                    </>
                  ),
                  sx: {
                    '& .MuiInputBase-inputMultiline':
                      chips.length > 0
                        ? {
                            appearance: 'none', // Remove border in Safari, doesn't seem to break anything in other browsers
                            mt: 10,
                          }
                        : undefined,
                    flexWrap: 'wrap',
                  },
                },
              }}
            />
            <input type="hidden" name={name} />
          </span>
        )
      }}
    </Spy>
  )
}
