import { useState } from "react";
import {
	IconCalendar as Calendar, IconCopy as Copy, IconDownload as Download, IconLock as Lock,
	IconMail as Mail, IconPencil as Pencil, IconPlus as Plus, IconSearch as Search,
	IconSettings as Settings, IconTrash as Trash, IconUpload as Upload, IconUser as User,
} from "@tabler/icons-react";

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
