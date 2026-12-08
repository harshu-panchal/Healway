// Open any image or PDF in the app wide modal (<FileViewerModal /> is mounted in main.jsx)
export const FILE_VIEWER_EVENT = 'open-file-viewer'

export const openFileViewer = (url, name = '') => {
  if (!url) return
  window.dispatchEvent(new CustomEvent(FILE_VIEWER_EVENT, { detail: { url, name } }))
}
