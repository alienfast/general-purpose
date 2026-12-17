import { Logger } from '@alienfast/logger'
import { sxxRest } from '@alienfast/ui/ExtendMui'
import {
  type FormHelperTextProps,
  type StandardTextFieldProps,
  TextField,
  useEventCallback,
} from '@mui/material'
import MuiAutocomplete, {
  type AutocompleteRenderInputParams,
  type AutocompleteProps as MuiAutocompleteProps,
} from '@mui/material/Autocomplete'
import type {
  AutocompleteChangeReason,
  AutocompleteCloseReason,
  AutocompleteFreeSoloValueMapping,
  AutocompleteHighlightChangeReason,
  AutocompleteInputChangeReason,
  AutocompleteValue,
} from '@mui/material/useAutocomplete'

import { memo, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ControlConfig } from '../ControlConfig.ts'
import { FormContext } from '../FormContext.ts'
import { ffPropsAreEqual } from '../ffPropsAreEqual.ts'
import type { ExtendMuiControl } from '../types.ts'
import { useControl } from '../useControl.ts'
import { findSuggestionByValue } from './findSuggestionByValue.ts'
import { mapSuggestionLabelToValue } from './mapSuggestionLabelToValue.ts'
import type { Suggestion } from './types.ts'

const log = Logger.get('AutoComplete')

export interface AutoCompleteProps<
  FieldValue extends Suggestion,
  Multiple extends boolean | undefined = false,
  DisableClearable extends boolean | undefined = undefined,
  FreeSolo extends boolean | undefined = undefined,
> extends ControlConfig,
    ExtendMuiControl<
      MuiAutocompleteProps<FieldValue, Multiple, DisableClearable, FreeSolo>,
      'multiple' | 'renderInput'
    > {
  inline?: boolean

  /**
   * Text the user typed into this field before a remount carried it back in. The typed-origin marker lives in this component, so the remount drops
   * it and the carried value would read as a prefill, whose re-pick is deliberately a no-op. While the form value still equals this text and nothing
   * has been selected, a pick of the option it names is a selection again.
   */
  carriedTypedValue?: string | null

  /**
   * Props applied to the input element in addition to form, etc.
   */
  TextFieldProps?: Partial<StandardTextFieldProps> // Partial<TextFieldProps>
}

/**
 *
 * @param props
 * @returns
 * @see https://github.com/lookfirst/mui-rff/blob/master/src/Autocomplete.tsx for another example of mui and final form integration.
 * @see https://codesandbox.io/s/mui-4-ts-autocomplete-types-test-k3cu29?file=/demo.tsx:5319-5503 for my own codesandbox/experimentation
 */
export function AutoComplete_<
  FieldValue extends Suggestion,
  Multiple extends boolean | undefined = false,
  DisableClearable extends boolean | undefined = undefined,
  FreeSolo extends boolean | undefined = undefined,
>(props: AutoCompleteProps<FieldValue, Multiple, DisableClearable, FreeSolo>) {
  const { margin } = useContext(FormContext)

  const control = useControl<
    FieldValue,
    AutoCompleteProps<FieldValue, Multiple, DisableClearable, FreeSolo>
  >(props)
  const { error, helperText, input, label, placeholder, required, other } = control
  const {
    carriedTypedValue,
    inline,
    fullWidth,
    options,
    TextFieldProps,
    onChange: onChangeProp,
    onClose: onCloseProp,
    onHighlightChange: onHighlightChangeProp,
    onInputChange: onInputChangeProp,
    onKeyDown: onKeyDownProp,
    onOpen: onOpenProp,
    open: openProp,
    ...rest
  } = other
  const {
    // checked,
    onBlur: onBlurFF,
    onChange: onChangeFF,
    onFocus: onFocusFF,
    value: valueFF,
    name, // unused
  } = input

  log.debug(props.name, ' useFieldConfig: ', control.config.useFieldConfig)
  log.debug('render', props.name, ' value: ', input.value)

  // Remember the exact option the user selected so a duplicate-`value` option set highlights the actually-chosen one on reopen
  // (findSuggestionByValue alone returns the first option matching a non-unique value). Cleared/typed input resets it; see below.
  const [selectedOption, setSelectedOption] = useState<FieldValue | null>(null)

  // Non-freeSolo typed text that doesn't match a suggestion must render (so typing stays usable) without
  // ever reaching the committed form value — tracked separately so inputValue below never implies a commit.
  const [typedText, setTypedText] = useState<string | null>(null)

  // The form value this component's own keystroke branch last wrote. A value equal to it came from typing, never from a selection, so a
  // later pick of the option it resolves to is still owed to onChangeProp — even though MUI sees no value change and stays silent.
  const typedValueRef = useRef<string | null>(null)

  // A form value written from outside typing — a setValue mutator, a model reinit — must not be read as this component's own typed
  // commit merely because it happens to equal the last string a keystroke wrote; the marker names ONE specific commit, not any value
  // that matches it.
  useEffect(() => {
    const matchesTypedValue = typeof valueFF === 'string' && typedValueRef.current === valueFF
    if (typedValueRef.current !== null && !matchesTypedValue) {
      typedValueRef.current = null
    }
  }, [valueFF])

  // Whether the user moved the highlight (mouse/keyboard/touch) since the last keystroke; MUI selects such a highlight on Enter itself.
  const userHighlightRef = useRef(false)
  // Controlled so a freeSolo Enter we commit ourselves can close the listbox like a MUI selection does. Gating on `!rest.disabled` makes
  // MUI's own internal handleClose early-return on `!open` while disabled, so it never reaches our onClose — and never calls setOpenState
  // from inside MuiAutocomplete's own render, which is what trips React's cross-component update warning.
  const [openState, setOpenState] = useState(false)
  const open = openProp ?? (openState && !rest.disabled)

  // Reset alongside disabling so re-enabling doesn't pop the listbox back open from stale state.
  useEffect(() => {
    if (rest.disabled) {
      setOpenState(false)
    }
  }, [rest.disabled])

  const selectSuggestion = useEventCallback(
    (event: React.SyntheticEvent, suggestion: FieldValue, reason: AutocompleteChangeReason) => {
      typedValueRef.current = null
      onChangeFF(suggestion.value)
      setSelectedOption(suggestion)
      setTypedText(null)
      // Assumes single-value mode (handleChange ignores multiple-mode arrays).
      onChangeProp?.(
        event,
        suggestion as AutocompleteValue<FieldValue, Multiple, DisableClearable, FreeSolo>,
        reason,
      )
    },
  )

  // handleChange is the selection authority — it resolves by the ACTUAL option object MUI provides via its onChange prop, not by
  // re-matching the option label string. When two suggestions share the same label (e.g. two contacts both named "John"), a re-match
  // would always pick the first. MUI's onChange delivers the exact clicked option object.
  const handleChange = useEventCallback(
    (
      event: React.SyntheticEvent,
      selected: AutocompleteValue<FieldValue, Multiple, DisableClearable, FreeSolo>,
      reason: AutocompleteChangeReason,
    ) => {
      if (Array.isArray(selected)) {
        // Multiple mode is not supported; no-op to satisfy the type.
        return
      }
      typedValueRef.current = null
      if (selected !== null && typeof selected === 'object') {
        // A FieldValue suggestion was selected (selectOption / Enter on highlight). Use the actual option — identity-safe, not label-re-matched.
        selectSuggestion(event, selected as FieldValue, reason)
      } else if (typeof selected === 'string') {
        // FreeSolo free-text commit — write raw string, do NOT call onChangeProp (companion-field population is a selection action).
        onChangeFF(selected)
        setSelectedOption(null)
        setTypedText(null)
      } else {
        // selected === null: user cleared the field (clear button). Write null AND notify onChangeProp so a consumer can reset companion
        // fields it populated on selection (e.g. a contact picker clearing the name, email and phone it filled in). The freeSolo string-commit
        // branch above still skips onChangeProp — a partially-typed name is not a selection. Every consumer that populates on selection must
        // therefore tolerate a null `selected` here (guard on the option before reading it).
        onChangeFF(null)
        setSelectedOption(null)
        setTypedText(null)
        onChangeProp?.(event, selected, reason)
      }
      log.debug('handleChange', selected, reason)
    },
  )

  /**
   * Handles typing (reason === 'input') and clears any leftover typedText on 'blur' (MUI's clearOnBlur reset
   * once freeSolo is off), so a rejected typed string doesn't stay pinned to the field. 'reset' fires
   * routinely mid-typing too (not just post-selection sync) and must NOT clear typedText — only 'blur' does.
   * 'clear' is owned by handleChange, which already wrote null.
   */
  const handleInputChange = useEventCallback(
    (
      _event: React.SyntheticEvent,
      selectedItemLabel: string,
      reason: AutocompleteInputChangeReason,
    ) => {
      // Forwarded for every reason, MUI's contract verbatim — a consumer driving a server-side search off the typed
      // text needs it, and only the consumer knows which reasons should re-query. Never a commit channel: the form
      // value is still written solely by the branches below.
      onInputChangeProp?.(_event, selectedItemLabel, reason)
      if (reason === 'blur') {
        setTypedText(null)
        return
      }
      if (reason !== 'input') {
        return
      }

      setSelectedOption(null)
      userHighlightRef.current = false
      // Matches by label only, so an option whose value differs from its label cannot be committed by typing its value.
      const mappedValue = mapSuggestionLabelToValue(selectedItemLabel, options)
      log.debug('handleInputChange', selectedItemLabel, mappedValue, reason)
      // Do NOT call onChangeProp here in any branch — companion-field population is a selection action, not a keystroke action.
      if (mappedValue !== null) {
        // Exact match against a known suggestion — commit its canonical value AND remember the option itself, so a later re-pick
        // resolves the right one when several suggestions share this value under different labels (findSuggestionByValue alone would
        // fall back to the first same-value match).
        typedValueRef.current = mappedValue.result
        setSelectedOption(mappedValue.suggestion as FieldValue)
        onChangeFF(mappedValue.result)
        setTypedText(null)
      } else if (rest.freeSolo) {
        // Write the form value for the typed partial string (freeSolo raw entry and TypeAndBackspace).
        typedValueRef.current = selectedItemLabel
        onChangeFF(selectedItemLabel)
        setTypedText(null)
      } else {
        // No match — never commit the raw string; track it for display only. An empty string (e.g.
        // select-all-delete) resets to null so an externally-set value can display again afterward.
        typedValueRef.current = null
        onChangeFF(null)
        setTypedText(selectedItemLabel === '' ? null : selectedItemLabel)
      }
    },
  )

  // value - value selected by the user (pressing Enter); inputValue - displayed. Avoid rerender for static object.
  const FormHelperTextProps = useMemo((): Partial<FormHelperTextProps> => ({}), [])
  const getOptionLabel = useEventCallback(
    (option: FieldValue | AutocompleteFreeSoloValueMapping<FreeSolo>) => {
      if (typeof option === 'string') {
        return option
      }
      return option.label
    },
  )
  // NOT wrapped in useEventCallback: MUI Autocomplete calls renderInput synchronously mid-render (it is a
  // render prop, not a deferred event handler), so a stable-identity wrapper would read the PREVIOUS render's
  // closure — useEventCallback's ref only updates in a layout effect, which runs after this render's call site.
  // That one-render staleness is invisible for most props (another render usually follows quickly), but a
  // final-form `touched` flip from blur can be the only state change in its render, so error/helperText must
  // come from the current closure directly.
  const renderInput = (autocompleteRenderInputParams: AutocompleteRenderInputParams) => {
    // MUI v9: render-input params expose `slotProps` ({ input, htmlInput, inputLabel }) instead of v7 `InputProps`/`inputProps`. Merge our
    // overrides on top so start/end adornments and final-form/user props reach the TextField; precedence: final form → param → user options.
    const { slotProps: paramSlotProps, ...restParams } = autocompleteRenderInputParams
    const { slotProps: textFieldSlotProps, ...textFieldRest } = TextFieldProps || {}
    // TextField slot props are a union of object | (ownerState) => object; only the object form is mergeable. ListSearch (sole user) passes objects.
    const userInputSlot =
      typeof textFieldSlotProps?.input === 'object' ? textFieldSlotProps.input : undefined
    const userHtmlInputSlot =
      typeof textFieldSlotProps?.htmlInput === 'object' ? textFieldSlotProps.htmlInput : undefined
    return (
      <TextField
        {...restParams}
        {...textFieldRest}
        //
        error={error}
        helperText={helperText}
        label={label}
        required={required}
        placeholder={placeholder}
        //
        margin={margin}
        name={name}
        // TextField's InputBase composes its own root onBlur/onFocus with the htmlInput slot's — see
        // DatePicker.tsx for the same pattern. Setting them here (rather than inside slotProps.htmlInput)
        // leaves MUI Autocomplete's own onBlur/onFocus (which drive the popup open/close and highlight
        // state) untouched, while final-form's onBlur is what sets `meta.touched` — required for a
        // required-field error to ever render (see useControl.ts). Cast: final-form's handler is typed for
        // an <input> only (this component never renders a <textarea>), narrower than TextField's shared
        // FocusEventHandler<input | textarea> — DatePicker.tsx casts the same pair for the same reason.
        onBlur={onBlurFF as React.FocusEventHandler<HTMLInputElement | HTMLTextAreaElement>}
        onFocus={onFocusFF as React.FocusEventHandler<HTMLInputElement | HTMLTextAreaElement>}
        slotProps={{
          ...paramSlotProps,
          formHelperText: FormHelperTextProps,
          htmlInput: {
            ...paramSlotProps.htmlInput,
            ...userHtmlInputSlot,
          },
          input: {
            ...paramSlotProps.input,
            ...userInputSlot,
          },
        }}
      />
    )
  }

  // Find matching suggestion for the current form value
  const matchedByValue = findSuggestionByValue<FieldValue>(valueFF, options)
  // Prefer the exact option the user selected (identity) so a duplicate-`value` option set highlights the actually-chosen one on
  // reopen. Fall back to value-matching when there was no explicit selection, the field was typed/cleared, or the option set changed (the
  // `options.includes` reference check guards against handing MUI a stale object from a recomputed options array).
  //
  // Caveat 1 — a stable `options` reference is required for the identity preference to survive re-renders: `options.includes(selectedOption)`
  // is a reference check, so it only passes when the consumer passes the same array across renders. A consumer that rebuilds `options` inline
  // every render fails the check after a re-render and falls back to first-match, which is correct only while its option values are unique.
  //
  // Caveat 2 — `typeof valueFF === 'string'` scopes the identity preference to string-valued suggestions. A `Suggestion<non-string>` consumer
  // with duplicate values would fall through to first-match silently — graceful degradation, not a crash; noted so the guard is not mistaken
  // for dead code.
  const matchedSuggestion =
    selectedOption != null &&
    typeof valueFF === 'string' &&
    selectedOption.value === valueFF &&
    options.includes(selectedOption)
      ? selectedOption
      : matchedByValue

  // inputValue: prefer in-progress typedText (must render without implying a commit), else the matched
  // suggestion's label, else the raw form value.
  const inputValue =
    typedText != null
      ? typedText
      : matchedSuggestion != null
        ? matchedSuggestion.label
        : typeof valueFF === 'string'
          ? valueFF
          : ''

  // A committed selection or a model prefill is not typed-origin, so re-picking either stays MUI's no-op — an edit form whose
  // onChange overwrites companion fields must not have them rewritten by re-choosing the value it opened with.
  const isTypedOrigin = () =>
    typeof valueFF === 'string' &&
    (typedValueRef.current === valueFF ||
      (carriedTypedValue === valueFF && selectedOption === null))

  const handleOpen = useEventCallback((event: React.SyntheticEvent) => {
    setOpenState(true)
    onOpenProp?.(event)
  })

  // Re-picking the option a keystroke already committed reaches MUI's onChange as no change, so it never calls handleChange — but an
  // UNMODIFIED pick still closes with 'selectOption' (MUI skips its own close on Ctrl/Cmd, disableCloseOnSelect, or an autoSelect blur —
  // none of which are recovered here). That close is the one signal the pick happened;
  // handleChange clears the marker first when it did run.
  const handleClose = useEventCallback(
    (event: React.SyntheticEvent, reason: AutocompleteCloseReason) => {
      setOpenState(false)
      if (reason === 'selectOption' && matchedSuggestion != null && isTypedOrigin()) {
        selectSuggestion(event, matchedSuggestion, 'selectOption')
      }
      onCloseProp?.(event, reason)
    },
  )

  const handleHighlightChange = useEventCallback(
    (
      event: React.SyntheticEvent,
      option: FieldValue | null,
      reason: AutocompleteHighlightChangeReason,
    ) => {
      userHighlightRef.current = true
      onHighlightChangeProp?.(event, option, reason)
    },
  )

  // freeSolo Enter after typing an exact label reaches neither of MUI's paths: a highlight it set itself is not selected once the input is
  // dirty, and the free-text commit is skipped because the input already equals the value's label. Commit the matched option here, but
  // only when the typed text names it alone (an ambiguous label must still commit nothing), the user has not moved the highlight
  // themselves, and the keystroke is an unmodified, non-IME Enter — Ctrl/Cmd defers to MUI's own (silent) handling for consistency with a
  // modified click, and keyCode 229 is Safari's IME-confirming Enter.
  const handleKeyDown = useEventCallback(
    (event: React.KeyboardEvent<HTMLDivElement> & { defaultMuiPrevented?: boolean }) => {
      onKeyDownProp?.(event)
      if (
        event.defaultMuiPrevented ||
        event.key !== 'Enter' ||
        event.nativeEvent.isComposing ||
        event.nativeEvent.keyCode === 229 ||
        event.ctrlKey ||
        event.metaKey ||
        !rest.freeSolo ||
        !open ||
        userHighlightRef.current ||
        matchedSuggestion == null ||
        !isTypedOrigin() ||
        mapSuggestionLabelToValue(inputValue, options)?.suggestion !== matchedSuggestion
      ) {
        return
      }
      event.preventDefault()
      event.defaultMuiPrevented = true
      handleClose(event, 'selectOption')
    },
  )

  return (
    // had to bail out on value type resolution, this is the best we could do
    <MuiAutocomplete<FieldValue, Multiple, DisableClearable, FreeSolo>
      // sxxRest merges caller sx onto the base; full-width-by-default via display:flex unless fullWidth={false}
      {...sxxRest(!inline && fullWidth !== false ? { display: 'flex' } : {}, rest)}
      id={name}
      fullWidth={fullWidth}
      options={options}
      getOptionLabel={getOptionLabel}
      onChange={handleChange}
      onClose={handleClose}
      onHighlightChange={handleHighlightChange}
      onInputChange={handleInputChange}
      onKeyDown={handleKeyDown}
      onOpen={handleOpen}
      open={open}
      value={matchedSuggestion as any}
      inputValue={inputValue}
      renderInput={renderInput}
    />
  )
}

export const AutoComplete = memo(AutoComplete_, ffPropsAreEqual(log)) as typeof AutoComplete_
