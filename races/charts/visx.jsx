import { scaleLinear } from "@visx/scale";
import { LinePath } from "@visx/shape";
export default ({ data }) => { const x = scaleLinear({ domain: [0, data.length - 1], range: [30, 590] }), y = scaleLinear({ domain: [0, 100], range: [180, 10] }); return <svg width={600} height={200} role="img" aria-label="Line"><LinePath data={data} x={(d) => x(d.x)} y={(d) => y(d.y)} stroke="#246" />{y.ticks(5).map((t) => <text key={t} y={y(t)}>{t}</text>)}{x.ticks(6).map((t) => <text key={t} x={x(t)} y={196}>{t}</text>)}</svg>; };
