import { Dialog, Heading, Modal } from "react-aria-components";
export default ({ children }) => <Modal defaultOpen isDismissable><Dialog className="sheet"><Heading slot="title">Booking</Heading>{children}</Dialog></Modal>;
