import {
  type FC,
  type ReactElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

interface StepManagerRenderProps {
  activeStep: number
  completed: Completed
  handleBack: () => void
  handleComplete: () => void
  handleGotoStep: (step: number) => void
  handleNext: () => void
  handleReset: () => void
  hasBack: boolean
  hasNext: boolean
  isFinished: boolean
  isLastStep: boolean
  showFinish: boolean
}

interface StepManagerProps {
  children: (stepManagerRenderProps: StepManagerRenderProps) => ReactElement
  onChange: (state: StepManagerState) => void
  steps: any[]
}

interface Completed {
  [key: number]: boolean
}

interface StepManagerState {
  activeStep: number
  completed: Completed
}

export const StepManager: FC<StepManagerProps> = ({ children, onChange, steps }) => {
  const [activeStep, setActiveStep] = useState<number>(0)
  const [completed, setCompleted] = useState<Completed>({})

  // Use ref to store length and lastIndex to avoid recalculating on every render
  const stepsInfo = useMemo(
    () => ({ lastIndex: steps.length - 1, length: steps.length }),
    [steps.length],
  )

  // Create state object for onChange callback
  const currentState = useMemo(() => ({ activeStep, completed }), [activeStep, completed])

  // Use ref to ensure we always have the latest state for onChange callback
  const stateRef = useRef(currentState)
  useEffect(() => {
    stateRef.current = currentState
  }, [currentState])

  // Helper functions
  const completedSteps = useMemo(() => Object.keys(completed).length, [completed])
  const isLastStep = useMemo(
    () => activeStep === stepsInfo.lastIndex,
    [activeStep, stepsInfo.lastIndex],
  )
  const showFinish = useMemo(
    () => completedSteps === stepsInfo.lastIndex,
    [completedSteps, stepsInfo.lastIndex],
  )
  const isFinished = useMemo(
    () => completedSteps === stepsInfo.length,
    [completedSteps, stepsInfo.length],
  )

  // Handler functions with useCallback for performance
  const handleNext = useCallback(() => {
    let nextStep: number

    if (isLastStep && !isFinished) {
      // It's the last step, but not all steps have been completed,
      // find the first step that has been completed
      nextStep = steps.findIndex((_step, i) => !(i in completed))
    } else {
      nextStep = activeStep + 1
    }

    setActiveStep(nextStep)

    // Call onChange with updated state in the next tick
    setTimeout(() => {
      onChange({ activeStep: nextStep, completed })
    }, 0)
  }, [activeStep, completed, isLastStep, isFinished, steps, onChange])

  const handleBack = useCallback(() => {
    const newActiveStep = activeStep - 1
    setActiveStep(newActiveStep)

    // Call onChange with updated state in the next tick
    setTimeout(() => {
      onChange({ activeStep: newActiveStep, completed })
    }, 0)
  }, [activeStep, completed, onChange])

  const handleComplete = useCallback(() => {
    const newCompleted = { ...completed, [activeStep]: true }
    setCompleted(newCompleted)

    // Trigger handleNext after setting completed state
    let nextStep: number
    if (isLastStep && Object.keys(newCompleted).length < stepsInfo.length) {
      nextStep = steps.findIndex((_step, i) => !(i in newCompleted))
    } else {
      nextStep = activeStep + 1
    }

    setActiveStep(nextStep)

    // Call onChange with updated state in the next tick
    setTimeout(() => {
      onChange({ activeStep: nextStep, completed: newCompleted })
    }, 0)
  }, [activeStep, completed, isLastStep, stepsInfo.length, steps, onChange])

  const handleGotoStep = useCallback(
    (step: number) => {
      setActiveStep(step)

      // Call onChange with updated state in the next tick
      setTimeout(() => {
        onChange({ activeStep: step, completed })
      }, 0)
    },
    [completed, onChange],
  )

  const handleReset = useCallback(() => {
    const resetState = { activeStep: 0, completed: {} }
    setActiveStep(0)
    setCompleted({})

    // Call onChange with updated state in the next tick
    setTimeout(() => {
      onChange(resetState)
    }, 0)
  }, [onChange])

  return children({
    activeStep,
    completed,
    handleBack,
    handleComplete,
    handleGotoStep,
    handleNext,
    handleReset,
    hasBack: activeStep === 0,
    hasNext: activeStep < stepsInfo.lastIndex,
    isFinished,
    isLastStep,
    showFinish,
  })
}
