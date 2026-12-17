import extractFiles from 'extract-files/extractFiles.mjs'
import isExtractableFile from 'extract-files/isExtractableFile.mjs'

/**
 * True when `variables` holds a File or Blob anywhere `extractFiles` walks (arrays, FileList, plain objects).
 *
 * This is the same walk and predicate `UploadHttpLink` uses to choose a multipart request, so whatever the link would send multipart, this
 * reports true. The reverse fails in one case: the link first drops variables the operation does not declare, so a File under an undeclared
 * variable reports true here while the request goes out as JSON.
 */
export function carriesUpload(variables: unknown): boolean {
  return extractFiles(variables, isExtractableFile).files.size > 0
}
