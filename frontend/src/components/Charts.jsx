import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Empty } from "./ui";

const COLORS = ["#0f766e", "#4f6d9a", "#b7791f", "#9b4d6f", "#6b7280", "#c2410c"];
export const ChartCard = ({ title, data, children }) => (
  <div className="card p-4">
    <h3 className="mb-3 text-sm font-semibold">{title}</h3>
    {data?.length ? <div className="h-60">{children}</div> : <Empty title="No data yet" />}
  </div>
);
const grid = <CartesianGrid strokeDasharray="3 3" stroke="#e2e5e1" />;

export const StatusChart = ({ data }) => (
  <ChartCard title="Issues by status" data={data}>
    <ResponsiveContainer><PieChart>
      <Pie data={data} dataKey="value" nameKey="name" innerRadius={45} outerRadius={80} label>
        {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
      </Pie><Tooltip />
    </PieChart></ResponsiveContainer>
  </ChartCard>
);
export const PriorityChart = ({ data }) => (
  <ChartCard title="Issues by priority" data={data}>
    <ResponsiveContainer><BarChart data={data}>{grid}<XAxis dataKey="name" /><YAxis allowDecimals={false} /><Tooltip />
      <Bar dataKey="value" fill="#0f766e" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer>
  </ChartCard>
);
export const TimeChart = ({ data }) => (
  <ChartCard title="Issues created (last 30 days)" data={data}>
    <ResponsiveContainer><LineChart data={data}>{grid}<XAxis dataKey="date" /><YAxis allowDecimals={false} /><Tooltip />
      <Line dataKey="count" stroke="#0f766e" strokeWidth={2} /></LineChart></ResponsiveContainer>
  </ChartCard>
);
export const CompletionChart = ({ data }) => (
  <ChartCard title="Project completion (%)" data={data}>
    <ResponsiveContainer><BarChart data={data} layout="vertical">{grid}<XAxis type="number" domain={[0, 100]} /><YAxis type="category" dataKey="name" width={100} /><Tooltip />
      <Bar dataKey="percent" fill="#4f6d9a" radius={[0, 3, 3, 0]} /></BarChart></ResponsiveContainer>
  </ChartCard>
);
export const WorkloadChart = ({ data }) => (
  <ChartCard title="Developer workload (open issues)" data={data}>
    <ResponsiveContainer><BarChart data={data}>{grid}<XAxis dataKey="name" /><YAxis allowDecimals={false} /><Tooltip />
      <Bar dataKey="open_issues" fill="#b7791f" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer>
  </ChartCard>
);
