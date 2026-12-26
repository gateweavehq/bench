import { Dialog as D } from "radix-ui";
export default () => <D.Root><D.Trigger>Open</D.Trigger><D.Portal><D.Overlay /><D.Content aria-describedby={undefined}><D.Title>Cancel the booking?</D.Title><input aria-label="Reason" /><D.Close>Keep it</D.Close></D.Content></D.Portal></D.Root>;
