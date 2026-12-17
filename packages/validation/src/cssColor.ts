import { addMethod, string } from 'yup'

declare module 'yup' {
  interface StringSchema {
    cssColor(): this
  }
}

// MUI supports: #nnn, #nnnnnn, #nnnnnnnn, rgb(), rgba(), hsl(), hsla(), color()
const CSS_COLOR_RE = /^(#[\da-f]{3,8}|rgb\(|rgba\(|hsl\(|hsla\(|color\()/i

addMethod(string, 'cssColor', function (this) {
  return this.test({
    exclusive: true,
    message: 'cssColor',
    name: 'cssColor',
    test(value: any) {
      if (!value || value.length === 0) return true
      return CSS_COLOR_RE.test(value.trim())
    },
  })
})
