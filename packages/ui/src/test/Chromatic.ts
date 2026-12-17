/**
 *  mui 5 breakpoints:
 *    xs: 0, // phone
 *    sm: 600, // tablet
 *    md: 900, // small laptop
 *    lg: 1200, // desktop
 *    xl: 1536, // large screen
 */
// updated 12/4/2025
// https://www.ios-resolution.com/
// http://gs.statcounter.com/screen-resolution-stats/mobile/worldwide
// https://www.chromatic.com/docs/viewports/
// Each capture width sits clear of its MUI breakpoint on the WIDE side (sm 600 -> 820, md 900 -> 1080, lg 1200 -> 1440), so a
// capture renders the breakpoint's layout rather than the boundary itself. The offset is deliberate — see .claude/rules/storybook.md.
const mobile = 402 // xs iphone 17
const tabletPortrait = 820 // sm
const tabletLandscape = 1080 // md
const desktopUsable = 1440 // lg 1440px, a common usable desktop browser width
// const xlDesktop = 1920 //

const xs = { chromatic: { viewports: [mobile] } }

const sm = { chromatic: { viewports: [tabletPortrait] } }

const md = { chromatic: { viewports: [tabletLandscape] } }

// Also where an lg-floor surface lands: its floor IS the desktop leg, so the pair below collapses to this one snapshot with no
// coverage loss. An xl floor lands here too — 1536 is never in force at 1440, so a snapshot shows its lg step (1200)
// instead of the xl floor itself. It's also where a surface owning no responsive layout at all lands.
const lg = { chromatic: { viewports: [desktopUsable] } }

// const xl = {
//   chromatic: { viewports: [xlDesktop] },
// }

// `multi` is the only pair, and the bar for adding another is high: a pair earns its place only when its two widths
// straddle a breakpoint the component actually keys on. [402, 1440] straddles every MUI breakpoint; a pair anchored at
// the sm or md floor straddles at most `lg`, so both legs render the same arrangement for the sm/md-keyed layouts this
// tree actually writes. See .claude/rules/storybook.md.
//
// CAUTION: a pair doubles the screenshots chromatic takes for every story that declares it — think carefully before adding
// one, and reach for it only when the surface's own source shows a breakpoint-keyed layout the narrow leg would exercise.

// No floor — the surface must reflow all the way down to xs.
const multi = { chromatic: { viewports: [mobile, desktopUsable] } }

// Meta-level parameters for a *.behavior.stories.tsx file. Storybook deep-merges story parameters over meta (combineParameters
// recurses into plain objects), so a story-level viewport lands beside this key rather than replacing it — only a story naming
// disableSnapshot itself can re-enable the snapshot.
const behavior = { chromatic: { disableSnapshot: true } }

const all = {
  chromatic: {
    viewports: [mobile, tabletPortrait, tabletLandscape, desktopUsable /*, xlDesktop*/],
  },
}

type Viewports = 'xs' | 'sm' | 'md' | 'lg' /*| 'xl'*/ | 'multi' | 'all'
interface Options {
  // Clips the capture to the viewport's height (Chromatic's default 900px) instead of the full rendered page. The one reason
  // to set it: a story whose rendered height would push the capture past Chromatic's 25,000,000px snapshot limit — a page
  // listing hundreds of rows stacked into mobile layout at the 402 leg — which Chromatic otherwise refuses to capture at all.
  cropToViewport?: boolean
  delay?: number
}
export interface ChromaticParams {
  chromatic: {
    viewports?: number[]
    delay?: number
    cropToViewport?: boolean
  }
}
function options(viewports: Viewports, options: Options): ChromaticParams {
  const result: ChromaticParams = { chromatic: {} }

  switch (viewports) {
    case 'xs':
      result.chromatic = { ...xs.chromatic }
      break
    case 'sm':
      result.chromatic = { ...sm.chromatic }
      break
    case 'md':
      result.chromatic = { ...md.chromatic }
      break
    case 'lg':
      result.chromatic = { ...lg.chromatic }
      break
    // case 'xl':
    //   result.chromatic = { ...xl.chromatic }
    //   break
    case 'all':
      result.chromatic = { ...all.chromatic }
      break
    case 'multi':
      result.chromatic = { ...multi.chromatic }
      break
    default: {
      // Unreachable as long as every Viewports member has a case above — a member added without one fails here at
      // compile time (`viewports` would no longer narrow to `never`), not silently at runtime with an empty capture.
      const exhaustive: never = viewports
      throw new Error(`Unhandled Chromatic viewport option: ${exhaustive}`)
    }
  }
  result.chromatic = { ...result.chromatic, ...options }
  return result
}

export const Chromatic = { all, behavior, lg, md, multi, options, sm, /*xl,*/ xs }
