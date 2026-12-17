// mismatched esm and cjs https://github.com/dmtrKovalenko/material-ui-pickers/pull/695#issuecomment-430789911
export function hackImport(ModuleMayBeIncorrectInWebpack: any) {
  const VerifiedModule = (ModuleMayBeIncorrectInWebpack as any).default
    ? (ModuleMayBeIncorrectInWebpack as any).default
    : ModuleMayBeIncorrectInWebpack
  return VerifiedModule
}
