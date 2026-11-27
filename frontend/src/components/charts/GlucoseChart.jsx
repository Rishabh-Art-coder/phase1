import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const dateLabel = (value) => new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export function GlucoseChart({ readings, height = 260 }) {
  const data = [...readings]
    .sort((a, b) => new Date(a.measuredAt) - new Date(b.measuredAt))
    .map((item) => ({ ...item, day: dateLabel(item.measuredAt) }));
  if (!data.length) return <div className="empty-chart">Your saved glucose readings will appear here.</div>;
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -12 }}>
          <CartesianGrid stroke="#e8edf2" strokeDasharray="4 4" vertical={false} />
          <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={12} />
          <YAxis tickLine={false} axisLine={false} fontSize={12} unit="" />
          <Tooltip formatter={(value) => [`${value} mg/dL`, 'Glucose']} />
          <Line type="monotone" dataKey="value" stroke="#0f8a8f" strokeWidth={3} dot={{ r: 4, fill: '#0f8a8f' }} activeDot={{ r: 6 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
