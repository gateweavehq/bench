import { useState } from "react";
import {
	Calendar, Copy, Download, Lock, Mail, Pencil, Plus, Search, Settings, Trash2 as Trash, Upload, User,
} from "lucide-react";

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
