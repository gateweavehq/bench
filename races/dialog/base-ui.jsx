import { Dialog as D } from "@base-ui/react/dialog";
export default () => <D.Root><D.Trigger>Open</D.Trigger><D.Portal><D.Backdrop /><D.Popup><D.Title>Cancel the booking?</D.Title><input aria-label="Reason" /><D.Close>Keep it</D.Close></D.Popup></D.Portal></D.Root>;
