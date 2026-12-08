import { useState } from 'react'

/**
 * Pages an already-loaded list. Goes back to page 1 whenever resetKey (search, filter...) changes.
 * `pager` spreads straight into <Pagination />.
 */
export const usePagination = (list, perPage = 10, resetKey = '') => {
  const [state, setState] = useState({ key: resetKey, page: 1 })
  const totalPages = Math.max(1, Math.ceil(list.length / perPage))
  // Also steps back when the last item of the last page is deleted
  const currentPage = state.key === resetKey ? Math.min(state.page, totalPages) : 1

  return {
    items: list.slice((currentPage - 1) * perPage, currentPage * perPage),
    pager: {
      currentPage,
      totalPages,
      totalItems: list.length,
      itemsPerPage: perPage,
      onPageChange: (page) => setState({ key: resetKey, page }),
    },
  }
}
