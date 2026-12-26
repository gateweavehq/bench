import { Line, LineChart, XAxis, YAxis } from "recharts";
export default ({ data }) => <LineChart width={600} height={200} data={data}><XAxis dataKey="x" /><YAxis /><Line dataKey="y" isAnimationActive={false} /></LineChart>;
