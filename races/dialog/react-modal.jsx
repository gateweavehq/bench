import { useState } from "react";
import Modal from "react-modal";

export default function BookingDialog() {
	const [open, setOpen] = useState(false);
	const close = () => setOpen(false);
	return (
		<>
			<button type="button" onClick={() => setOpen(true)}>Open</button>
			<Modal isOpen={open} onRequestClose={close} appElement={document.getElementById("app")} aria={{ labelledby: "title" }}>
				<h2 id="title">Cancel the booking?</h2>
				<input aria-label="Reason" />
				<button type="button" onClick={close}>Keep it</button>
			</Modal>
		</>
	);
}
