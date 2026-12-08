import { buildSchedule } from '../../../utils/opdSchedule'

// Read-only view of the OPD days and timings a consultant has set
const OpdSchedule = ({ availability }) => {
  const rows = buildSchedule(availability)
  if (!rows.length) return <p className="text-sm text-slate-400">No OPD timings set yet.</p>

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-xs uppercase text-slate-400">
          <tr><th className="py-1 pr-4">Days</th><th className="py-1 pr-4">Morning OPD</th><th className="py-1">Evening OPD</th></tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r) => (
            <tr key={r.from}>
              <td className="py-2 pr-4 font-semibold text-slate-800">{r.from === r.to ? r.from : `${r.from} – ${r.to}`}</td>
              <td className="py-2 pr-4 text-slate-600">{r.morning || 'Closed'}</td>
              <td className="py-2 text-slate-600">{r.evening || 'Closed'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default OpdSchedule
