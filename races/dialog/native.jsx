import { useRef } from "react";
export default () => { const d = useRef(null); return <><button type="button" onClick={() => d.current.showModal()}>Open</button><dialog ref={d} aria-labelledby="t"><h2 id="t">Cancel the booking?</h2><input aria-label="Reason" /><button type="button" onClick={() => d.current.close()}>Keep it</button></dialog></>; };
