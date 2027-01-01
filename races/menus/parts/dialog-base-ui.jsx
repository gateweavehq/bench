import { Dialog as D } from "@base-ui/react/dialog";
export default ({ children }) => <D.Root defaultOpen><D.Portal><D.Backdrop /><D.Popup className="sheet"><D.Title>Booking</D.Title>{children}</D.Popup></D.Portal></D.Root>;
