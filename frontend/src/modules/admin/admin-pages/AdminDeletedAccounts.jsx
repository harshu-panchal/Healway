import { useEffect, useState } from 'react'
import Pagination from '../../../components/Pagination'
import { useToast } from '../../../contexts/ToastContext'
import { formatReferralDate } from '../../../utils/referralStatus'
import { getDeletedAccounts } from '../admin-services/adminService'

const PER_PAGE = 10

const AdminDeletedAccounts = () => {
  const toast = useToast()
  const [items, setItems] = useState([])
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)

  useEffect(() => {
    getDeletedAccounts({ page, limit: PER_PAGE })
      .then((data) => { setItems(data.items); setMeta(data.pagination) })
      .catch((error) => toast.error(error.message || 'Failed to load deleted accounts'))
      .finally(() => setLoading(false))
  }, [page, toast])

  return (
    <section className="space-y-4 pb-20">
      <header className="border-b border-slate-200 pb-3">
        <h1 className="text-2xl font-bold text-slate-900">Deleted Accounts</h1>
        <p className="text-sm text-slate-600">People who deleted their own profile</p>
      </header>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>{['Name', 'Role', 'Phone', 'Email', 'Reason', 'Deleted on'].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((a) => (
              <tr key={a._id}>
                <td className="px-4 py-3 font-semibold text-slate-800">{a.name || '—'}</td>
                <td className="px-4 py-3">{a.role === 'doctor' ? 'Consultant Doctor' : 'Referring Doctor'}</td>
                <td className="px-4 py-3">{a.phone || '—'}</td>
                <td className="px-4 py-3">{a.email || '—'}</td>
                <td className="max-w-xs break-words px-4 py-3 text-slate-600">{a.reason || '—'}</td>
                <td className="px-4 py-3 text-slate-500">{formatReferralDate(a.createdAt)}</td>
              </tr>
            ))}
            {!items.length && <tr><td colSpan="6" className="px-4 py-10 text-center text-slate-400">{loading ? 'Loading...' : 'No deleted accounts'}</td></tr>}
          </tbody>
        </table>
      </div>
      <Pagination currentPage={page} totalPages={meta.totalPages} totalItems={meta.total} itemsPerPage={PER_PAGE} onPageChange={setPage} />
    </section>
  )
}

export default AdminDeletedAccounts
