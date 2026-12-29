import { useState } from "react";
import {
	FiCalendar as Calendar, FiCopy as Copy, FiDownload as Download, FiLock as Lock,
	FiMail as Mail, FiEdit2 as Pencil, FiPlus as Plus, FiSearch as Search,
	FiSettings as Settings, FiTrash2 as Trash, FiUpload as Upload, FiUser as User,
} from "react-icons/fi";

const actions = [
	["Search", Search], ["Add", Plus], ["Edit", Pencil], ["Copy", Copy],
	["Delete", Trash], ["Download", Download], ["Upload", Upload], ["Mail", Mail],
	["Calendar", Calendar], ["Profile", User], ["Lock", Lock], ["Settings", Settings],
];

export default function Actions() {
	const [last, setLast] = useState("");
	return (
		<>
			<div role="group" aria-label="Actions" style={{ display: "grid", width: "fit-content", gridTemplateColumns: "repeat(6, 44px)" }}>
				{actions.map(([name, Icon]) => (
					<button key={name} type="button" aria-label={name} style={{ width: 44, height: 44 }} onClick={() => setLast(name)}>
						<Icon size={24} aria-hidden="true" focusable="false" />
					</button>
				))}
			</div>
			<output aria-label="Last action">{last}</output>
		</>
	);
}
