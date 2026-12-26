import { useEffect, useRef } from "react";
import { CategoryScale, Chart, LinearScale, LineController, LineElement, PointElement } from "chart.js";
Chart.register(CategoryScale, LinearScale, LineController, LineElement, PointElement);
export default ({ data }) => { const e = useRef(null); useEffect(() => { const c = new Chart(e.current, { type: "line", data: { labels: data.map((d) => d.x), datasets: [{ data: data.map((d) => d.y) }] }, options: { animation: false, responsive: false } }); return () => c.destroy(); }, [data]); return <canvas ref={e} width={600} height={200} />; };
