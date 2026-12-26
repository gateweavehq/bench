import { useEffect, useRef } from "react";
import uPlot from "uplot";
export default ({ data }) => { const e = useRef(null); useEffect(() => { const u = new uPlot({ width: 600, height: 200, scales: { x: { time: false } }, series: [{}, { stroke: "#246" }] }, [data.map((d) => d.x), data.map((d) => d.y)], e.current); return () => u.destroy(); }, [data]); return <div ref={e} />; };
