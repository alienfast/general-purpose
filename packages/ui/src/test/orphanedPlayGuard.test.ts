// @vitest-environment jsdom
// @vitest-environment-options {"url":"http://localhost/?instrument=true"}

/**
 * Pins what `orphanedPlayGuard` exists for: a play vitest timed out keeps running, and must neither send its pending key or pointer action nor reach its next
 * statement. A story generation ends where the setup file ends it (the test's signal aborting, `afterEach`); here the cases end it by hand.
 *
 * Drives the copy of user-event and Testing Library bundled in `storybook/test`. The `instrument=true` URL makes the instrumenter active, as it is in the
 * lane's iframe, so `userEvent` (what plays import) and `uninstrumentedUserEvent` (what Storybook's `enhanceContext` loader builds `context.userEvent` from)
 * are the distinct objects they are there. Not reproduced: the Storybook project `beforeAll` (the cases replace the wrapper by hand) and the lane's iframe.
 */
import {
  configure,
  fireEvent,
  type getConfig,
  screen,
  uninstrumentedUserEvent,
  userEvent,
  waitFor,
  within,
} from 'storybook/test'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  endStoryGeneration,
  ensureOrphanedPlayGuard,
  installOrphanedPlayGuard,
} from './orphanedPlayGuard.ts'
import { stopWhenDetached } from './stopWhenDetached.ts'

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const addButton = (name: string) => {
  const button = document.createElement('button')
  button.textContent = name
  document.body.append(button)
  return button
}

const addInput = () => {
  const input = document.createElement('input')
  document.body.append(input)
  return input
}

// A play parked in `findByRole` whose story ends, then the target appears: the play must neither click it nor reach its next statement.
const expectOrphanedFindToPark = async () => {
  const reached = vi.fn()
  const play = async () => {
    const button = await screen.findByRole('button', { name: 'late' })
    fireEvent.click(button)
    reached()
  }

  const call = play()
  await sleep(10)
  endStoryGeneration()
  const late = addButton('late')
  const clicks = vi.fn()
  late.addEventListener('click', clicks)

  expect(await settlement(call, 150)).toBe('pending')
  expect(clicks).not.toHaveBeenCalled()
  expect(reached).not.toHaveBeenCalled()
}

// How a call stands after `ms`: a call the guard parked reads 'pending' however long it is given.
const settlement = (call: Promise<unknown>, ms = 100) =>
  Promise.race([
    call.then(
      () => 'resolved',
      () => 'rejected',
    ),
    sleep(ms).then(() => 'pending'),
  ])

type CallOptions = { advanceTimers?: (delay: number) => Promise<void>; delay: number }

// The guard checks the generation only after the caller's `advanceTimers` settles, so holding it parks the call inside its wait until the test releases it.
const createHold = () => {
  const entered = Promise.withResolvers<void>()
  const released = Promise.withResolvers<void>()
  return {
    advanceTimers: () => {
      entered.resolve()
      return released.promise
    },
    entered: entered.promise,
    release: () => released.resolve(),
  }
}

// Runs the caller's `advanceTimers` (a hold), then `stopWhenDetached`'s, which `...stopWhenDetached(el)` would otherwise spread over it.
const afterCaller =
  (caller: CallOptions['advanceTimers'], own: (delay: number) => Promise<void>) =>
  async (delay: number) => {
    await caller?.(delay)
    await own(delay)
  }

// Read through `configure`'s function form, as the guard does, so a case sees the wrapper Testing Library holds and nothing else.
type AsyncWrapper = ReturnType<typeof getConfig>['asyncWrapper']

const liveAsyncWrapper = (): AsyncWrapper => {
  let wrapper: AsyncWrapper | undefined
  configure((existing) => {
    wrapper = existing.asyncWrapper
    return {}
  })
  if (!wrapper) throw new Error('Testing Library holds no asyncWrapper')
  return wrapper
}

const replaceWrapper = () => {
  const other = vi.fn(<T>(callback: () => Promise<T>): Promise<T> => callback())
  configure({ asyncWrapper: other })
  return other
}

// Runs `run` with a wrapper that parks nothing, so the guard's own rejection reaches the caller instead of being parked behind it.
const withBareAsyncWrapper = async (run: () => Promise<void>) => {
  const guarded = liveAsyncWrapper()
  configure({ asyncWrapper: (callback) => callback() })
  try {
    await run()
  } finally {
    configure({ asyncWrapper: guarded })
  }
}

const install = () => installOrphanedPlayGuard({ configure, uninstrumentedUserEvent, userEvent })

// Every method the guard patches or replaces, for comparing what a restore puts back.
const methodsOf = (target: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(target).filter(([, value]) => typeof value === 'function'))

let uninstall: () => void
let initialAsyncWrapper: AsyncWrapper
const initialMethods = {
  uninstrumentedUserEvent: methodsOf(uninstrumentedUserEvent),
  userEvent: methodsOf(userEvent),
}

// The file's first user-event call pays a one-time cold start that, under load, can approach a case's timeout on its own; pay it here, outside the cases.
beforeAll(async () => {
  initialAsyncWrapper = liveAsyncWrapper()
  uninstall = install()
  const input = addInput()
  await userEvent.type(input, 'a', stopWhenDetached(input))
  document.body.replaceChildren()
})

afterEach(() => {
  document.body.replaceChildren()
})

afterAll(() => {
  uninstall()
})

it('runs with the instrumenter active, so the two user-event objects are distinct as in the lane', () => {
  expect(userEvent).not.toBe(uninstrumentedUserEvent)
})

describe('a user-event call in flight when its story ends', () => {
  const warn = vi.spyOn(console, 'warn')
  beforeEach(() => {
    warn.mockImplementation(() => {})
  })
  afterEach(() => {
    warn.mockReset()
  })

  // `uninstrumentedUserEvent` carries one wiring case per entry point; the per-method matrix is pinned once, on `userEvent`, below.
  describe.each([
    ['userEvent', userEvent],
    ['uninstrumentedUserEvent', uninstrumentedUserEvent],
  ])('through %s', (_name, target) => {
    it('tab moves no focus and never settles', async () => {
      const current = addButton('current')
      addButton('next')
      current.focus()

      const call = target.tab()
      endStoryGeneration()

      expect(await settlement(call)).toBe('pending')
      expect(document.activeElement).toBe(current)
    })

    it('click dispatches no click to its target or to another element', async () => {
      const clicked = addButton('target')
      const other = addButton('other')
      const clicks = vi.fn()
      clicked.addEventListener('click', clicks)
      other.addEventListener('click', clicks)

      const hold = createHold()
      const call = target.click(clicked, { advanceTimers: hold.advanceTimers, delay: 30 })
      await hold.entered
      endStoryGeneration()
      hold.release()

      expect(await settlement(call, 150)).toBe('pending')
      expect(clicks).not.toHaveBeenCalled()
      expect(warn).not.toHaveBeenCalled()
    })

    it.each(['keyboard', 'tab'] as const)(
      "a setup() instance's %s sends no key and never settles",
      async (method) => {
        const current = addButton('current')
        addButton('next')
        current.focus()
        const user = target.setup()

        const call = method === 'tab' ? user.tab() : user.keyboard('{Tab}')
        endStoryGeneration()

        expect(await settlement(call)).toBe('pending')
        expect(document.activeElement).toBe(current)
      },
    )

    it("a sub-setup() instance's tab sends no key, whether or not it passes its own advanceTimers", async () => {
      const current = addButton('current')
      addButton('next')
      current.focus()
      const own = vi.fn()
      const subs = [
        target.setup().setup({ advanceTimers: own }),
        target.setup().setup({}),
        target.setup().setup({ advanceTimers: own }).setup({ advanceTimers: own }),
      ]

      const calls = subs.map((sub) => sub.tab())
      endStoryGeneration()

      expect(await Promise.all(calls.map((call) => settlement(call)))).toEqual([
        'pending',
        'pending',
        'pending',
      ])
      expect(document.activeElement).toBe(current)
    })

    it('a setup() instance from an ended story sends no key, never settles, and says why once', async () => {
      const current = addButton('current')
      addButton('next')
      current.focus()
      const user = target.setup()
      endStoryGeneration()

      expect(await settlement(user.tab())).toBe('pending')
      expect(document.activeElement).toBe(current)
      expect(warn).toHaveBeenCalledOnce()
      expect(warn).toHaveBeenCalledWith(
        expect.stringMatching(
          /userEvent\.setup\(\) instance created in a story that already ended.*Create the instance inside the play/,
        ),
      )
    })

    it('a sub-setup() instance, and its own, made after the story of the instance they came from ended send no key', async () => {
      const current = addButton('current')
      addButton('next')
      current.focus()
      const user = target.setup()
      endStoryGeneration()
      const sub = user.setup({ advanceTimers: vi.fn() })
      const subSub = sub.setup({ advanceTimers: vi.fn() })

      expect(await Promise.all([settlement(sub.tab()), settlement(subSub.tab())])).toEqual([
        'pending',
        'pending',
      ])
      expect(document.activeElement).toBe(current)
    })
  })
})

describe('an async Testing Library call that settles after its story ended', () => {
  it('a findBy that resolves late never settles, so the next statement does not run', async () => {
    await expectOrphanedFindToPark()
  })

  it('a findBy that rejects late never settles', async () => {
    const call = screen.findByRole('button', { name: 'never there' }, { timeout: 40 })
    endStoryGeneration()

    expect(await settlement(call, 150)).toBe('pending')
  })

  it('a waitFor that passes late never settles', async () => {
    let ready = false
    const call = waitFor(() => expect(ready).toBe(true), { timeout: 500 })
    await sleep(10)
    endStoryGeneration()
    ready = true

    expect(await settlement(call, 150)).toBe('pending')
  })

  it('a findBy on a within() result that resolves late never settles', async () => {
    const root = document.createElement('div')
    document.body.append(root)
    const found = within(root).findByRole('button', { name: 'late' })
    await sleep(10)
    endStoryGeneration()
    root.append(Object.assign(document.createElement('button'), { textContent: 'late' }))

    expect(await settlement(found, 150)).toBe('pending')
  })
})

// The Storybook project `beforeAll` runs after the setup file installs the guard and calls `configure({ asyncWrapper })` in object form, which replaces the
// guard's wrapper. jsdom has no such hook, so these cases do it by hand and then run the per-story re-composition the setup file runs.
describe('after the project replaces the Testing Library asyncWrapper', () => {
  let guardWrapper: AsyncWrapper
  beforeAll(() => {
    guardWrapper = liveAsyncWrapper()
  })

  afterEach(() => {
    configure({ asyncWrapper: guardWrapper })
  })

  it('a findBy that resolves late never settles, and the replacing wrapper still runs underneath', async () => {
    const other = replaceWrapper()
    ensureOrphanedPlayGuard()
    await expectOrphanedFindToPark()
    expect(other).toHaveBeenCalledOnce()
  })

  it('a findBy in a live story still resolves through the replacing wrapper', async () => {
    const other = replaceWrapper()
    ensureOrphanedPlayGuard()
    setTimeout(() => addButton('soon'), 10)

    expect((await screen.findByRole('button', { name: 'soon' })).textContent).toBe('soon')
    expect(other).toHaveBeenCalledOnce()
  })

  it('composing again over a live guard wrapper changes nothing', () => {
    replaceWrapper()
    ensureOrphanedPlayGuard()
    const composed = liveAsyncWrapper()

    ensureOrphanedPlayGuard()
    ensureOrphanedPlayGuard()

    expect(liveAsyncWrapper()).toBe(composed)
  })
})

describe('restoring the guard', () => {
  // Each case ends with the guard installed again, as the rest of the file expects.
  it('puts back the asyncWrapper that was live before install', () => {
    uninstall()
    try {
      expect(liveAsyncWrapper()).toBe(initialAsyncWrapper)
    } finally {
      uninstall = install()
    }
  })

  it('puts back every method of both user-event objects', () => {
    uninstall()
    try {
      expect(methodsOf(userEvent)).toEqual(initialMethods.userEvent)
      expect(methodsOf(uninstrumentedUserEvent)).toEqual(initialMethods.uninstrumentedUserEvent)
    } finally {
      uninstall = install()
    }
  })

  it('removes only its own layer from a wrapper the project put in its place', () => {
    const other = replaceWrapper()
    ensureOrphanedPlayGuard()
    uninstall()
    try {
      expect(liveAsyncWrapper()).toBe(other)
    } finally {
      configure({ asyncWrapper: initialAsyncWrapper })
      uninstall = install()
    }
  })

  it('leaves nothing patched when a user-event object lacks a method it patches', () => {
    uninstall()
    try {
      // The guard reads the object by method name; a copy without `upload` stands for a user-event that dropped it. The cast confines the missing key here.
      const { upload: _upload, ...withoutUpload } = uninstrumentedUserEvent
      const incomplete = withoutUpload as unknown as typeof uninstrumentedUserEvent

      expect(() =>
        installOrphanedPlayGuard({
          configure,
          uninstrumentedUserEvent: incomplete,
          userEvent,
        }),
      ).toThrow(/uninstrumentedUserEvent\.upload is missing/)
      expect(methodsOf(userEvent)).toEqual(initialMethods.userEvent)
      expect(methodsOf(incomplete)).toEqual(
        Object.fromEntries(
          Object.entries(initialMethods.uninstrumentedUserEvent).filter(
            ([name]) => name !== 'upload',
          ),
        ),
      )
    } finally {
      uninstall = install()
    }
  })
})

// One entry per method the guard patches by position (the bundled `directApi`, less `tab`, rerouted, and `clear`, which takes no options). A call pending in
// its wait when the story ends is rejected by the guard; the wrapper that would park it is swapped for a bare one so the rejection is visible, which a parked
// call hides. `acts` is where the method acts relative to its first wait: a method that acts first is shown to reach the guard by the rejection alone.
type Probe = {
  acts: 'after' | 'before'
  arrange: () => { call: (o: CallOptions) => Promise<unknown>; acted: () => boolean }
}

const listen = (target: Element, type: string) => {
  const handler = vi.fn()
  target.addEventListener(type, handler)
  return handler
}

const selectionInput = () => {
  const input = addInput()
  input.value = 'abc'
  input.focus()
  input.select()
  return input
}

const addSelect = (multiple: boolean) => {
  const select = document.createElement('select')
  select.multiple = multiple
  for (const value of ['a', 'b']) {
    const option = document.createElement('option')
    option.value = value
    option.selected = multiple
    select.append(option)
  }
  document.body.append(select)
  return select
}

const probes: Record<string, Probe> = {
  click: {
    acts: 'after',
    arrange: () => {
      const target = addButton('target')
      const clicks = listen(target, 'click')
      return {
        acted: () => clicks.mock.calls.length === 1,
        call: (o) => userEvent.click(target, o),
      }
    },
  },
  copy: {
    acts: 'before',
    arrange: () => {
      const input = selectionInput()
      const copies = listen(input, 'copy')
      return { acted: () => copies.mock.calls.length === 1, call: (o) => userEvent.copy(o) }
    },
  },
  cut: {
    acts: 'before',
    arrange: () => {
      const input = selectionInput()
      const cuts = listen(input, 'cut')
      return { acted: () => cuts.mock.calls.length === 1, call: (o) => userEvent.cut(o) }
    },
  },
  dblClick: {
    acts: 'after',
    arrange: () => {
      const target = addButton('target')
      const dblClicks = listen(target, 'dblclick')
      return {
        acted: () => dblClicks.mock.calls.length === 1,
        call: (o) => userEvent.dblClick(target, o),
      }
    },
  },
  deselectOptions: {
    acts: 'before',
    arrange: () => {
      const select = addSelect(true)
      return {
        acted: () => select.options[0]?.selected === false,
        call: (o) => userEvent.deselectOptions(select, 'a', o),
      }
    },
  },
  hover: {
    acts: 'after',
    arrange: () => {
      const target = addButton('target')
      const overs = listen(target, 'mouseover')
      return { acted: () => overs.mock.calls.length === 1, call: (o) => userEvent.hover(target, o) }
    },
  },
  keyboard: {
    acts: 'after',
    arrange: () => {
      const input = addInput()
      input.focus()
      return {
        acted: () => input.value === 'a',
        call: (o) =>
          userEvent.keyboard('a', {
            ...o,
            advanceTimers: afterCaller(o.advanceTimers, stopWhenDetached(input).advanceTimers),
          }),
      }
    },
  },
  paste: {
    acts: 'before',
    arrange: () => {
      const input = addInput()
      input.focus()
      return { acted: () => input.value === 'pasted', call: (o) => userEvent.paste('pasted', o) }
    },
  },
  pointer: {
    acts: 'after',
    arrange: () => {
      const target = addButton('target')
      const clicks = listen(target, 'click')
      return {
        acted: () => clicks.mock.calls.length === 1,
        call: (o) => userEvent.pointer({ keys: '[MouseLeft]', target }, o),
      }
    },
  },
  selectOptions: {
    acts: 'after',
    arrange: () => {
      const select = addSelect(false)
      return {
        acted: () => select.value === 'b',
        call: (o) => userEvent.selectOptions(select, 'b', o),
      }
    },
  },
  tripleClick: {
    acts: 'after',
    arrange: () => {
      const target = addButton('target')
      const clicks = listen(target, 'click')
      return {
        acted: () => clicks.mock.calls.length === 3,
        call: (o) => userEvent.tripleClick(target, o),
      }
    },
  },
  type: {
    acts: 'after',
    arrange: () => {
      const input = addInput()
      return {
        acted: () => input.value === 'a',
        call: (o) =>
          userEvent.type(input, 'a', {
            ...o,
            advanceTimers: afterCaller(o.advanceTimers, stopWhenDetached(input).advanceTimers),
          }),
      }
    },
  },
  unhover: {
    acts: 'after',
    arrange: () => {
      const target = addButton('target')
      const outs = listen(target, 'mouseout')
      return {
        acted: () => outs.mock.calls.length === 1,
        call: (o) => userEvent.unhover(target, o),
      }
    },
  },
  upload: {
    acts: 'after',
    arrange: () => {
      const input = addInput()
      input.type = 'file'
      return {
        acted: () => input.files?.length === 1,
        call: (o) => userEvent.upload(input, new File(['x'], 'x.txt', { type: 'text/plain' }), o),
      }
    },
  },
}

describe('every user-event method the guard patches by position', () => {
  it('has a probe, and the probes name no other method', () => {
    const patched = Object.keys(userEvent).filter(
      (name) => !['clear', 'setup', 'tab'].includes(name),
    )

    expect(Object.keys(probes).sort()).toEqual(patched.sort())
  })

  describe.each(Object.entries(probes))('%s', (_name, probe) => {
    it('acts with its positional arguments intact in a live story', async () => {
      const { acted, call } = probe.arrange()

      await call({ delay: 10 })

      expect(acted()).toBe(true)
    })

    it('is rejected when its story ends while it waits', async () => {
      await withBareAsyncWrapper(async () => {
        const { acted, call } = probe.arrange()
        const hold = createHold()

        const pending = call({ advanceTimers: hold.advanceTimers, delay: 10 }).then(
          () => 'resolved',
          (error: unknown) => (error instanceof Error ? error.message : 'rejected'),
        )
        await hold.entered
        expect(acted()).toBe(probe.acts === 'before')
        endStoryGeneration()
        hold.release()

        expect(await pending).toMatch(/The story that started this user-event call has ended/)
        expect(acted()).toBe(probe.acts === 'before')
      })
    })
  })
})

describe('the direct tab, rerouted through keyboard', () => {
  const keyEvents = async (
    tab: (options?: { shift?: boolean }) => Promise<void>,
    options?: { shift?: boolean },
  ) => {
    const first = addButton('first')
    const second = addButton('second')
    second.focus()
    const seen: string[] = []
    const listening = new AbortController()
    for (const type of ['keydown', 'keyup'] as const) {
      document.addEventListener(type, (event) => seen.push(`${type}:${event.key}`), {
        capture: true,
        signal: listening.signal,
      })
    }
    try {
      await tab(options)
    } finally {
      listening.abort()
    }
    return { focused: document.activeElement === first ? 'first' : 'second', seen }
  }

  it.each([[undefined], [{}], [{ shift: true }], [{ shift: false }]])(
    "sends the keys user-event's own tab sends for %j",
    async (options) => {
      const rerouted = await keyEvents((o) => userEvent.tab(o), options)
      document.body.replaceChildren()
      uninstall()
      try {
        const own = await keyEvents((o) => userEvent.tab(o), options)
        expect(rerouted).toEqual(own)
      } finally {
        uninstall = install()
      }
    },
  )
})

describe('a call in a live story', () => {
  it('tab moves focus forward and { shift: true } moves it back', async () => {
    const first = addButton('first')
    const second = addButton('second')
    first.focus()

    await userEvent.tab()
    expect(document.activeElement).toBe(second)

    await userEvent.tab({ shift: true })
    expect(document.activeElement).toBe(first)
  })

  it('click clicks', async () => {
    const target = addButton('target')
    const clicks = vi.fn()
    target.addEventListener('click', clicks)

    await userEvent.click(target, { delay: 10 })

    expect(clicks).toHaveBeenCalledOnce()
  })

  it('type with stopWhenDetached types the whole text', async () => {
    const host = document.createElement('div')
    const input = document.createElement('input')
    host.append(input)
    document.body.append(host)

    await userEvent.type(input, 'abcd', { delay: 10, ...stopWhenDetached(host) })

    expect(input.value).toBe('abcd')
  })

  it('a caller-supplied advanceTimers is still called', async () => {
    const target = addButton('target')
    const clicks = vi.fn()
    target.addEventListener('click', clicks)
    const advanceTimers = vi.fn(() => Promise.resolve())

    await userEvent.click(target, { advanceTimers, delay: 10 })

    expect(advanceTimers).toHaveBeenCalledWith(10)
    expect(clicks).toHaveBeenCalledOnce()
  })

  describe('with fake timers and the documented advanceTimers: vi.advanceTimersByTime', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it('a direct call resolves and acts', { timeout: 1000 }, async () => {
      const target = addButton('target')
      const clicks = vi.fn()
      target.addEventListener('click', clicks)

      await userEvent.click(target, { advanceTimers: vi.advanceTimersByTime, delay: 10 })

      expect(clicks).toHaveBeenCalledOnce()
    })

    it("a setup() instance's call, and its sub-instance's, resolve and act", {
      timeout: 1000,
    }, async () => {
      const target = addButton('target')
      const clicks = vi.fn()
      target.addEventListener('click', clicks)
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime, delay: 10 })

      await user.click(target)
      await user.setup({ delay: 5 }).click(target)

      expect(clicks).toHaveBeenCalledTimes(2)
    })
  })

  it.each([
    ['userEvent', userEvent],
    ['uninstrumentedUserEvent', uninstrumentedUserEvent],
  ])("%s's setup() instance sends its keys, and so does a sub-instance", async (_name, target) => {
    const first = addButton('first')
    const second = addButton('second')
    first.focus()
    const user = target.setup()

    await user.keyboard('{Tab}')
    expect(document.activeElement).toBe(second)
    await user.tab({ shift: true })
    expect(document.activeElement).toBe(first)
    await user.setup({ advanceTimers: vi.fn() }).tab()
    expect(document.activeElement).toBe(second)
  })

  it("a sub-setup() instance keeps its parent's advanceTimers unless it passes its own", async () => {
    const target = addButton('target')
    const parentTicks = vi.fn()
    const subTicks = vi.fn()
    const user = userEvent.setup({ advanceTimers: parentTicks, delay: 10 })

    await user.setup({ delay: 5 }).click(target)
    expect(parentTicks).toHaveBeenCalledWith(5)

    await user.setup({ advanceTimers: subTicks, delay: 7 }).click(target)
    expect(subTicks).toHaveBeenCalledWith(7)
    expect(parentTicks).not.toHaveBeenCalledWith(7)
  })

  it('stopWhenDetached still rejects a call whose element left the document', async () => {
    const input = addInput()
    input.addEventListener('input', () => {
      setTimeout(() => input.remove())
    })

    await expect(
      userEvent.type(input, 'abcd', { delay: 30, ...stopWhenDetached(input) }),
    ).rejects.toThrow(/left the document/)
  })

  it('findBy resolves its element', async () => {
    setTimeout(() => addButton('soon'), 10)

    expect((await screen.findByRole('button', { name: 'soon' })).textContent).toBe('soon')
  })

  it('findBy still rejects when nothing appears', async () => {
    await expect(screen.findByRole('button', { name: 'nothing' }, { timeout: 30 })).rejects.toThrow(
      /Unable to find/,
    )
  })

  it('waitFor resolves its callback value and rejects its failure', async () => {
    expect(await waitFor(() => 'done')).toBe('done')
    await expect(waitFor(() => expect(1).toBe(2), { timeout: 30 })).rejects.toThrow()
  })
})
