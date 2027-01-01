import { useEffect, useRef } from "react";
export default ({ children }) => { const d = useRef(null); useEffect(() => d.current.showModal(), []); return <dialog ref={d} aria-label="Booking">{children}</dialog>; };
