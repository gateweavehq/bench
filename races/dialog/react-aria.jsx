import { Button, Dialog, DialogTrigger, Heading, Modal } from "react-aria-components";
export default () => <DialogTrigger><Button>Open</Button><Modal><Dialog><Heading slot="title">Cancel the booking?</Heading><input aria-label="Reason" /><Button slot="close">Keep it</Button></Dialog></Modal></DialogTrigger>;
