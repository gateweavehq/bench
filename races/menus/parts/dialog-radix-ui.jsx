import { Dialog as D } from "radix-ui";
export default ({ children }) => <D.Root defaultOpen><D.Portal><D.Overlay /><D.Content className="sheet" aria-describedby={undefined}><D.Title>Booking</D.Title>{children}</D.Content></D.Portal></D.Root>;
