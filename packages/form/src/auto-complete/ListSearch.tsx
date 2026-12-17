import SearchOutlined from '@mui/icons-material/SearchOutlined'
import { InputAdornment, useTheme } from '@mui/material'
import { AutoComplete, type AutoCompleteProps } from './AutoComplete.tsx'
import type { Suggestion } from './types.ts'

// Non-freeSolo by default, like AutoComplete — so an unmatched keystroke here writes null rather than the typed query.
// A search-filter use (as opposed to "pick a registered item") may want freeSolo instead.
export const ListSearch = <
  FieldValue extends Suggestion = Suggestion,
  Multiple extends boolean | undefined = false,
  DisableClearable extends boolean | undefined = true,
  FreeSolo extends boolean | undefined = false,
>(
  props: AutoCompleteProps<FieldValue, Multiple, DisableClearable, FreeSolo>,
) => {
  const { ...rest } = props
  const theme = useTheme()
  return (
    <AutoComplete
      // disableClearable
      TextFieldProps={{
        // MUI v9: TextField input props live under slotProps.input (was InputProps in v7).
        // AutoComplete merges this into the TextField's slotProps.input.
        slotProps: {
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchOutlined sx={{ color: 'text.secondary' }} fontSize="large" />
              </InputAdornment>
            ),
            sx: {
              //   backgroundColor: 'rgba(0,0,0,0.04)',
              //   border: '1px solid rgba(0,0,0,0)',
              //   borderRadius: 4,
              //   flexWrap: 'inherit',
              //   p: '7px 10px 7px 10px',
              width: '50%',

              [theme.breakpoints.down('sm')]: { width: '100%' },

              '&:focus-within': {
                //     backgroundColor: theme.palette.background.paper,
                //     border: '1px solid rgba(0,0,0,0.12)',
                //     boxShadow: '0 1px 1px rgba(0,0,0,0.24)',
              },
            },
            // endAdornment: undefined, // explicit override
            // type: 'search',
          },
        },
      }}
      {...rest}
    />
  )
}
